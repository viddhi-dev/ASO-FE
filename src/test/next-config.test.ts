import { describe, expect, it } from 'vitest';
import nextConfig from '../../next.config';

type Rule = { source: string; destination: string };
type RewriteGroups = { beforeFiles: Rule[]; afterFiles: Rule[]; fallback: Rule[] };

describe('next.config', () => {
  it('sends security headers on every path', async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const all = rules.find((rule) => rule.source === '/:path*');
    const headers = Object.fromEntries((all?.headers ?? []).map(({ key, value }) => [key, value]));

    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    // HSTS is production-only, so local http development is never pinned to HTTPS.
    expect(headers['Strict-Transport-Security']).toBeUndefined();
  });

  it('keeps the readiness probe off the public /api proxy', async () => {
    const rewrites = (await nextConfig.rewrites?.()) as RewriteGroups;

    const readiness = rewrites.beforeFiles.find((rule) => rule.source === '/api/v1/health/ready');
    expect(readiness?.destination.startsWith('/')).toBe(true);
    expect(rewrites.afterFiles).toContainEqual(
      expect.objectContaining({ source: '/api/:path*', destination: expect.stringMatching(/\/api\/:path\*$/) }),
    );
  });
});
