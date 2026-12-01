import AxeBuilder from '@axe-core/playwright';
import { apiStatusBadge, expect, HEALTH_OK, NOT_FOUND_PATH, PUBLIC_PATHS, test } from './fixtures';

// Links and buttons in the app's own landmarks plus the skip link. Scoped this way so the Next.js dev tools
// (a shadow-root portal on <body> that only exists under `next dev`) are not counted as page content.
const INTERACTIVE_SELECTOR =
  'body > a[href], :is(header, main, footer) :is(a[href], button, [role="button"], [role="link"])';
// WCAG 2.0 and 2.1, levels A and AA (axe-core rule tags).
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
// The Next.js dev tools overlay (<nextjs-portal>, only under `next dev`) is not part of the site.
const NEXT_DEV_TOOLS_SELECTOR = 'nextjs-portal';

test('skip link is the first tab stop and moves focus into <main>', async ({ page }) => {
  await page.goto('/');
  const skipLink = page.getByRole('link', { name: 'Skip to content' });
  await expect(skipLink).toHaveAttribute('href', '#main');
  await expect(page.getByRole('main')).toHaveAttribute('id', 'main');

  await page.keyboard.press('Tab');
  await expect(skipLink).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
  // The skip moved the sequential focus starting point: the next Tab lands on the first control in <main>,
  // not on the header links.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('main').getByRole('link', { name: 'Browse all tools' })).toBeFocused();
});

for (const path of [...PUBLIC_PATHS, NOT_FOUND_PATH]) {
  test.describe(`accessibility basics on ${path}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    });

    test('document language is set', async ({ page }) => {
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    });

    test('every image has alt text and every non-decorative SVG has a name', async ({ page }) => {
      // document.querySelectorAll stays in the light DOM, so the dev tools portal is not included.
      const offenders = await page.evaluate(() => {
        const imagesWithoutAlt = [...document.querySelectorAll('img:not([alt])')];
        const unnamedSvgs = [...document.querySelectorAll('svg:not([aria-hidden="true"])')].filter(
          (svg) => !svg.getAttribute('aria-label') && !svg.getAttribute('aria-labelledby') && !svg.querySelector('title'),
        );
        return [...imagesWithoutAlt, ...unnamedSvgs].map((element) => element.outerHTML.slice(0, 200));
      });

      expect(offenders).toEqual([]);
    });

    test('every visible link and button has an accessible name', async ({ page }) => {
      // Hidden controls (e.g. the header's per-tool links below `lg`) are not in the accessibility tree.
      const controls = await page.locator(INTERACTIVE_SELECTOR).filter({ visible: true }).all();
      expect(controls.length).toBeGreaterThan(0);

      for (const control of controls) {
        const markup = await control.evaluate((element) => element.outerHTML.slice(0, 200));
        await expect(control, `no accessible name: ${markup}`).toHaveAccessibleName(/\S/);
      }
    });

    test('has no WCAG 2.1 A/AA violations (axe-core)', async ({ page }) => {
      // Scan the settled page: the footer badge has its final text and colours once the health call answered.
      await expect(apiStatusBadge(page)).toHaveText(`API connected v${HEALTH_OK.version}`);

      const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).exclude(NEXT_DEV_TOOLS_SELECTOR).analyze();

      // Rule id, impact and the failing elements are enough to find the problem; the full result is very long.
      const summary = violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map((node) => node.target.join(' ')) }));
      expect(summary).toEqual([]);
    });
  });
}
