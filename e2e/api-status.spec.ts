import { apiStatusBadge, expect, HEALTH_OK, HEALTH_ROUTE, test } from './fixtures';

const HTTP_OK = 200;
const HTTP_INTERNAL_SERVER_ERROR = 500;
// Same as REFRESH_MS in src/components/ApiStatus.tsx: how often the badge re-checks the API.
const HEALTH_REFRESH_MS = 60_000;
const HEALTH_ERROR_BODY = { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } };

test.describe('API status badge (mocked API)', () => {
  // Each test installs its own /api/v1/health handler.
  test.use({ mockHealthApi: false });

  test('shows "API connected" with the version when the health check succeeds', async ({ page }) => {
    await page.route(HEALTH_ROUTE, (route) => route.fulfill({ status: HTTP_OK, json: HEALTH_OK }));
    await page.goto('/');

    await expect(apiStatusBadge(page)).toHaveText(`API connected v${HEALTH_OK.version}`);
  });

  test('shows "API offline" when the health check returns 500', async ({ page }) => {
    await page.route(HEALTH_ROUTE, (route) => route.fulfill({ status: HTTP_INTERNAL_SERVER_ERROR, json: HEALTH_ERROR_BODY }));
    await page.goto('/');

    await expect(apiStatusBadge(page)).toHaveText('API offline');
  });

  test('shows "API offline" when the API cannot be reached', async ({ page }) => {
    await page.route(HEALTH_ROUTE, (route) => route.abort('connectionrefused'));
    await page.goto('/');

    await expect(apiStatusBadge(page)).toHaveText('API offline');
  });

  test('shows "Checking API…" while the health check is in flight', async ({ page }) => {
    // The server-rendered HTML already says "Checking API…", so the assertion only proves something once the
    // hydrated client has sent its request and is waiting on it.
    let markRequested = () => {};
    const requested = new Promise<void>((resolve) => {
      markRequested = resolve;
    });
    let releaseResponse = () => {};
    const responseReleased = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });
    await page.route(HEALTH_ROUTE, async (route) => {
      markRequested();
      await responseReleased;
      await route.fulfill({ status: HTTP_OK, json: HEALTH_OK });
    });
    await page.goto('/');
    await requested;

    await expect(apiStatusBadge(page)).toHaveText('Checking API…');
    releaseResponse();
    await expect(apiStatusBadge(page)).toHaveText(`API connected v${HEALTH_OK.version}`);
  });

  test('re-checks every 60 s and recovers from "API offline"', async ({ page }) => {
    await page.clock.install();
    let apiUp = false;
    await page.route(HEALTH_ROUTE, (route) =>
      apiUp
        ? route.fulfill({ status: HTTP_OK, json: HEALTH_OK })
        : route.fulfill({ status: HTTP_INTERNAL_SERVER_ERROR, json: HEALTH_ERROR_BODY }),
    );
    await page.goto('/');
    await expect(apiStatusBadge(page)).toHaveText('API offline');

    apiUp = true;
    await page.clock.fastForward(HEALTH_REFRESH_MS);

    await expect(apiStatusBadge(page)).toHaveText(`API connected v${HEALTH_OK.version}`);
  });
});

test.describe('API status badge (live backend)', { tag: '@live' }, () => {
  test.use({ mockHealthApi: false });

  test('shows "API connected" through the Next.js /api rewrite', async ({ page, request }) => {
    const response = await request.get('/api/v1/health', { failOnStatusCode: false }).catch(() => null);
    if (response?.status() !== HTTP_OK) {
      test.skip(
        true,
        `Backend not reachable through the /api rewrite (GET /api/v1/health -> ${response?.status() ?? 'no response'}). ` +
          'Start it with "docker compose up -d", or exclude this test with --grep-invert @live.',
      );
      return;
    }
    const { version } = (await response.json()) as { version: string };

    await page.goto('/');

    await expect(apiStatusBadge(page)).toHaveText(`API connected v${version}`);
  });
});
