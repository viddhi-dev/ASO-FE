import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch, renderWithQuery } from '@/test/render';
import { AUDIT_APP_ID, AUDIT_APP_URL, AUDIT_NO_SUBTITLE_RESPONSE, AUDIT_RESPONSE, COMPARE_RESPONSE } from '@/test/fixtures/appAudit';
import { PLAY_RESPONSE } from '@/test/fixtures/keywordDensity';
import { KeywordDensityTool } from './KeywordDensityTool';

const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const sentBody = (fetchMock: ReturnType<typeof mockFetch>, call = 0) => JSON.parse(String(fetchMock.mock.calls[call][1]?.body)) as Record<string, unknown>;
const auditButton = () => screen.getByRole('button', { name: 'Audit app' });

function setup() {
  const user = userEvent.setup();
  renderWithQuery(<KeywordDensityTool />);
  return user;
}

/** Pastes the store link (no app search request) and adds target keywords. */
async function pickByLink(user: ReturnType<typeof setup>, targets: string[] = ['habit tracker', 'routine']) {
  await user.click(screen.getByRole('combobox', { name: 'App' }));
  await user.paste(AUDIT_APP_URL);
  for (const keyword of targets) await user.type(screen.getByRole('textbox', { name: /Target keywords/ }), `${keyword}{Enter}`);
}

describe('KeywordDensityTool app audit', { timeout: 15_000 }, () => {
  afterEach(() => vi.restoreAllMocks());

  it('audits an app from a pasted link and shows the score, matrix and waste check', async () => {
    const fetchMock = mockFetch(200, AUDIT_RESPONSE);
    const user = setup();

    await pickByLink(user);
    expect(screen.getByTestId('app-target')).toHaveTextContent('Ready to audit');
    await user.type(screen.getByLabelText(/Keyword field/), 'habit,streak');
    await user.click(auditButton());

    expect(await screen.findByRole('heading', { name: 'Results' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/keyword-density/app', expect.objectContaining({ method: 'POST' }));
    expect(sentBody(fetchMock)).toEqual({
      input: AUDIT_APP_URL,
      store: 'appStore',
      country: 'us',
      language: 'en',
      targetKeywords: ['habit tracker', 'routine'],
      keywordField: 'habit,streak',
    });

    const app = screen.getByTestId('audited-app');
    expect(app).toHaveTextContent('Habit Tracker: Goal Planner');
    expect(app).toHaveTextContent('Example Apps');
    expect(screen.queryByTestId('subtitle-missing')).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'ASO Text Score 81 out of 100, good' })).toBeInTheDocument();
    expect(screen.getByTestId('score-basis')).toHaveTextContent('Based on the 90 of 100 points we could check');
    expect(within(screen.getByTestId('score-fixes')).getAllByRole('listitem')[0]).toHaveTextContent('High priority');
    expect(within(screen.getByTestId('placement-matrix')).getByRole('rowheader', { name: /habit tracker/ })).toBeInTheDocument();
    expect(screen.getByTestId('waste-summary')).toHaveTextContent('19 characters');
  });

  it('asks for an app before auditing', async () => {
    const fetchMock = mockFetch(200, AUDIT_RESPONSE);
    const user = setup();

    await user.click(auditButton());

    expect(await screen.findByTestId('pick-app-error')).toHaveTextContent('Pick an app');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('warns when the subtitle could not be read, and moves the listing into Fields mode', async () => {
    mockFetch(200, AUDIT_NO_SUBTITLE_RESPONSE);
    const user = setup();
    await pickByLink(user, ['habit tracker']);
    await user.click(auditButton());

    expect(await screen.findByTestId('subtitle-missing')).toBeInTheDocument();
    expect(screen.getByTestId('keyword-field-hint')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit in Fields mode' }));
    expect(screen.getByRole('tab', { name: /Fields/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('radio', { name: 'App Store' })).toBeChecked();
    expect(screen.getByLabelText('App name')).toHaveValue('Habit Tracker: Goal Planner');
    expect(screen.getByLabelText('Subtitle')).toHaveValue('');
    expect(screen.getByLabelText('Description')).toHaveValue(AUDIT_RESPONSE.fields.fullDescription);
  });

  it('shows store errors with Retry', async () => {
    const fetchMock = mockFetch(404, { error: { code: 'APP_NOT_FOUND', message: 'No such app' } });
    const user = setup();
    await pickByLink(user, []);
    await user.click(auditButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('App audit failed');
    expect(alert).toHaveTextContent('No app with this link or ID in the selected country');

    fetchMock.mockResolvedValue(jsonResponse(AUDIT_RESPONSE));
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByTestId('audited-app')).toBeInTheDocument();
    expect(sentBody(fetchMock, 1)).toEqual(sentBody(fetchMock, 0));
  });

  it('says how many minutes to wait when audits are rate limited', async () => {
    mockFetch(429, { error: { code: 'RATE_LIMITED', message: 'Too many requests' } }, { 'Retry-After': '1500' });
    const user = setup();
    await pickByLink(user, []);
    await user.click(auditButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many app checks, try again in 25 minutes.');
  });

  it('compares with the top apps for the main keyword, leaving the audited app out', async () => {
    const fetchMock = mockFetch(200, AUDIT_RESPONSE);
    const user = setup();
    await pickByLink(user);
    await user.click(auditButton());
    await screen.findByTestId('audited-app');

    fetchMock.mockResolvedValue(jsonResponse(COMPARE_RESPONSE));
    await user.click(screen.getByRole('button', { name: 'Compare with top 5' }));

    const results = await screen.findByTestId('compare-results');
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/keyword-density/compare', expect.objectContaining({ method: 'POST' }));
    expect(sentBody(fetchMock, 1)).toEqual({
      store: 'appStore',
      country: 'us',
      language: 'en',
      keyword: 'habit tracker',
      fields: AUDIT_RESPONSE.fields,
      excludeAppId: AUDIT_APP_ID,
    });
    expect(within(results).getAllByTestId('competitor-row')).toHaveLength(2);
    expect(within(results).getByText('Streaks')).toBeInTheDocument();
    expect(within(results).getByText('1 top app was left out because the store did not return its listing.')).toBeInTheDocument();
    expect(within(screen.getByTestId('keyword-gaps')).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['to-do list · 2 apps', 'daily · 2 apps']);
  });

  it('shows the score for fields mode too, and compares without an app to leave out', async () => {
    const fetchMock = mockFetch(200, PLAY_RESPONSE);
    const user = setup();
    fireEvent.click(screen.getByRole('tab', { name: /Fields/ }));
    await user.type(screen.getByLabelText('Title'), 'Habit Tracker');
    await user.type(screen.getByRole('textbox', { name: /Target keywords/ }), 'habit tracker{Enter}');
    await user.click(screen.getByRole('button', { name: 'Analyze' }));

    expect(await screen.findByRole('img', { name: 'ASO Text Score 78 out of 100, fair' })).toBeInTheDocument();
    expect(screen.queryByTestId('waste-summary')).not.toBeInTheDocument();

    fetchMock.mockResolvedValue(jsonResponse({ ...COMPARE_RESPONSE, store: 'play', competitors: [], skipped: 0, gaps: [] }));
    await user.click(screen.getByRole('button', { name: 'Compare with top 5' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(sentBody(fetchMock, 1)).not.toHaveProperty('excludeAppId');
    expect(await screen.findByText(/No apps found for/)).toBeInTheDocument();
  });
});
