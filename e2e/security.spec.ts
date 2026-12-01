import { expect, test } from './fixtures';

// Runtime checks of next.config.ts against a real server (src/test/next-config.test.ts only checks the config
// object). They need no backend, so they run in CI too.
const HTTP_NOT_FOUND = 404;

// Plain HTTP requests, no browser: running them in one project is enough.
test.skip(({ isMobile }) => isMobile, 'HTTP-only checks run once, in the desktop project');

test('the internal readiness probe is not reachable through the site', async ({ request }) => {
  const response = await request.get('/api/v1/health/ready', { failOnStatusCode: false });

  expect(response.status()).toBe(HTTP_NOT_FOUND);
  // The Next.js not-found page answers, not the backend (whose 404s are JSON error envelopes).
  expect(response.headers()['content-type']).toContain('text/html');
});

test('pages are sent with the security headers', async ({ request }) => {
  const response = await request.get('/');
  const headers = response.headers();

  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
  expect(headers['x-powered-by']).toBeUndefined();
});
