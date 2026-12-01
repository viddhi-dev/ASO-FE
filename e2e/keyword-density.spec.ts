import AxeBuilder from '@axe-core/playwright';
import type { APIResponse, Locator, Page } from '@playwright/test';
import type { KeywordDensityConfigResponse, KeywordDensityAnalyzeRequest, KeywordDensityAnalyzeResponse } from '../src/types/keywordDensity';
import { APP_STORE_EXAMPLE, PASTE_EXAMPLE, PLAY_EXAMPLE } from '../src/lib/keyword-density/content';
import { LANGUAGES, LIMITS, STORE_FIELDS } from '../src/lib/keyword-density/stores';
import { APP_STORE_RESPONSE, INTERNAL_ERROR_BODY, PASTE_RESPONSE, PLAY_RESPONSE, RATE_LIMITED_BODY } from '../src/test/fixtures/keywordDensity';
import { apiStatusBadge, expect, HEALTH_OK, test, TOOL_PAGES } from './fixtures';

const PAGE_PATH = TOOL_PAGES[0].path;
const ANALYZE_ROUTE = '**/api/v1/keyword-density/analyze';
const HTTP_OK = 200;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_INTERNAL_SERVER_ERROR = 500;
const RETRY_AFTER_SECONDS = 30;
// Same tags as a11y.spec.ts: WCAG 2.0 and 2.1, levels A and AA.
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const NEXT_DEV_TOOLS_SELECTOR = 'nextjs-portal';
/** Exact "habit tracker" occurrences in the Play example: title 1, full description 3. */
const PLAY_EXAMPLE_HABIT_TRACKER_MATCHES = 4;

/** Answers analyze calls with the fixture for the request's mode and store; returns the bodies sent. */
async function mockAnalyze(page: Page): Promise<KeywordDensityAnalyzeRequest[]> {
  const bodies: KeywordDensityAnalyzeRequest[] = [];
  await page.route(ANALYZE_ROUTE, async (route) => {
    const body = route.request().postDataJSON() as KeywordDensityAnalyzeRequest;
    bodies.push(body);
    const json: KeywordDensityAnalyzeResponse = body.mode === 'paste' ? PASTE_RESPONSE : body.store === 'appStore' ? APP_STORE_RESPONSE : PLAY_RESPONSE;
    await route.fulfill({ status: HTTP_OK, json });
  });
  return bodies;
}

/** The live character counter of a field (first id in its aria-describedby). */
async function counterFor(page: Page, field: Locator): Promise<Locator> {
  const describedBy = (await field.getAttribute('aria-describedby')) ?? '';
  return page.locator(`[id="${describedBy.split(' ')[0]}"]`);
}

const analyzeButton = (page: Page) => page.getByRole('button', { name: 'Analyze' });
const resultsHeading = (page: Page) => page.getByRole('heading', { level: 2, name: 'Results' });
const marks = (page: Page) => page.getByRole('main').locator('mark');
const bodyRows = (table: Locator) => table.locator('tbody tr');

async function analyzeExample(page: Page) {
  await page.getByRole('button', { name: 'Try an example' }).click();
  await analyzeButton(page).click();
  await expect(resultsHeading(page)).toBeVisible();
}

test.describe('keyword density checker (mocked API)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PAGE_PATH);
    // The badge leaves "Checking API…" only after hydration, so the form is interactive from here on.
    await expect(apiStatusBadge(page)).toHaveText(`API connected v${HEALTH_OK.version}`);
  });

  test('Play Store fields: counters follow the store limits and Analyze shows the results', async ({ page }) => {
    const bodies = await mockAnalyze(page);
    const title = page.getByLabel('Title', { exact: true });
    const titleCounter = await counterFor(page, title);

    await expect(titleCounter).toHaveText(/^0 \/ 30/);
    await expect(titleCounter).toHaveAttribute('data-status', 'empty');
    await title.fill('Habit Tracker');
    await expect(titleCounter).toHaveText(/^13 \/ 30/);
    await expect(titleCounter).toHaveAttribute('data-status', 'ok');
    await title.fill('Habit Tracker: Daily Planner');
    await expect(titleCounter).toHaveAttribute('data-status', 'near');
    await title.fill('Habit Tracker: Daily Planner & Goals');
    await expect(titleCounter).toHaveAttribute('data-status', 'over');
    await expect(titleCounter).toContainText('6 over');

    const short = page.getByLabel('Short description', { exact: true });
    await short.fill('Build good habits with a simple habit tracker.');
    await expect(await counterFor(page, short)).toHaveText(/^46 \/ 80/);

    const targets = page.getByRole('textbox', { name: /Target keywords/ });
    await targets.fill('habit tracker');
    await targets.press('Enter');
    await expect(page.getByRole('list', { name: 'Target keywords' }).getByRole('listitem')).toHaveText(['habit tracker']);

    await analyzeButton(page).click();

    await expect(resultsHeading(page)).toBeVisible();
    expect(bodies).toEqual([
      {
        mode: 'fields',
        store: 'play',
        language: 'en',
        fields: { title: 'Habit Tracker: Daily Planner & Goals', shortDescription: 'Build good habits with a simple habit tracker.', fullDescription: '' },
        targetKeywords: ['habit tracker'],
        options: { removeStopWords: true },
      },
    ]);
    await expect(page.getByTestId('stat-totalWords')).toHaveText('132');
    await expect(page.getByTestId('warnings-high').getByRole('listitem')).toHaveCount(1);
    await expect(page.getByTestId('warnings-medium').getByRole('listitem')).toHaveCount(2);
    await expect(page.getByRole('table', { name: '1-word keywords by density' })).toBeVisible();
    await expect(bodyRows(page.getByRole('table', { name: 'Target keyword use' }))).toHaveCount(PLAY_RESPONSE.targets.length);
    await expect(page.getByRole('status').filter({ hasText: 'Analysis complete' })).toHaveText('Analysis complete: 132 words, 8 keywords, 3 warnings.');
  });

  test('App Store fields: store toggle, not-indexed hints and only App Store keys sent', async ({ page }) => {
    const bodies = await mockAnalyze(page);

    await page.getByRole('radio', { name: 'App Store' }).check();
    const main = page.getByRole('main');
    for (const field of STORE_FIELDS.appStore) {
      await expect(main.getByLabel(field.label, { exact: true })).toBeVisible();
    }
    await expect(main.getByLabel('Short description', { exact: true })).toHaveCount(0);
    await expect(main.getByText('Not indexed by Apple')).toHaveCount(2);
    await expect(await counterFor(page, main.getByLabel('Keyword field', { exact: true }))).toHaveText(/^0 \/ 100/);

    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(main.getByLabel('App name', { exact: true })).toHaveValue(APP_STORE_EXAMPLE.fields.title);
    await analyzeButton(page).click();

    await expect(resultsHeading(page)).toBeVisible();
    expect(bodies[0]).toMatchObject({ mode: 'fields', store: 'appStore', fields: APP_STORE_EXAMPLE.fields, targetKeywords: APP_STORE_EXAMPLE.targetKeywords });
    expect(Object.keys(bodies[0].mode === 'fields' ? bodies[0].fields : {})).toEqual(STORE_FIELDS.appStore.map((f) => f.field));
    await expect(page.getByTestId('warnings-low').getByRole('listitem')).toHaveCount(2);
    await expect(main.getByRole('heading', { name: 'Character use' })).toBeVisible();
  });

  test('n-gram tabs, sorting, search and click-to-highlight', async ({ page }) => {
    await mockAnalyze(page);
    await analyzeExample(page);

    const phrases = page.getByRole('tablist', { name: 'Phrase length' });
    await phrases.getByRole('tab', { name: /2 words/ }).click();
    await expect(phrases.getByRole('tab', { name: /2 words/ })).toHaveAttribute('aria-selected', 'true');
    const table = page.getByRole('table', { name: '2-word keywords by density' });
    await expect(bodyRows(table)).toHaveCount(PLAY_RESPONSE.keywords['2'].length);
    await expect(bodyRows(table).first().getByRole('rowheader')).toHaveText('habit tracker');

    // Sort A-Z by keyword, then back to the highest count first.
    const keywordHeader = table.getByRole('columnheader', { name: /^Keyword/ });
    await keywordHeader.getByRole('button').click();
    await expect(keywordHeader).toHaveAttribute('aria-sort', 'ascending');
    await expect(bodyRows(table).getByRole('rowheader')).toHaveText(['daily goals', 'daily planner', 'habit tracker', 'morning routine']);
    await keywordHeader.getByRole('button').click();
    await expect(keywordHeader).toHaveAttribute('aria-sort', 'descending');
    const countHeader = table.getByRole('columnheader', { name: /^Count/ });
    await countHeader.getByRole('button').click();
    await expect(countHeader).toHaveAttribute('aria-sort', 'descending');
    await expect(keywordHeader).toHaveAttribute('aria-sort', 'none');

    // Search filters case-insensitively.
    const search = page.getByRole('searchbox', { name: 'Filter keywords' });
    await search.fill('PLAN');
    await expect(bodyRows(table).getByRole('rowheader')).toHaveText(['daily planner']);
    await search.fill('');

    // Clicking a row highlights every exact match in the analyzed text.
    await expect(marks(page)).toHaveCount(0);
    await bodyRows(table).filter({ hasText: 'habit tracker' }).click();
    await expect(table.getByRole('button', { name: 'habit tracker' })).toHaveAttribute('aria-pressed', 'true');
    await expect(marks(page)).toHaveCount(PLAY_EXAMPLE_HABIT_TRACKER_MATCHES);
    await expect(page.getByTestId('highlight-summary')).toHaveText(`“habit tracker”: ${PLAY_EXAMPLE_HABIT_TRACKER_MATCHES} matches in your text`);
    await expect(page.getByTestId('highlight-title').locator('mark')).toHaveText(['Habit Tracker']);

    // Arrow keys move between the phrase-length tabs; the selection stays.
    await phrases.getByRole('tab', { name: /2 words/ }).press('ArrowRight');
    await expect(phrases.getByRole('tab', { name: /3 words/ })).toBeFocused();
    await expect(page.getByRole('table', { name: '3-word keywords by density' })).toBeVisible();
    await expect(marks(page)).toHaveCount(PLAY_EXAMPLE_HABIT_TRACKER_MATCHES);

    await page.getByRole('button', { name: 'Clear highlight' }).click();
    await expect(marks(page)).toHaveCount(0);
  });

  test('paste mode sends the text without a store and shows the pasted text', async ({ page }) => {
    const bodies = await mockAnalyze(page);

    await page.getByRole('tab', { name: /Paste text/ }).click();
    await expect(page.getByRole('radiogroup', { name: 'Store' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: /App search/ })).toBeDisabled();
    const text = page.getByLabel('Text to analyze');
    await text.fill(PASTE_EXAMPLE.text);
    await expect(await counterFor(page, text)).toHaveText(new RegExp(`^${PASTE_EXAMPLE.text.length.toLocaleString('en-US')} / 20,000`));
    await analyzeButton(page).click();

    await expect(resultsHeading(page)).toBeVisible();
    expect(bodies).toEqual([{ mode: 'paste', text: PASTE_EXAMPLE.text, language: 'en', options: { removeStopWords: true } }]);
    await expect(page.getByRole('heading', { name: 'Character use' })).toHaveCount(0);
    await page.getByRole('table', { name: '1-word keywords by density' }).getByRole('button', { name: 'routine' }).click();
    await expect(page.getByTestId('highlight-text').locator('mark')).toHaveText(['routine', 'routine', 'routine']);
  });

  test('shows validation errors and sends no request', async ({ page }) => {
    const bodies = await mockAnalyze(page);

    await analyzeButton(page).click();
    const title = page.getByLabel('Title', { exact: true });
    await expect(page.getByText('Enter text in at least one field.')).toBeVisible();
    await expect(title).toHaveAttribute('aria-invalid', 'true');
    await expect(title).toBeFocused();

    await page.getByLabel('Full description', { exact: true }).fill('a'.repeat(LIMITS.maxFieldChars + 1));
    await analyzeButton(page).click();
    await expect(page.getByText('Must be 10,000 characters or fewer.')).toBeVisible();

    await page.getByRole('tab', { name: /Paste text/ }).click();
    await analyzeButton(page).click();
    await expect(page.getByText('Paste some text to analyze.')).toBeVisible();
    await expect(page.getByLabel('Text to analyze')).toHaveAttribute('aria-invalid', 'true');

    expect(bodies).toEqual([]);
    await expect(resultsHeading(page)).toHaveCount(0);
  });

  test('API error state offers Retry and recovers', async ({ page }) => {
    let fail = true;
    await page.route(ANALYZE_ROUTE, (route) =>
      fail ? route.fulfill({ status: HTTP_INTERNAL_SERVER_ERROR, json: INTERNAL_ERROR_BODY }) : route.fulfill({ status: HTTP_OK, json: PLAY_RESPONSE }),
    );

    await page.getByRole('button', { name: 'Try an example' }).click();
    await analyzeButton(page).click();
    const alert = page.getByTestId('analyze-error');
    await expect(alert).toBeVisible();
    await expect(alert).toHaveAttribute('role', 'alert');
    await expect(alert).toContainText('The server could not analyze your text. Please try again.');

    fail = false;
    await alert.getByRole('button', { name: 'Retry' }).click();
    await expect(resultsHeading(page)).toBeVisible();
    await expect(alert).toHaveCount(0);
  });

  test('429 says how long to wait', async ({ page }) => {
    await page.route(ANALYZE_ROUTE, (route) =>
      route.fulfill({ status: HTTP_TOO_MANY_REQUESTS, json: RATE_LIMITED_BODY, headers: { 'Retry-After': String(RETRY_AFTER_SECONDS) } }),
    );

    await page.getByRole('button', { name: 'Try an example' }).click();
    await analyzeButton(page).click();

    await expect(page.getByTestId('analyze-error')).toContainText(`Too many requests, try again in ${RETRY_AFTER_SECONDS} seconds.`);
  });

  test('Ctrl+Enter analyzes from any field', async ({ page }) => {
    const bodies = await mockAnalyze(page);
    const description = page.getByLabel('Full description', { exact: true });

    await description.fill(PLAY_EXAMPLE.fields.fullDescription);
    await description.press('Control+Enter');

    await expect(resultsHeading(page)).toBeVisible();
    expect(bodies).toHaveLength(1);
    await expect(description).toHaveValue(PLAY_EXAMPLE.fields.fullDescription);
  });

  test('results layout has no horizontal page scroll; wide tables scroll inside their box', async ({ page }) => {
    await mockAnalyze(page);
    await page.getByRole('radio', { name: 'App Store' }).check();
    await analyzeExample(page);
    await page.getByRole('table', { name: '1-word keywords by density' }).getByRole('button', { name: 'habit' }).click();

    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });

  test('target status sits next to the keyword, visible without scrolling the table sideways', async ({ page }) => {
    await mockAnalyze(page);
    await analyzeExample(page);

    const table = page.getByRole('table', { name: 'Target keyword use' });
    const frame = await table.locator('..').boundingBox();
    const status = await table.getByRole('columnheader', { name: 'Status' }).boundingBox();
    if (!frame || !status) throw new Error('targets table is not rendered');
    expect(status.x + status.width).toBeLessThanOrEqual(frame.x + frame.width);
    await expect(table.getByRole('row').nth(1).getByRole('cell').first()).toHaveText('High'); // status is the first cell
  });

  test('has no WCAG 2.1 A/AA violations in the results state (axe-core)', async ({ page }) => {
    await mockAnalyze(page);
    await analyzeExample(page);
    // Scan with a row selected and marks shown, the busiest state of the results.
    await page.getByRole('table', { name: '1-word keywords by density' }).getByRole('button', { name: 'habit' }).click();
    await expect(marks(page).first()).toBeVisible();

    const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).exclude(NEXT_DEV_TOOLS_SELECTOR).analyze();

    const summary = violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map((node) => node.target.join(' ')) }));
    expect(summary).toEqual([]);
  });
});

test.describe('keyword density checker (live backend)', { tag: '@live' }, () => {
  /** Skips the test (with the reason) when the endpoint is not reachable through the /api rewrite. */
  function requireEndpoint(response: APIResponse | null, what: string) {
    if (response?.status() !== HTTP_OK) {
      test.skip(
        true,
        `${what} not reachable through the /api rewrite (-> ${response?.status() ?? 'no response'}). ` +
          'Start the backend with "docker compose up -d", or exclude this test with --grep-invert @live.',
      );
    }
  }

  test('frontend store fields, languages and limits equal GET /api/v1/keyword-density/config', async ({ request }) => {
    const response = await request.get('/api/v1/keyword-density/config', { failOnStatusCode: false }).catch(() => null);
    requireEndpoint(response, 'GET /api/v1/keyword-density/config');
    const config = (await response?.json()) as KeywordDensityConfigResponse;

    expect(config.stores).toEqual(STORE_FIELDS);
    expect(config.languages).toEqual(LANGUAGES);
    expect(config.limits).toEqual(LIMITS);
  });

  for (const store of ['play', 'appStore'] as const) {
    test(`real analyze round trip (${store}): stats, character use, warnings, targets, tables and highlight show the API data`, async ({ page, request }) => {
      const probe = await request
        .post('/api/v1/keyword-density/analyze', { data: { mode: 'paste', text: 'habit tracker' }, failOnStatusCode: false })
        .catch(() => null);
      requireEndpoint(probe, 'POST /api/v1/keyword-density/analyze');

      await page.goto(PAGE_PATH);
      await expect(apiStatusBadge(page)).toHaveText(`API connected v${HEALTH_OK.version}`);
      if (store === 'appStore') await page.getByRole('radio', { name: 'App Store' }).check();
      const analyzed = page.waitForResponse((r) => r.url().endsWith('/api/v1/keyword-density/analyze') && r.request().method() === 'POST');
      await analyzeExample(page);
      const response = await analyzed;
      expect(response.status()).toBe(HTTP_OK);
      const data = (await response.json()) as KeywordDensityAnalyzeResponse;
      const example = store === 'play' ? PLAY_EXAMPLE : APP_STORE_EXAMPLE;
      const main = page.getByRole('main');

      expect(data).toMatchObject({ mode: 'fields', store, language: 'en' });
      await expect(page.getByTestId('stat-totalWords')).toHaveText(data.stats.totalWords.toLocaleString('en-US'));
      await expect(page.getByTestId('stat-uniqueWords')).toHaveText(data.stats.uniqueWords.toLocaleString('en-US'));
      expect(data.fields.map((f) => f.field)).toEqual(STORE_FIELDS[store].map((f) => f.field));
      const characterUse = main.getByRole('heading', { name: 'Character use' }).locator('..').getByRole('listitem');
      await expect(characterUse).toHaveCount(data.fields.length);
      for (const [i, field] of data.fields.entries()) {
        await expect(characterUse.nth(i)).toContainText(field.label);
        await expect(characterUse.nth(i)).toContainText(`${field.length.toLocaleString('en-US')} / ${field.limit.toLocaleString('en-US')}`);
      }

      // Every warning from the API is listed under its severity.
      for (const severity of ['high', 'medium', 'low'] as const) {
        const items = data.warnings.filter((w) => w.severity === severity);
        await expect(page.getByTestId(`warnings-${severity}`).getByRole('listitem')).toHaveCount(items.length);
        for (const warning of items) await expect(page.getByTestId(`warnings-${severity}`).getByText(warning.message, { exact: true }).first()).toBeVisible();
      }

      const targets = page.getByRole('table', { name: 'Target keyword use' });
      expect(data.targets.map((t) => t.keyword)).toEqual(example.targetKeywords);
      await expect(bodyRows(targets).getByRole('rowheader')).toHaveText(data.targets.map((t) => t.keyword));

      // The 1-word table lists every phrase, highest count first.
      const table = page.getByRole('table', { name: '1-word keywords by density' });
      await expect(bodyRows(table)).toHaveCount(data.keywords['1'].length);
      const top = data.keywords['1'][0];
      await expect(bodyRows(table).first().getByRole('rowheader')).toHaveText(top.phrase);

      // Selecting the top phrase marks its exact occurrences; the engine count can only be higher (plurals).
      await bodyRows(table).first().click();
      await expect(page.getByTestId('highlight-summary')).toContainText(`“${top.phrase}”`);
      const markCount = await marks(page).count();
      expect(markCount).toBeGreaterThan(0);
      expect(markCount).toBeLessThanOrEqual(top.count);
      await expect(page.getByTestId('highlight-summary')).toHaveText(`“${top.phrase}”: ${markCount} ${markCount === 1 ? 'match' : 'matches'} in your text`);
    });
  }
});
