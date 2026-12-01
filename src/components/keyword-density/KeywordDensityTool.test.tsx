import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch, renderWithQuery } from '@/test/render';
import { APP_STORE_RESPONSE, INTERNAL_ERROR_BODY, PASTE_RESPONSE, PLAY_RESPONSE, RATE_LIMITED_BODY } from '@/test/fixtures/keywordDensity';
import { PLAY_EXAMPLE, REPLACE_WITH_EXAMPLE_PROMPT } from '@/lib/keyword-density/content';
import type { KeywordDensityAnalyzeResponse } from '@/types/keywordDensity';
import { VALIDATION_MESSAGES } from '@/lib/keyword-density/schema';
import { KeywordDensityTool } from './KeywordDensityTool';

const TITLE = 'Habit Tracker: Daily Planner';
const SHORT = 'Build habits with a simple habit tracker.';

const analyzeButton = () => screen.getByRole('button', { name: 'Analyze' });
const sentBody = (fetchMock: ReturnType<typeof mockFetch>, call = 0) => JSON.parse(String(fetchMock.mock.calls[call][1]?.body)) as Record<string, unknown>;

const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** A fetch whose responses are released by hand, to look at the page while a request is in flight. */
function deferredFetch() {
  const pending: ((response: Response) => void)[] = [];
  const fetchMock = vi.fn<typeof fetch>(() => new Promise<Response>((resolve) => pending.push(resolve)));
  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, respond: (body: unknown, status = 200) => pending.shift()?.(jsonResponse(body, status)) };
}

/** PLAY_RESPONSE as if the text had only 13 words: too short for density checks. */
const SHORT_RESPONSE: KeywordDensityAnalyzeResponse = {
  ...PLAY_RESPONSE,
  stats: { ...PLAY_RESPONSE.stats, totalWords: 13 },
  targets: [{ keyword: 'habit', count: 5, density: 38.46, fields: { title: 1 }, status: 'ok' }],
  warnings: [],
};

/** The tool on its Fields tab (it opens on App search; tests/AppAudit.test.tsx covers that tab). */
function setup() {
  const user = userEvent.setup();
  renderWithQuery(<KeywordDensityTool />);
  fireEvent.click(screen.getByRole('tab', { name: /Fields/ }));
  return user;
}

// Full form + results renders; per-key typing under a loaded machine can pass the 5 s default.
const FLOW_TIMEOUT_MS = 15_000;

describe('KeywordDensityTool', { timeout: FLOW_TIMEOUT_MS }, () => {
  afterEach(() => vi.restoreAllMocks());

  it('analyzes Play Store fields and shows stats, warnings, tables and highlights', async () => {
    const fetchMock = mockFetch(200, PLAY_RESPONSE);
    const user = setup();

    await user.type(screen.getByLabelText('Title'), TITLE);
    await user.click(screen.getByLabelText('Short description'));
    await user.paste(SHORT);
    expect(document.getElementById(`${screen.getByLabelText('Title').id}-count`)).toHaveTextContent('28 / 30');
    await user.type(screen.getByRole('textbox', { name: /Target keywords/ }), 'habit tracker{Enter}');
    await user.click(analyzeButton());

    expect(await screen.findByRole('heading', { name: 'Results' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/keyword-density/analyze', expect.objectContaining({ method: 'POST' }));
    expect(sentBody(fetchMock)).toEqual({
      mode: 'fields',
      store: 'play',
      language: 'en',
      fields: { title: TITLE, shortDescription: SHORT, fullDescription: '' },
      targetKeywords: ['habit tracker'],
      options: { removeStopWords: true },
    });

    expect(screen.getByTestId('stat-totalWords')).toHaveTextContent('132');
    expect(screen.getByText('Analysis complete: 132 words, 8 keywords, 3 warnings.')).toBeInTheDocument();
    expect(within(screen.getByTestId('warnings-high')).getByText(/keyword stuffing/)).toBeInTheDocument();
    expect(within(screen.getByTestId('warnings-medium')).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('table', { name: 'Target keyword use' })).toHaveTextContent('High');

    // Pick "tracker" in the 1-word table: both exact matches in the analyzed text are marked.
    await user.click(screen.getByRole('button', { name: 'tracker' }));
    const marks = document.querySelectorAll('mark');
    expect([...marks].map((m) => m.textContent)).toEqual(['Tracker', 'tracker']);
    expect(screen.getByTestId('highlight-summary')).toHaveTextContent('“tracker”: 2 matches in your text');
    expect(screen.getByText(/also includes other forms of the words/)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /2 words/ }));
    expect(screen.getByRole('table', { name: '2-word keywords by density' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear highlight' }));
    expect(document.querySelectorAll('mark')).toHaveLength(0);
  });

  it('switches to the App Store fields and sends only those', async () => {
    const fetchMock = mockFetch(200, APP_STORE_RESPONSE);
    const user = setup();

    await user.click(screen.getByRole('radio', { name: 'App Store' }));
    expect(screen.getByRole('radio', { name: 'App Store' })).toBeChecked();
    expect(screen.getByLabelText('App name')).toBeInTheDocument();
    expect(screen.queryByLabelText('Short description')).not.toBeInTheDocument();
    expect(screen.getAllByText('Not indexed by Apple')).toHaveLength(2);

    await user.type(screen.getByLabelText('Subtitle'), 'Routine planner and streaks');
    await user.type(screen.getByLabelText('Keyword field'), 'habit,routine');
    await user.click(analyzeButton());

    await screen.findByRole('heading', { name: 'Results' });
    expect(sentBody(fetchMock)).toMatchObject({
      store: 'appStore',
      fields: { title: '', subtitle: 'Routine planner and streaks', keywordField: 'habit,routine', promotionalText: '', fullDescription: '' },
    });
    expect(within(screen.getByTestId('warnings-low')).getAllByRole('listitem')).toHaveLength(2);
  });

  it('analyzes pasted text', async () => {
    const fetchMock = mockFetch(200, PASTE_RESPONSE);
    const user = setup();

    await user.click(screen.getByRole('tab', { name: /Paste text/ }));
    expect(screen.queryByRole('radiogroup', { name: 'Store' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Text to analyze'), 'A good morning routine starts the night before.');
    await user.click(analyzeButton());

    await screen.findByRole('heading', { name: 'Results' });
    expect(sentBody(fetchMock)).toEqual({
      mode: 'paste',
      text: 'A good morning routine starts the night before.',
      language: 'en',
      options: { removeStopWords: true },
    });
    expect(screen.queryByRole('heading', { name: 'Character use' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pasted text' })).toBeInTheDocument();
    expect(screen.getByTestId('highlight-text')).toHaveTextContent('A good morning routine');
  });

  it('shows zod messages and sends nothing for invalid input', async () => {
    const fetchMock = mockFetch(200, PLAY_RESPONSE);
    const user = setup();

    await user.click(analyzeButton());
    const title = screen.getByLabelText('Title');
    expect(await screen.findByText(VALIDATION_MESSAGES.fieldsRequired)).toBeInTheDocument();
    expect(title).toHaveAttribute('aria-invalid', 'true');
    expect(title).toHaveAccessibleDescription(expect.stringContaining(VALIDATION_MESSAGES.fieldsRequired));
    expect(title).toHaveFocus();

    // The message clears as soon as the field is valid.
    await user.type(title, 'Habit');
    await waitFor(() => expect(screen.queryByText(VALIDATION_MESSAGES.fieldsRequired)).not.toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Full description'), { target: { value: 'a'.repeat(10_001) } });
    await user.click(analyzeButton());
    expect(await screen.findByText(VALIDATION_MESSAGES.fieldTooLong)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Paste text/ }));
    await user.click(analyzeButton());
    expect(await screen.findByText(VALIDATION_MESSAGES.textRequired)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('clears "at least one field" when another field gets text', async () => {
    mockFetch(200, PLAY_RESPONSE);
    const user = setup();

    await user.click(analyzeButton());
    expect(await screen.findByText(VALIDATION_MESSAGES.fieldsRequired)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Full description'), 'Track habits');

    await waitFor(() => expect(screen.queryByText(VALIDATION_MESSAGES.fieldsRequired)).not.toBeInTheDocument());
    expect(screen.getByLabelText('Title')).not.toHaveAttribute('aria-invalid');
  });

  it('shows an error with Retry, and recovers', async () => {
    const fetchMock = mockFetch(500, INTERNAL_ERROR_BODY);
    const user = setup();

    await user.type(screen.getByLabelText('Title'), TITLE);
    await user.click(analyzeButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Analysis failed');
    expect(alert).toHaveTextContent('The server could not analyze your text. Please try again.');

    fetchMock.mockResolvedValue(new Response(JSON.stringify(PLAY_RESPONSE), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('heading', { name: 'Results' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sentBody(fetchMock, 1)).toEqual(sentBody(fetchMock, 0));
  });

  it('keeps keyboard focus on Retry while it runs, then moves it to the results', async () => {
    const { respond } = deferredFetch();
    const user = setup();
    await user.type(screen.getByLabelText('Title'), TITLE);
    await user.click(analyzeButton());
    respond(INTERNAL_ERROR_BODY, 500);
    const retryButton = within(await screen.findByRole('alert')).getByRole('button', { name: 'Retry' });

    retryButton.focus();
    await user.keyboard('{Enter}');
    expect(retryButton).toHaveAttribute('aria-disabled', 'true');
    expect(document.activeElement).toBe(retryButton);

    respond(PLAY_RESPONSE);
    const heading = await screen.findByRole('heading', { name: 'Results' });
    await waitFor(() => expect(document.activeElement).toBe(heading));
  });

  it('keeps the previous results visible when a re-analysis fails', async () => {
    const fetchMock = mockFetch(200, PLAY_RESPONSE);
    const user = setup();
    await user.type(screen.getByLabelText('Title'), TITLE);
    await user.click(analyzeButton());
    await screen.findByRole('heading', { name: 'Results' });

    fetchMock.mockResolvedValue(jsonResponse(INTERNAL_ERROR_BODY, 500));
    await user.click(analyzeButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('The results below are from your previous analysis.');
    expect(screen.getByRole('heading', { name: 'Results' })).toBeInTheDocument();
    expect(screen.getByTestId('stat-totalWords')).toHaveTextContent('132');
  });

  it('says how long to wait after a 429', async () => {
    mockFetch(429, RATE_LIMITED_BODY, { 'Retry-After': '42' });
    const user = setup();

    await user.type(screen.getByLabelText('Title'), TITLE);
    await user.click(analyzeButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests, try again in 42 seconds.');
  });

  it('submits with Ctrl+Enter from a textarea', async () => {
    const fetchMock = mockFetch(200, PLAY_RESPONSE);
    const user = setup();

    await user.type(screen.getByLabelText('Full description'), 'Track every habit.');
    await user.keyboard('{Control>}{Enter}{/Control}');

    await screen.findByRole('heading', { name: 'Results' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Full description')).toHaveValue('Track every habit.');
  });

  it('asks before an example replaces typed text, and keeps the text when cancelled', async () => {
    mockFetch(200, PLAY_RESPONSE);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const user = setup();
    await user.type(screen.getByLabelText('Title'), 'My own title');

    await user.click(screen.getByRole('button', { name: 'Try an example' }));
    expect(confirm).toHaveBeenCalledWith(REPLACE_WITH_EXAMPLE_PROMPT);
    expect(screen.getByLabelText('Title')).toHaveValue('My own title');

    confirm.mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Try an example' }));
    expect(screen.getByLabelText('Title')).toHaveValue(PLAY_EXAMPLE.fields.title);
  });

  it('fills an example for the selected store', async () => {
    mockFetch(200, PLAY_RESPONSE);
    const confirm = vi.spyOn(window, 'confirm');
    const user = setup();

    await user.click(screen.getByRole('button', { name: 'Try an example' }));

    expect(screen.getByLabelText('Title')).toHaveValue(PLAY_EXAMPLE.fields.title);
    expect(screen.getByLabelText('Full description')).toHaveValue(PLAY_EXAMPLE.fields.fullDescription);
    const chips = within(screen.getByRole('list', { name: 'Target keywords' })).getAllByRole('listitem');
    expect(chips.map((c) => c.textContent)).toEqual(PLAY_EXAMPLE.targetKeywords);
    expect(confirm).not.toHaveBeenCalled(); // nothing typed yet: nothing to lose
  });

  it('says density was not checked for a short text instead of "no warnings"', async () => {
    mockFetch(200, SHORT_RESPONSE);
    const user = setup();
    await user.type(screen.getByLabelText('Title'), TITLE);
    await user.click(analyzeButton());
    await screen.findByRole('heading', { name: 'Results' });

    expect(screen.getByTestId('density-not-checked')).toHaveTextContent('Density checks need at least 50 words (this text has 13)');
    expect(screen.queryByText(/No warnings/)).not.toBeInTheDocument();
    const targets = screen.getByRole('table', { name: 'Target keyword use' });
    expect(within(targets).getByText('Found')).toBeInTheDocument();
    expect(within(targets).queryByText('Good')).not.toBeInTheDocument();
  });

  it('has keyboard tabs for the input mode: App search, Fields, Paste text', async () => {
    const user = userEvent.setup();
    renderWithQuery(<KeywordDensityTool />);
    const appSearch = screen.getByRole('tab', { name: /App search/ });
    const fields = screen.getByRole('tab', { name: /Fields/ });

    expect(appSearch).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName(/App search/);
    expect(screen.getByRole('button', { name: 'Audit app' })).toBeInTheDocument();

    appSearch.focus();
    await user.keyboard('{ArrowRight}');
    expect(fields).toHaveAttribute('aria-selected', 'true');
    expect(fields).toHaveFocus();
    expect(screen.getByLabelText('Title')).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    const paste = screen.getByRole('tab', { name: /Paste text/ });
    expect(paste).toHaveFocus();
    expect(screen.getByLabelText('Text to analyze')).toBeInTheDocument();

    // ArrowRight wraps around to App search.
    await user.keyboard('{ArrowRight}');
    expect(appSearch).toHaveFocus();
    expect(appSearch).toHaveAttribute('aria-selected', 'true');
  });

  it('changes the language through the themed select', async () => {
    const fetchMock = mockFetch(200, PLAY_RESPONSE);
    const user = setup();

    await user.click(screen.getByRole('combobox', { name: 'Language' }));
    await user.click(screen.getByRole('option', { name: 'Hindi' }));
    await user.type(screen.getByLabelText('Title'), 'खेल');
    await user.click(analyzeButton());

    await screen.findByRole('heading', { name: 'Results' });
    expect(sentBody(fetchMock)).toMatchObject({ language: 'hi' });
  });

  it('does not send a second request while one is in flight', async () => {
    let release = () => {};
    const fetchMock = vi.fn<typeof fetch>(
      () =>
        new Promise<Response>((resolve) => {
          release = () => resolve(new Response(JSON.stringify(PLAY_RESPONSE), { status: 200, headers: { 'Content-Type': 'application/json' } }));
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = setup();

    await user.type(screen.getByLabelText('Title'), TITLE);
    await user.click(analyzeButton());
    expect(await screen.findByLabelText('Analyzing')).toBeInTheDocument();
    expect(analyzeButton()).toHaveAttribute('aria-disabled', 'true');
    await user.click(analyzeButton());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    screen.getByLabelText('Title').focus();
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    release();
    expect(await screen.findByRole('heading', { name: 'Results' })).toBeInTheDocument();
  });

  it('keeps keyboard focus on Analyze while the request runs', async () => {
    const { fetchMock, respond } = deferredFetch();
    const user = setup();
    await user.type(screen.getByLabelText('Title'), TITLE);

    analyzeButton().focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByLabelText('Analyzing')).toBeInTheDocument();
    expect(document.activeElement).toBe(analyzeButton());

    await user.type(screen.getByLabelText('Title'), '{Enter}'); // implicit submit while in flight
    expect(fetchMock).toHaveBeenCalledTimes(1);
    respond(PLAY_RESPONSE);
    expect(await screen.findByRole('heading', { name: 'Results' })).toBeInTheDocument();
  });

  it('scrolls to the results without animation when the user prefers reduced motion', async () => {
    mockFetch(200, PLAY_RESPONSE);
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { value: scrollIntoView, configurable: true });
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)', media: query }));
    try {
      const user = setup();
      await user.type(screen.getByLabelText('Title'), TITLE);
      await user.click(analyzeButton());
      await screen.findByRole('heading', { name: 'Results' });

      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
    } finally {
      vi.unstubAllGlobals();
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  });

  it('selects the table row of a target typed in another case', async () => {
    mockFetch(200, { ...PLAY_RESPONSE, targets: [{ ...PLAY_RESPONSE.targets[0], keyword: 'Habit Tracker' }] });
    const user = setup();
    await user.type(screen.getByLabelText('Title'), TITLE);
    await user.click(analyzeButton());
    await screen.findByRole('heading', { name: 'Results' });

    await user.click(within(screen.getByRole('table', { name: 'Target keyword use' })).getByRole('button', { name: 'Habit Tracker' }));
    await user.click(screen.getByRole('tab', { name: /2 words/ }));

    const row = within(screen.getByRole('table', { name: '2-word keywords by density' })).getByRole('button', { name: 'habit tracker' });
    expect(row).toHaveAttribute('aria-pressed', 'true');
  });
});
