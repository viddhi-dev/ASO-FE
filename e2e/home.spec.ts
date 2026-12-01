import { expect, LG_BREAKPOINT_PX, SITE_NAME, test, TOOL_PAGES, TOOLS_PATH, urlWithPath } from './fixtures';

// Titles, meta tags and the per-page health checks (console errors, horizontal scroll) for every page live in
// seo.spec.ts and page-health.spec.ts.
test.describe('home page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('has the main heading', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: 'Free ASO tools for app teams' })).toBeVisible();
  });

  for (const tool of TOOL_PAGES) {
    test(`tool card opens ${tool.name}`, async ({ page }) => {
      const card = page
        .getByRole('main')
        .getByRole('link')
        .filter({ has: page.getByRole('heading', { level: 2, name: tool.name, exact: true }) });

      await expect(card).toBeVisible();
      await card.click();

      await expect(page).toHaveURL(urlWithPath(tool.path));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(tool.name);
    });
  }

  test('"Browse all tools" opens the tools hub', async ({ page }) => {
    await page.getByRole('main').getByRole('link', { name: 'Browse all tools' }).click();

    await expect(page).toHaveURL(urlWithPath(TOOLS_PATH));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('All tools');
  });

  for (const tool of TOOL_PAGES) {
    test(`header link to ${tool.name} works on wide screens and is hidden on narrow ones`, async ({ page }) => {
      // includeHidden: role locators skip hidden elements, so without it the narrow-screen branch would match
      // nothing and pass even if the link were gone.
      const link = page
        .getByRole('navigation', { name: 'Main' })
        .getByRole('link', { name: tool.name, exact: true, includeHidden: true });
      await expect(link).toBeAttached();

      if ((page.viewportSize()?.width ?? 0) < LG_BREAKPOINT_PX) {
        await expect(link).toBeHidden();
        return;
      }
      await link.click();

      await expect(page).toHaveURL(urlWithPath(tool.path));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(tool.name);
    });
  }

  test('header "All tools" link and logo link work', async ({ page }) => {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'All tools', exact: true }).click();
    await expect(page).toHaveURL(urlWithPath(TOOLS_PATH));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('All tools');

    await page.getByRole('banner').getByRole('link', { name: new RegExp(`^${SITE_NAME}`) }).click();
    await expect(page).toHaveURL(urlWithPath('/'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Free ASO tools for app teams');
  });

  test('footer nav links to every tool and to the tools hub', async ({ page }) => {
    const footerNav = page.getByRole('navigation', { name: 'Footer' });

    await expect(footerNav.getByRole('link')).toHaveCount(TOOL_PAGES.length + 1);
    for (const tool of TOOL_PAGES) {
      await expect(footerNav.getByRole('link', { name: tool.name, exact: true })).toHaveAttribute('href', tool.path);
    }
    await expect(footerNav.getByRole('link', { name: 'All tools', exact: true })).toHaveAttribute('href', TOOLS_PATH);
  });
});
