import { apiStatusBadge, expect, HEALTH_OK, NOT_FOUND_PATH, PUBLIC_PATHS, test } from './fixtures';

// Chromium logs the 404 status of the not-found document itself as a console error. Only that entry is expected.
const DOCUMENT_404_CONSOLE_ERROR = 'Failed to load resource: the server responded with a status of 404';

for (const path of [...PUBLIC_PATHS, NOT_FOUND_PATH]) {
  test.describe(`page health on ${path}`, () => {
    test('loads without console errors or uncaught exceptions', async ({ page, baseURL }) => {
      const errors: string[] = [];
      const documentUrl = new URL(path, baseURL).href;
      page.on('console', (message) => {
        if (message.type() !== 'error') return;
        const isExpected404 =
          path === NOT_FOUND_PATH &&
          message.text().startsWith(DOCUMENT_404_CONSOLE_ERROR) &&
          message.location().url === documentUrl;
        if (!isExpected404) errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));

      await page.goto(path);
      // The badge only leaves "Checking API…" after hydration and the (mocked) health call, so the page has settled.
      await expect(apiStatusBadge(page)).toHaveText(`API connected v${HEALTH_OK.version}`);

      expect(errors).toEqual([]);
    });

    test('has no horizontal scroll at this viewport width', async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      // clientWidth is the layout viewport without the vertical scrollbar. window.innerWidth includes it, which
      // would hide up to a scrollbar's width of overflow in headed runs where scrollbars are shown.
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  });
}
