import { expect, test, TOOL_PAGES, TOOLS_PATH } from './fixtures';

// Titles, meta descriptions, canonical and Open Graph tags for every page are checked in seo.spec.ts.
test('tools hub lists both tools', async ({ page }) => {
  await page.goto(TOOLS_PATH);

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('All tools');

  const main = page.getByRole('main');
  for (const tool of TOOL_PAGES) {
    const card = main.getByRole('link').filter({ has: page.getByRole('heading', { level: 2, name: tool.name, exact: true }) });
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute('href', tool.path);
  }
});

for (const tool of TOOL_PAGES) {
  test.describe(`${tool.name} page`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(tool.path);
    });

    test('has one h1 with the tool name', async ({ page }) => {
      const headings = page.getByRole('heading', { level: 1 });
      await expect(headings).toHaveCount(1);
      await expect(headings).toHaveText(tool.name);
    });

    if (tool.comingSoon) {
      test('shows the "Coming soon" panel', async ({ page }) => {
        const panel = page.getByRole('main').getByRole('status').filter({ hasText: 'Coming soon' });

        await expect(panel).toBeVisible();
        await expect(panel.getByText('Coming soon', { exact: true })).toBeVisible();
      });
    } else {
      test('shows the interactive tool, not the "Coming soon" panel', async ({ page }) => {
        const main = page.getByRole('main');

        await expect(main.getByRole('tablist', { name: 'Input mode' })).toBeVisible();
        await expect(main.getByRole('button', { name: tool.primaryAction, exact: true })).toBeVisible();
        await expect(main.getByRole('status').filter({ hasText: 'Coming soon' })).toHaveCount(0);
      });
    }

    test('"More free tools" links to the other tools and the hub, not to this tool', async ({ page }) => {
      const moreTools = page.getByRole('main').locator('section').filter({ hasText: 'More free tools' });
      // MoreToolsSection renders one card per other tool, each with an h3.
      const cards = moreTools.getByRole('listitem').getByRole('link');
      const card = (name: string) => cards.filter({ has: page.getByRole('heading', { level: 3, name, exact: true }) });

      await expect(cards).toHaveCount(TOOL_PAGES.length - 1);
      for (const other of TOOL_PAGES.filter((t) => t.path !== tool.path)) {
        await expect(card(other.name)).toHaveAttribute('href', other.path);
      }
      await expect(card(tool.name)).toHaveCount(0);
      await expect(moreTools.getByRole('link', { name: 'All tools', exact: true })).toHaveAttribute('href', TOOLS_PATH);
    });
  });
}
