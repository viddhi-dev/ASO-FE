import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch, renderWithQuery } from '@/test/render';
import { AUDIT_APP_ID, AUDIT_APP_URL, AUDIT_RESPONSE } from '@/test/fixtures/appAudit';
import { APP_STORE_RESPONSE, APP_STORE_SCORE } from '@/test/fixtures/keywordDensity';
import { JOB_CREATED, JOB_DONE, JOB_ID, jobStatus } from '@/test/fixtures/screenshotText';
import { KeywordDensityTool } from './KeywordDensityTool';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const bodyOf = (fetchMock: ReturnType<typeof mockFetch>, call: number) => JSON.parse(String(fetchMock.mock.calls[call][1]?.body)) as Record<string, unknown>;

const RESCORED = { ...APP_STORE_RESPONSE, score: { ...APP_STORE_SCORE, version: '2', total: 85, checkedMax: 100 } };

async function audit() {
  const fetchMock = mockFetch(200, AUDIT_RESPONSE);
  const user = userEvent.setup();
  renderWithQuery(<KeywordDensityTool />);
  await user.click(screen.getByRole('combobox', { name: 'App' }));
  await user.paste(AUDIT_APP_URL);
  await user.type(screen.getByRole('textbox', { name: /Target keywords/ }), 'habit tracker{Enter}');
  await user.click(screen.getByRole('button', { name: 'Audit app' }));
  await screen.findByTestId('audited-app');
  return { fetchMock, user };
}

describe('Keyword coverage map', { timeout: 20_000 }, () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the app screenshots, shows the map and re-scores with the captions', async () => {
    const { fetchMock, user } = await audit();
    fetchMock
      .mockResolvedValueOnce(json(JOB_CREATED, 202))
      .mockResolvedValueOnce(json(jobStatus('running', 1)))
      .mockResolvedValueOnce(json(JOB_DONE))
      .mockResolvedValueOnce(json(RESCORED));

    await user.click(screen.getByRole('button', { name: 'Add screenshot text' }));

    const map = await screen.findByTestId('coverage-map', {}, { timeout: 5000 });
    expect(fetchMock.mock.calls[1][0]).toBe('/api/v1/screenshots/jobs');
    expect(bodyOf(fetchMock, 1)).toEqual({
      source: 'app',
      store: 'appStore',
      appId: AUDIT_APP_ID,
      country: 'us',
      device: 'iphone',
      language: 'en',
      targetKeywords: AUDIT_RESPONSE.analysis.targets.map((t) => t.keyword), // the audited listing's targets
    });
    expect(fetchMock.mock.calls[2][0]).toBe(`/api/v1/screenshots/jobs/${JOB_ID}`);
    expect(within(map).getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Keyword',
      'App name',
      'Subtitle',
      'Keyword field',
      'Promotional textnot indexed',
      'Descriptionnot indexed',
      'S1Screenshot 1',
      'S2Screenshot 2',
    ]);

    // The listing is scored again with the captions; the audited app header stays.
    expect(await screen.findByRole('img', { name: 'ASO Text Score 85 out of 100, good' })).toBeInTheDocument();
    const rescore = fetchMock.mock.calls.findIndex(([url]) => url === '/api/v1/keyword-density/analyze');
    expect(bodyOf(fetchMock, rescore)).toMatchObject({
      mode: 'fields',
      store: 'appStore',
      screenshotCaptions: ['Build better habits Track your daily routine in one tap', 'See your streaks grow Weekly charts show your progress', ''],
    });
    expect(screen.getByTestId('audited-app')).toBeInTheDocument();
    expect(screen.getByTestId('coverage-map')).toBeInTheDocument();
  });

  it('shows a failed job with Try again', async () => {
    const { fetchMock, user } = await audit();
    fetchMock
      .mockResolvedValueOnce(json(JOB_CREATED, 202))
      .mockResolvedValueOnce(json(jobStatus('failed', 0, { error: { code: 'ALL_SCREENSHOTS_FAILED', message: 'None of the 3 screenshots could be read.' } })));

    await user.click(screen.getByRole('button', { name: 'Add screenshot text' }));

    const alert = await screen.findByTestId('coverage-error', {}, { timeout: 5000 });
    expect(alert).toHaveTextContent('None of the 3 screenshots could be read.');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('is not offered for fields mode (no app to read)', async () => {
    mockFetch(200, APP_STORE_RESPONSE);
    const user = userEvent.setup();
    renderWithQuery(<KeywordDensityTool />);
    await user.click(screen.getByRole('tab', { name: /Fields/ }));
    await user.click(screen.getByRole('radio', { name: 'App Store' }));
    await user.type(screen.getByLabelText('App name'), 'Habit Tracker');
    await user.click(screen.getByRole('button', { name: 'Analyze' }));
    await screen.findByRole('heading', { name: 'Results' });
    expect(screen.queryByRole('button', { name: 'Add screenshot text' })).not.toBeInTheDocument();
  });
});
