import { readFileSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import type { APIResponse, Page, Request, Route } from '@playwright/test';
import type { AppResolveRequest, AppSearchResponse } from '../src/types/apps';
import type { ScreenshotConfigResponse, ScreenshotJobRequest, ScreenshotJobResponse, ScreenshotReport } from '../src/types/screenshotText';
import { SCREENSHOT_CONFIG } from '../src/lib/screenshot-text/constants';
import { EXAMPLE_SCREENSHOT_FILES, EXAMPLE_TARGET_KEYWORDS } from '../src/lib/screenshot-text/content';
import { allCaptionsText } from '../src/lib/screenshot-text/report';
import {
  APP_DETAILS,
  JOB_CREATED,
  JOB_DONE,
  JOB_DONE_UPLOAD,
  JOB_FAILED,
  jobStatus,
  PAYLOAD_TOO_LARGE_BODY,
  PLAY_DETAILS,
  RATE_LIMITED_BODY,
  REPORT,
  SEARCH_RESPONSE,
  STORE_UNAVAILABLE_BODY,
  UNSUPPORTED_MEDIA_TYPE_BODY,
  UPLOAD_RESPONSE,
} from '../src/test/fixtures/screenshotText';
import { apiStatusBadge, expect, HEALTH_OK, test, TOOL_PAGES } from './fixtures';

const PAGE_PATH = TOOL_PAGES[1].path;
const HTTP_OK = 200;
const HTTP_CREATED = 201;
const HTTP_ACCEPTED = 202;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_BAD_GATEWAY = 502;
const HTTP_SERVICE_UNAVAILABLE = 503;
const RETRY_AFTER_SECONDS = 30;
// Same tags as a11y.spec.ts: WCAG 2.0 and 2.1, levels A and AA.
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const NEXT_DEV_TOOLS_SELECTOR = 'nextjs-portal';
/** A real OCR job (3 images) takes about 5 s warm; a cold worker or a busy host needs more. */
const LIVE_JOB_TIMEOUT_MS = 60_000;
const MIB = 1024 * 1024;

const EXAMPLES_DIR = path.join(__dirname, '..', 'public', 'examples', 'screenshots');
const SAMPLE_IMAGE = path.join(EXAMPLES_DIR, EXAMPLE_SCREENSHOT_FILES[0]);
const SAMPLE_JPEG = readFileSync(SAMPLE_IMAGE);

interface ExampleText {
  file: string;
  headline: string;
  subheadline: string;
}
const EXAMPLE_TEXT = JSON.parse(readFileSync(path.join(EXAMPLES_DIR, 'screenshots.json'), 'utf8')) as { screenshots: ExampleText[] };

const pathOf = (url: URL | string) => (typeof url === 'string' ? new URL(url) : url).pathname;
const isPath = (p: string) => (url: URL) => pathOf(url) === p;
const JOB_STATUS = (url: URL) => pathOf(url).startsWith('/api/v1/screenshots/jobs/');
// App Store and Google Play image CDNs used by the fixtures.
const STORE_IMAGES = /^https:\/\/(?:is\d-ssl\.mzstatic\.com|play-lh\.googleusercontent\.com)\//;

/** Every mocked call the page made, in order. */
type Calls = { method: string; path: string; body: unknown }[];

const bodyOf = (request: Request): unknown => {
  if (request.method() === 'GET') return null;
  try {
    return request.postDataJSON() as unknown;
  } catch {
    return null;
  }
};

/**
 * Mocks the whole screenshot API. Unmocked API calls answer 599, so a test never reaches the real backend that
 * `pnpm dev` proxies to. Store images are answered with a local sample screenshot.
 */
async function mockApi(page: Page): Promise<Calls> {
  const calls: Calls = [];
  await page.route(/\/api\/v1\/(?:apps|screenshots)\//, async (route) => {
    calls.push({ method: route.request().method(), path: pathOf(route.request().url()), body: bodyOf(route.request()) });
    await route.fulfill({ status: 599, json: { error: { code: 'UNMOCKED', message: route.request().url() } } });
  });
  await page.route(STORE_IMAGES, (route) => route.fulfill({ status: HTTP_OK, contentType: 'image/jpeg', body: SAMPLE_JPEG }));
  return calls;
}

/** Registers a route that records its call (routes added later win over the 599 catch-all). */
async function answer(page: Page, calls: Calls, url: (url: URL) => boolean, handler: (route: Route) => Promise<void>) {
  await page.route(url, async (route) => {
    calls.push({ method: route.request().method(), path: pathOf(route.request().url()), body: bodyOf(route.request()) });
    await handler(route);
  });
}

const mockSearch = (page: Page, calls: Calls, json: AppSearchResponse = SEARCH_RESPONSE) =>
  answer(page, calls, isPath('/api/v1/apps/search'), (route) => route.fulfill({ status: HTTP_OK, json }));

const mockResolve = (page: Page, calls: Calls) =>
  answer(page, calls, isPath('/api/v1/apps/resolve'), (route) => {
    const body = route.request().postDataJSON() as AppResolveRequest;
    return route.fulfill({ status: HTTP_OK, json: body.store === 'play' ? PLAY_DETAILS : APP_DETAILS });
  });

const mockCreateJob = (page: Page, calls: Calls) =>
  answer(page, calls, isPath('/api/v1/screenshots/jobs'), (route) => route.fulfill({ status: HTTP_ACCEPTED, json: JOB_CREATED }));

/** Job polls answer queued, then running (1 of 3 done), then `final`. */
const mockJobPolls = (page: Page, calls: Calls, final: ScreenshotJobResponse) => {
  let polls = 0;
  return answer(page, calls, JOB_STATUS, (route) => {
    polls += 1;
    const json = polls === 1 ? jobStatus('queued', 0) : polls === 2 ? jobStatus('running', 1) : final;
    return route.fulfill({ status: HTTP_OK, json });
  });
};

const searchBox = (page: Page) => page.getByRole('combobox', { name: 'App name or store link' });
const extractButton = (page: Page) => page.getByRole('button', { name: 'Extract text', exact: true });
const resultsHeading = (page: Page) => page.getByRole('heading', { level: 2, name: 'Results' });
const uploadTab = (page: Page) => page.getByRole('tab', { name: /Upload screenshots/ });
const uploadItems = (page: Page) => page.getByTestId('upload-item');
const lineBox = (page: Page, screenshot: number, line: number) => page.getByTestId(`boxes-${screenshot}`).locator(`[data-line="${line}"]`);

async function openTool(page: Page) {
  await page.goto(PAGE_PATH);
  // The badge leaves "Checking API…" only after hydration, so the form is interactive from here on.
  await expect(apiStatusBadge(page)).toHaveText(`API connected v${HEALTH_OK.version}`);
}

/** Search "habit", pick the first suggestion and wait for its listing. */
async function pickApp(page: Page) {
  await searchBox(page).fill('habit');
  await page.getByRole('option', { name: /Habit Garden: Daily Tracker/ }).click();
  await expect(page.getByTestId('picked-app')).toBeVisible();
}

/** A full mocked run over the App Store app, ending on the results. */
async function showAppReport(page: Page, final: ScreenshotJobResponse = JOB_DONE): Promise<Calls> {
  const calls = await mockApi(page);
  await mockSearch(page, calls);
  await mockResolve(page, calls);
  await mockCreateJob(page, calls);
  await mockJobPolls(page, calls, final);
  await openTool(page);
  await pickApp(page);
  await extractButton(page).click();
  await expect(resultsHeading(page)).toBeVisible();
  return calls;
}

test.describe('screenshot text extractor (mocked API)', () => {
  test('search, pick an app and a device, extract: queued, running, then the full report', async ({ page }) => {
    const calls = await mockApi(page);
    await mockSearch(page, calls);
    await mockResolve(page, calls);
    await mockCreateJob(page, calls);
    await mockJobPolls(page, calls, JOB_DONE);
    await openTool(page);

    await expect(page.getByRole('tab', { name: /Find app/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('radio', { name: 'App Store' })).toBeChecked();
    // Keyboard: the list opens on the first result; arrows move, Enter picks.
    await searchBox(page).fill('habit');
    await expect(page.getByRole('listbox', { name: 'App suggestions' }).getByRole('option')).toHaveCount(SEARCH_RESPONSE.results.length);
    await searchBox(page).press('ArrowDown');
    await searchBox(page).press('ArrowUp');
    await searchBox(page).press('Enter');

    const picked = page.getByTestId('picked-app');
    await expect(picked.getByText('Habit Garden: Daily Tracker')).toBeVisible();
    expect(calls.find((c) => c.path === '/api/v1/apps/resolve')?.body).toEqual({ input: '1234567890', store: 'appStore', country: 'us', lang: 'en' });

    // Device choice: iPhone first; iPad has its own screenshots.
    const strip = picked.getByRole('list', { name: 'Screenshots that will be read' });
    await expect(picked.getByRole('radio', { name: /iPhone/ })).toBeChecked();
    await expect(strip.getByRole('img')).toHaveCount(APP_DETAILS.screenshots.iphone.length);
    await picked.getByRole('radio', { name: /iPad/ }).check();
    await expect(picked.getByRole('radio', { name: /iPad/ })).toBeChecked();
    await expect(strip.getByRole('img')).toHaveCount(APP_DETAILS.screenshots.ipad.length);
    await picked.getByRole('radio', { name: /iPhone/ }).check();
    await expect(strip.getByRole('img')).toHaveCount(APP_DETAILS.screenshots.iphone.length);

    const targets = page.getByRole('textbox', { name: /Target keywords/ });
    await targets.fill('daily routine');
    await targets.press('Enter');
    await targets.fill('sleep sounds');
    await targets.press('Enter');
    await expect(page.getByRole('list', { name: 'Target keywords' }).getByRole('listitem')).toHaveText(['daily routine', 'sleep sounds']);

    await extractButton(page).click();
    const progress = page.getByTestId('job-progress');
    await expect(progress).toContainText('Waiting for a free OCR worker');
    await expect(progress).toContainText('Reading screenshot 2 of 3');
    await expect(progress.getByRole('progressbar', { name: 'Reading screenshots' })).toHaveAttribute('aria-valuenow', '1');
    await expect(resultsHeading(page)).toBeVisible();
    await expect(progress).toHaveCount(0);

    const job = calls.find((c) => c.method === 'POST' && c.path === '/api/v1/screenshots/jobs')?.body as ScreenshotJobRequest;
    expect(job).toEqual({
      source: 'app',
      store: 'appStore',
      appId: '1234567890',
      country: 'us',
      device: 'iphone',
      language: 'en',
      targetKeywords: ['daily routine', 'sleep sounds'],
    });
    await expect(page.getByRole('status').filter({ hasText: 'Text extracted from 2 screenshots' })).toBeAttached();

    // Stats, cards, the failed screenshot, warnings.
    await expect(page.getByTestId('stat-screenshots')).toHaveText('3');
    await expect(page.getByTestId('stat-withCaption')).toHaveText('2');
    await expect(page.getByTestId('stat-averageConfidence')).toHaveText('86%');
    await expect(page.getByTestId('headline-1')).toContainText('Build better habits');
    await expect(page.getByTestId('subheadline-2')).toContainText('Weekly charts show your progress');
    await expect(page.getByTestId('screenshot-card-3')).toContainText('The store image could not be downloaded.');
    for (const warning of REPORT.warnings) await expect(page.getByText(warning.message)).toBeVisible();

    // Targets per screenshot.
    const targetTable = page.getByRole('table', { name: 'Target keywords per screenshot' });
    await expect(targetTable.getByRole('row', { name: /daily routine/ })).toContainText('Found');
    await expect(targetTable.getByRole('row', { name: /sleep sounds/ })).toContainText('Missing');

    // Caption keyword tables reuse Tool 1's tables, with one column per screenshot.
    const words = page.getByRole('table', { name: '1-word keywords by density' });
    for (const n of [1, 2, 3]) await expect(words.getByRole('columnheader', { name: `Screenshot ${n}` })).toBeVisible();
    await expect(words.locator('tbody tr')).toHaveCount(REPORT.keywords['1'].length);
    await page.getByRole('tab', { name: /2 words/ }).click();
    await expect(page.getByRole('table', { name: '2-word keywords by density' }).locator('tbody tr')).toHaveText([/daily routine/]);
    await expect(page.getByText(/reported to read the caption text/)).toBeVisible();
  });

  test('a pasted Google Play link resolves at once and switches the store', async ({ page }) => {
    const calls = await mockApi(page);
    await mockSearch(page, calls);
    await mockResolve(page, calls);
    await openTool(page);

    const link = 'https://play.google.com/store/apps/details?id=com.example.habitgarden&gl=gb';
    await searchBox(page).fill(link);
    const picked = page.getByTestId('picked-app');
    await expect(picked.getByText('Habit Garden', { exact: true })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Google Play' })).toBeChecked();
    await expect(picked.getByText('Android phone screenshots')).toBeVisible();
    await expect(picked.getByRole('list', { name: 'Screenshots that will be read' }).getByRole('img')).toHaveCount(PLAY_DETAILS.screenshots.android.length);
    expect(calls.filter((c) => c.path === '/api/v1/apps/search')).toHaveLength(0);
    expect(calls.find((c) => c.path === '/api/v1/apps/resolve')?.body).toEqual({ input: link, store: 'play', country: 'gb', lang: 'en' });
  });

  test('a link from another site is refused without an API call', async ({ page }) => {
    const calls = await mockApi(page);
    await openTool(page);
    await searchBox(page).fill('https://example.com/app/id123456789');
    await expect(page.getByText(/Paste an App Store link \(apps\.apple\.com\)/)).toBeVisible();
    await expect(searchBox(page)).toHaveAttribute('aria-invalid', 'true');
    expect(calls).toHaveLength(0);
  });

  test('upload: thumbnails, progress, client and API errors per file, then extract the good files', async ({ page }) => {
    const calls = await mockApi(page);
    let uploads = 0;
    await answer(page, calls, isPath('/api/v1/screenshots/uploads'), async (route) => {
      const form = route.request().postDataBuffer()?.toString('latin1') ?? '';
      if (form.includes('filename="huge.jpg"')) return route.fulfill({ status: 413, json: PAYLOAD_TOO_LARGE_BODY });
      if (form.includes('filename="fake.jpg"')) return route.fulfill({ status: 415, json: UNSUPPORTED_MEDIA_TYPE_BODY });
      if (form.includes('filename="broken.jpg"')) {
        return route.fulfill({
          status: 422,
          json: { error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: [{ loc: ['body', 'file'], msg: 'Damaged', type: 'image_unreadable' }] } },
        });
      }
      uploads += 1;
      return route.fulfill({ status: HTTP_CREATED, json: UPLOAD_RESPONSE(uploads) });
    });
    await mockCreateJob(page, calls);
    await mockJobPolls(page, calls, JOB_DONE_UPLOAD);
    await openTool(page);

    await uploadTab(page).click();
    await expect(uploadTab(page)).toHaveAttribute('aria-selected', 'true');
    const jpeg = (name: string) => ({ name, mimeType: 'image/jpeg', buffer: SAMPLE_JPEG });
    await page.getByTestId('file-input').setInputFiles([
      jpeg('shot-1.jpg'),
      { name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('this is not an image') },
      { name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(10 * MIB + 1) },
      jpeg('huge.jpg'),
      jpeg('fake.jpg'),
      jpeg('broken.jpg'),
      jpeg('shot-2.jpg'),
    ]);

    await expect(page.getByTestId('upload-notice')).toHaveText('Added 7 files.');
    await expect(uploadItems(page)).toHaveCount(7);
    await expect(uploadItems(page).filter({ hasText: 'Uploaded' })).toHaveCount(2);
    const item = (name: string) => uploadItems(page).filter({ hasText: name });
    await expect(item('notes.png')).toContainText('Not a PNG, JPEG or WebP image.');
    await expect(item('big.png')).toContainText('Larger than 10 MB.');
    await expect(item('huge.jpg')).toContainText('The image is larger than 10 MB.');
    await expect(item('fake.jpg')).toContainText('Not a PNG, JPEG or WebP image.');
    await expect(item('broken.jpg')).toContainText('The image could not be read.');
    // Client checks never reach the API: 2 good + 3 refused by the API.
    expect(calls.filter((c) => c.path === '/api/v1/screenshots/uploads')).toHaveLength(5);
    // Thumbnails of the picked files (local blob: previews).
    await expect(item('shot-1.jpg').locator('img')).toHaveAttribute('src', /^blob:/);

    await item('notes.png').getByRole('button', { name: 'Remove notes.png' }).click();
    await expect(uploadItems(page)).toHaveCount(6);
    await expect(page.getByText('4 files with errors will be skipped.')).toBeVisible();

    await extractButton(page).click();
    await expect(resultsHeading(page)).toBeVisible();
    const job = calls.find((c) => c.method === 'POST' && c.path === '/api/v1/screenshots/jobs')?.body;
    expect(job).toEqual({ source: 'upload', uploadIds: [UPLOAD_RESPONSE(1).uploadId, UPLOAD_RESPONSE(2).uploadId], language: 'en', targetKeywords: [] });
    // Upload results show the local preview of each file.
    await expect(page.getByTestId('screenshot-card-1').getByRole('img', { name: 'Screenshot 1' })).toHaveAttribute('src', /^blob:/);
  });

  test('"Try an example" in both tabs', async ({ page }) => {
    const calls = await mockApi(page);
    await mockSearch(page, calls);
    let uploads = 0;
    await answer(page, calls, isPath('/api/v1/screenshots/uploads'), (route) => {
      uploads += 1;
      return route.fulfill({ status: HTTP_CREATED, json: UPLOAD_RESPONSE(uploads) });
    });
    await openTool(page);

    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(searchBox(page)).toHaveValue('habit tracker');
    await expect(searchBox(page)).toBeFocused();
    await expect(page.getByRole('option', { name: /Habit Garden: Daily Tracker/ })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Target keywords' }).getByRole('listitem')).toHaveText([...EXAMPLE_TARGET_KEYWORDS]);

    await uploadTab(page).click();
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(uploadItems(page)).toHaveCount(EXAMPLE_SCREENSHOT_FILES.length);
    await expect(uploadItems(page).filter({ hasText: 'Uploaded' })).toHaveCount(EXAMPLE_SCREENSHOT_FILES.length);
    for (const name of EXAMPLE_SCREENSHOT_FILES) await expect(uploadItems(page).filter({ hasText: name })).toHaveCount(1);
  });

  test('STORE_UNAVAILABLE on search: one click switches to the Upload tab', async ({ page }) => {
    const calls = await mockApi(page);
    await answer(page, calls, isPath('/api/v1/apps/search'), (route) => route.fulfill({ status: HTTP_BAD_GATEWAY, json: STORE_UNAVAILABLE_BODY }));
    await openTool(page);

    await searchBox(page).fill('habit');
    const alert = page.getByTestId('search-error');
    await expect(alert).toContainText('The store did not answer');
    await alert.getByRole('button', { name: 'Upload screenshots instead' }).click();
    await expect(uploadTab(page)).toHaveAttribute('aria-selected', 'true');
    await expect(uploadTab(page)).toBeFocused();
    await expect(page.getByTestId('dropzone')).toBeVisible();
  });

  test('a 429 when starting the job shows the Retry-After wait', async ({ page }) => {
    const calls = await mockApi(page);
    await mockSearch(page, calls);
    await mockResolve(page, calls);
    await answer(page, calls, isPath('/api/v1/screenshots/jobs'), (route) =>
      route.fulfill({ status: HTTP_TOO_MANY_REQUESTS, json: RATE_LIMITED_BODY, headers: { 'Retry-After': String(RETRY_AFTER_SECONDS) } }),
    );
    await openTool(page);
    await pickApp(page);
    await extractButton(page).click();
    await expect(page.getByTestId('job-error')).toContainText(`Too many requests. Try again in ${RETRY_AFTER_SECONDS} seconds.`);
  });

  test('a failed job shows its error and Try again starts a new job', async ({ page }) => {
    const calls = await mockApi(page);
    await mockSearch(page, calls);
    await mockResolve(page, calls);
    await mockCreateJob(page, calls);
    await answer(page, calls, JOB_STATUS, (route) => route.fulfill({ status: HTTP_OK, json: JOB_FAILED }));
    await openTool(page);
    await pickApp(page);
    await extractButton(page).click();

    const alert = page.getByTestId('job-error');
    await expect(alert).toContainText('Text extraction failed');
    await expect(alert).toContainText(JOB_FAILED.error?.message ?? '');
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(alert).toContainText('Text extraction failed');
    expect(calls.filter((c) => c.method === 'POST' && c.path === '/api/v1/screenshots/jobs')).toHaveLength(2);
  });

  test('a queue outage (503) when starting the job is an error, not a hang', async ({ page }) => {
    const calls = await mockApi(page);
    await mockSearch(page, calls);
    await mockResolve(page, calls);
    await answer(page, calls, isPath('/api/v1/screenshots/jobs'), (route) =>
      route.fulfill({ status: HTTP_SERVICE_UNAVAILABLE, json: { error: { code: 'QUEUE_UNAVAILABLE', message: 'The job could not be queued' } } }),
    );
    await openTool(page);
    await pickApp(page);
    await extractButton(page).click();
    await expect(page.getByTestId('job-error')).toContainText('The server had a problem. Please try again.');
  });

  test('hovering or focusing a caption marks its OCR boxes on the image', async ({ page, isMobile }) => {
    await showAppReport(page);
    const headline = lineBox(page, 1, 0);
    const subheadline = lineBox(page, 1, 1);
    await expect(headline).toBeVisible();
    await expect(headline).not.toHaveAttribute('data-active');

    if (!isMobile) {
      await page.getByTestId('headline-1').hover();
      await expect(headline).toHaveAttribute('data-active', 'true');
      await expect(subheadline).not.toHaveAttribute('data-active');
    }

    // Keyboard: focusing the copy button of a part marks that part.
    await page.getByRole('button', { name: 'Copy subheadline of screenshot 1' }).focus();
    await expect(subheadline).toHaveAttribute('data-active', 'true');
    await expect(headline).not.toHaveAttribute('data-active');

    // Other (UI) text: each line marks its own box.
    const card = page.getByTestId('screenshot-card-1');
    await card.getByText(/Other text \(2 lines\)/).click();
    await card.getByTestId('ui-line').first().focus();
    await expect(lineBox(page, 1, 2)).toHaveAttribute('data-active', 'true');
    await expect(subheadline).not.toHaveAttribute('data-active');
  });

  test('copy buttons put the caption text on the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await showAppReport(page);
    // Windows clipboards turn line ends into CRLF.
    const readClipboard = async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');

    await page.getByRole('button', { name: 'Copy all captions' }).click();
    await expect(page.getByText('All captions copied')).toBeVisible();
    expect(await readClipboard()).toBe(allCaptionsText(REPORT));

    await page.getByRole('button', { name: 'Copy headline of screenshot 2' }).click();
    await expect.poll(readClipboard).toBe('See your streaks grow');
  });

  test('results: no horizontal scroll, and no WCAG 2.1 A/AA violations (axe-core)', async ({ page }) => {
    await showAppReport(page);
    await expect(page.getByTestId('screenshot-card-1').getByRole('img', { name: 'Screenshot 1' })).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).exclude(NEXT_DEV_TOOLS_SELECTOR).analyze();
    const summary = violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map((node) => node.target.join(' ')) }));
    expect(summary).toEqual([]);
  });
});

test.describe('screenshot text extractor (live backend)', { tag: '@live' }, () => {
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

  test('frontend OCR languages, limits and devices equal GET /api/v1/screenshots/config', async ({ request }) => {
    const response = await request.get('/api/v1/screenshots/config', { failOnStatusCode: false }).catch(() => null);
    requireEndpoint(response, 'GET /api/v1/screenshots/config');
    const config = (await response?.json()) as ScreenshotConfigResponse;
    expect(config).toEqual(SCREENSHOT_CONFIG);
  });

  test('a real app search returns apps with the contract fields', async ({ request }) => {
    const response = await request.get('/api/v1/apps/search?q=duolingo&store=appStore&country=us&limit=3', { failOnStatusCode: false }).catch(() => null);
    if (response?.status() === HTTP_BAD_GATEWAY) test.skip(true, 'The App Store answered STORE_UNAVAILABLE (502); try again later.');
    requireEndpoint(response, 'GET /api/v1/apps/search');
    const { results } = (await response?.json()) as AppSearchResponse;
    expect(results.length).toBeGreaterThan(0);
    for (const app of results) {
      expect(app).toEqual(
        expect.objectContaining({ store: 'appStore', appId: expect.stringMatching(/^\d+$/), title: expect.any(String), url: expect.stringContaining('apps.apple.com') }),
      );
    }
  });

  test('the 3 sample screenshots through the UI give the headlines in screenshots.json', async ({ page, request }) => {
    test.setTimeout(LIVE_JOB_TIMEOUT_MS + 30_000);
    const probe = await request.get('/api/v1/screenshots/config', { failOnStatusCode: false }).catch(() => null);
    requireEndpoint(probe, 'GET /api/v1/screenshots/config');

    await openTool(page);
    await uploadTab(page).click();
    await page.getByRole('button', { name: 'Try an example' }).click();
    await expect(uploadItems(page).filter({ hasText: 'Uploaded' })).toHaveCount(EXAMPLE_SCREENSHOT_FILES.length);

    const created = page.waitForResponse((r) => pathOf(r.url()) === '/api/v1/screenshots/jobs' && r.request().method() === 'POST');
    await extractButton(page).click();
    const createdResponse = await created;
    if (createdResponse.status() === HTTP_SERVICE_UNAVAILABLE) test.skip(true, 'The OCR queue is not available (503 QUEUE_UNAVAILABLE): start the worker.');
    if (createdResponse.status() === HTTP_TOO_MANY_REQUESTS) test.skip(true, 'OCR job rate limit reached (429): clear the limiter key or wait.');
    expect(createdResponse.status()).toBe(HTTP_ACCEPTED);

    const finished = page.waitForResponse(
      async (r) => {
        if (!JOB_STATUS(new URL(r.url())) || r.status() !== HTTP_OK) return false;
        const job = (await r.json()) as ScreenshotJobResponse;
        return job.status === 'done' || job.status === 'failed';
      },
      { timeout: LIVE_JOB_TIMEOUT_MS },
    );
    const job = (await (await finished).json()) as ScreenshotJobResponse;
    expect(job.error).toBeNull();
    await expect(resultsHeading(page)).toBeVisible();

    const normalize = (text: string) =>
      text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
    const report = job.result as ScreenshotReport;
    expect(report.screenshots.map((s) => normalize(s.headline))).toEqual(EXAMPLE_TEXT.screenshots.map((s) => normalize(s.headline)));
    expect(report.screenshots.map((s) => normalize(s.subheadline))).toEqual(EXAMPLE_TEXT.screenshots.map((s) => normalize(s.subheadline)));
    for (const [i, expected] of EXAMPLE_TEXT.screenshots.entries()) {
      await expect(page.getByTestId(`headline-${i + 1}`)).toContainText(expected.headline, { ignoreCase: true });
    }
    // "habit tracker" is on no caption, "daily routine" is on the first one.
    expect(report.targets.find((t) => t.keyword === 'daily routine')).toMatchObject({ status: 'found', screenshots: [1] });
  });
});
