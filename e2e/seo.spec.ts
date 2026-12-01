import { expect, NOT_FOUND_PATH, PUBLIC_PAGES, PUBLIC_PATHS, SITE_NAME, test, TOOLS_PATH, urlWithPath } from './fixtures';

const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;

test('robots.txt is served, allows the site and disallows only /api/', async ({ request }) => {
  const response = await request.get('/robots.txt');

  expect(response.status()).toBe(HTTP_OK);
  expect(response.headers()['content-type']).toContain('text/plain');
  const body = await response.text();
  expect(body).toMatch(/^Allow: \/$/m);
  expect(body).toMatch(/^Disallow: \/api\/$/m);
  // A bare "Disallow: /" (a common staging leftover) would de-index the whole site.
  expect(body).not.toMatch(/^Disallow: \/\s*$/m);
  expect(body).toMatch(/^Sitemap: https?:\/\/\S+\/sitemap\.xml$/m);
});

test('sitemap.xml lists exactly the public URLs', async ({ request }) => {
  const response = await request.get('/sitemap.xml');

  expect(response.status()).toBe(HTTP_OK);
  expect(response.headers()['content-type']).toContain('xml');
  const body = await response.text();
  const paths = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
  expect(paths.toSorted()).toEqual([...PUBLIC_PATHS].toSorted());
});

for (const { path, title } of PUBLIC_PAGES) {
  test.describe(`SEO metadata on ${path}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(path);
    });

    test('has the exact title, one meta description and one canonical link to itself', async ({ page }) => {
      await expect(page).toHaveTitle(title);

      const description = page.locator('meta[name="description"]');
      await expect(description).toHaveCount(1);
      await expect(description).toHaveAttribute('content', /\S/);

      const canonical = page.locator('link[rel="canonical"]');
      await expect(canonical).toHaveCount(1);
      // Compare pathnames: the home canonical is rendered without a trailing slash ("http://host:port").
      const canonicalHref = await canonical.getAttribute('href');
      expect(new URL(canonicalHref ?? '').pathname).toBe(path);
    });

    test('has the Open Graph tags', async ({ page }) => {
      const og = (property: string) => page.locator(`meta[property="og:${property}"]`);

      await expect(og('title')).toHaveCount(1);
      // og:title is the page title without the " | ASO Toolkit" suffix the layout template adds.
      await expect(og('title')).toHaveAttribute('content', title.replace(` | ${SITE_NAME}`, ''));
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      await expect(og('description')).toHaveAttribute('content', description ?? '');
      await expect(og('type')).toHaveAttribute('content', 'website');
      await expect(og('site_name')).toHaveAttribute('content', SITE_NAME);

      const ogUrl = await og('url').getAttribute('content');
      const canonicalHref = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(new URL(ogUrl ?? '').pathname).toBe(new URL(canonicalHref ?? '').pathname);
    });

    test('can be indexed', async ({ page }) => {
      // The canonical link arrives with the rest of the metadata, so waiting for it means a robots tag would
      // be in the DOM by now too.
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
      await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    });
  });
}

test('unknown route returns 404 and shows the not-found page', async ({ page }) => {
  const response = await page.goto(NOT_FOUND_PATH);

  expect(response?.status()).toBe(HTTP_NOT_FOUND);
  await expect(page).toHaveTitle(`Page not found | ${SITE_NAME}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toHaveCount(1);
  await expect(page.getByText('The page you requested does not exist.')).toBeVisible();
  // Next.js adds its own noindex tag to 404 responses next to the page's `robots: { index: false }`, so there
  // can be more than one: at least one must say noindex and none may allow indexing.
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  await expect(page.locator('meta[name="robots"]:not([content*="noindex"])')).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('link', { name: 'Back to all tools' })).toHaveAttribute('href', TOOLS_PATH);

  // The way home from a 404 is the logo link in the header.
  await page.getByRole('banner').getByRole('link', { name: new RegExp(`^${SITE_NAME}`) }).click();
  await expect(page).toHaveURL(urlWithPath('/'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Free ASO tools for app teams');
});
