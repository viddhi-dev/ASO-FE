// Phase 4 flows (plan section 22): coverage map, AI rewrite, exports with the email gate, share links, the shared
// report page and prefilled links. Mocked API routes, plus one @live share round trip.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import type { RewriteResponse } from '../src/types/ai';
import { AUDIT_APP_URL, AUDIT_RESPONSE } from '../src/test/fixtures/appAudit';
import { APP_STORE_RESPONSE, APP_STORE_SCORE, PLAY_RESPONSE } from '../src/test/fixtures/keywordDensity';
import { JOB_CREATED, JOB_DONE, JOB_ID, REPORT } from '../src/test/fixtures/screenshotText';
import { apiStatusBadge, expect, HEALTH_OK, test, TOOL_PAGES } from './fixtures';

const TOOL1 = TOOL_PAGES[0].path;
const HTTP_OK = 200;
const HTTP_CREATED = 201;
const HTTP_ACCEPTED = 202;
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const NEXT_DEV_TOOLS_SELECTOR = 'nextjs-portal';
const SHARE_ID = 'abcdefghijkl';

async function openTool1(page: Page, path = TOOL1) {
  await page.goto(path);
  await expect(apiStatusBadge(page)).toHaveText(`API connected v${HEALTH_OK.version}`);
}

async function addTarget(page: Page, keyword: string) {
  const box = page.getByRole('textbox', { name: /Target keywords/ });
  await box.fill(keyword);
  await box.press('Enter');
}

async function auditApp(page: Page) {
  await page.route('**/api/v1/keyword-density/app', (route) => route.fulfill({ status: HTTP_OK, json: AUDIT_RESPONSE }));
  await page.getByRole('combobox', { name: 'App' }).fill(AUDIT_APP_URL);
  await addTarget(page, 'habit tracker');
  await page.getByRole('button', { name: 'Audit app' }).click();
  await expect(page.getByTestId('audited-app')).toBeVisible();
}

test.describe('Phase 4 (mocked API)', () => {
  test('coverage map: screenshot text is read, mapped and added to the score', async ({ page }) => {
    await openTool1(page);
    await auditApp(page);
    await page.route('**/api/v1/screenshots/jobs', (route) => route.fulfill({ status: HTTP_ACCEPTED, json: JOB_CREATED }));
    await page.route(`**/api/v1/screenshots/jobs/${JOB_ID}`, (route) => route.fulfill({ status: HTTP_OK, json: JOB_DONE }));
    const rescored = { ...APP_STORE_RESPONSE, score: { ...APP_STORE_SCORE, version: '2', total: 85, checkedMax: 100 } };
    let analyzeBody: Record<string, unknown> | null = null;
    await page.route('**/api/v1/keyword-density/analyze', async (route) => {
      analyzeBody = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({ status: HTTP_OK, json: rescored });
    });

    await page.getByRole('button', { name: 'Add screenshot text' }).click();

    const map = page.getByTestId('coverage-map');
    await expect(map).toBeVisible();
    await expect(map.getByRole('columnheader', { name: 'Screenshot 1' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'ASO Text Score 85 out of 100, good' })).toBeVisible();
    expect(analyzeBody).toMatchObject({ screenshotCaptions: [REPORT.screenshots[0].caption, REPORT.screenshots[1].caption, ''] });
    await expect(page.getByTestId('audited-app')).toBeVisible();
  });

  test('AI rewrite appears only while AI is on, and "Use this text" re-analyzes', async ({ page }) => {
    await page.route('**/api/v1/ai/status', (route) => route.fulfill({ status: HTTP_OK, json: { rewrite: true, visionFallback: true } }));
    const rewritten: RewriteResponse = {
      field: 'shortDescription',
      text: 'Habit tracker for busy people: build a routine in minutes.',
      length: 59,
      limit: 80,
      targets: [],
      warnings: [],
    };
    await page.route('**/api/v1/ai/rewrite', (route) => route.fulfill({ status: HTTP_OK, json: rewritten }));
    const analyzed: Record<string, unknown>[] = [];
    await page.route('**/api/v1/keyword-density/analyze', async (route) => {
      analyzed.push(route.request().postDataJSON() as Record<string, unknown>);
      await route.fulfill({ status: HTTP_OK, json: PLAY_RESPONSE });
    });
    await openTool1(page);
    await page.getByRole('tab', { name: /Fields/ }).click();
    await page.getByLabel('Title', { exact: true }).fill('Habitly');
    await addTarget(page, 'habit tracker');
    await page.getByRole('button', { name: 'Analyze' }).click();

    await page.getByRole('button', { name: 'Rewrite with AI' }).click();
    await expect(page.getByTestId('rewrite-new')).toContainText(rewritten.text);
    await page.getByRole('button', { name: 'Use this text' }).click();

    await expect(page.getByLabel('Short description', { exact: true })).toHaveValue(rewritten.text);
    await expect.poll(() => analyzed.length).toBe(2);
    expect(analyzed[1]).toMatchObject({ fields: { title: 'Habitly', shortDescription: rewritten.text } });
  });

  test('CSV export asks for an email once, then downloads; Share link gives a URL', async ({ page }) => {
    await page.route('**/api/v1/keyword-density/analyze', (route) => route.fulfill({ status: HTTP_OK, json: PLAY_RESPONSE }));
    const leads: Record<string, unknown>[] = [];
    await page.route('**/api/v1/leads', async (route) => {
      leads.push(route.request().postDataJSON() as Record<string, unknown>);
      await route.fulfill({ status: HTTP_CREATED, json: { leadId: 'l1' } });
    });
    await page.route('**/api/v1/reports', (route) =>
      route.fulfill({ status: HTTP_CREATED, json: { shareId: SHARE_ID, url: `/tools/r/${SHARE_ID}`, expiresAt: '2026-12-31T00:00:00Z' } }),
    );
    await openTool1(page);
    await page.getByRole('tab', { name: /Fields/ }).click();
    await page.getByRole('button', { name: 'Try an example' }).click();
    await page.getByRole('button', { name: 'Analyze' }).click();

    await page.getByRole('button', { name: 'Export CSV' }).click();
    const dialog = page.getByRole('dialog', { name: 'Get your CSV report' });
    await dialog.getByLabel('Email').fill('dev@example.com');
    const firstDownload = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Download' }).click();
    expect((await firstDownload).suggestedFilename()).toMatch(/^aso-keyword-density-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(leads).toEqual([{ email: 'dev@example.com', consentMarketing: false, purpose: 'export_csv', tool: 'keyword-density' }]);

    const second = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export CSV' }).click();
    await second;
    expect(leads).toHaveLength(1); // remembered for the session

    await page.getByRole('button', { name: 'Share link' }).click();
    await expect(page.getByRole('textbox', { name: 'Share link' })).toHaveValue(new RegExp(`/tools/r/${SHARE_ID}$`));
  });

  test('the shared report page is read-only, noindex and accessible', async ({ page }) => {
    await page.route(`**/api/v1/reports/${SHARE_ID}`, (route) =>
      route.fulfill({
        status: HTTP_OK,
        json: {
          shareId: SHARE_ID,
          tool: 'keyword-density',
          createdAt: '2026-12-01T10:00:00Z',
          expiresAt: '2026-12-31T10:00:00Z',
          app: null,
          input: { analyze: { mode: 'fields', store: 'appStore', fields: { title: 'Habit Tracker' }, targetKeywords: ['habit tracker'] } },
          result: APP_STORE_RESPONSE,
        },
      }),
    );
    await page.goto(`/tools/r/${SHARE_ID}`);

    await expect(page.getByTestId('shared-report-title')).toHaveText('ASO Keyword Density Checker');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.getByTestId('export-bar')).toHaveCount(0);
    await expect(page.getByRole('img', { name: /^ASO Text Score/ })).toBeVisible();

    const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).exclude(NEXT_DEV_TOOLS_SELECTOR).analyze();
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target.join(' ')) }))).toEqual([]);
  });

  test('a prefilled link fills App search but does not audit', async ({ page }) => {
    let audits = 0;
    await page.route('**/api/v1/keyword-density/app', (route) => {
      audits += 1;
      return route.fulfill({ status: HTTP_OK, json: AUDIT_RESPONSE });
    });
    await openTool1(page, `${TOOL1}?app=${encodeURIComponent(AUDIT_APP_URL)}&kw=habit%20tracker,routine&country=us`);

    await expect(page.getByTestId('app-target')).toContainText('Ready to audit');
    await expect(page.getByRole('list', { name: 'Target keywords' }).getByRole('listitem')).toHaveText(['habit tracker', 'routine']);
    expect(audits).toBe(0);
  });
});

test.describe('Phase 4 (live backend)', { tag: '@live' }, () => {
  test('a share link made through the API opens on the shared page', async ({ page, request }) => {
    const response = await request
      .post('/api/v1/reports', {
        data: { tool: 'keyword-density', analyze: { mode: 'fields', store: 'play', fields: { title: 'Habit Tracker' }, targetKeywords: ['habit tracker'] } },
        failOnStatusCode: false,
      })
      .catch(() => null);
    test.skip(response?.status() !== HTTP_CREATED, 'POST /api/v1/reports is not reachable (start the backend with docker compose up -d)');
    const { url } = (await response?.json()) as { url: string };

    await page.goto(url);

    await expect(page.getByTestId('shared-report-title')).toHaveText('ASO Keyword Density Checker');
    await expect(page.getByRole('img', { name: /^ASO Text Score/ })).toBeVisible();
  });
});
