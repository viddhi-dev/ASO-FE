import type { NextConfig } from 'next';

// Server-side only: where the Next.js server forwards /api/* (the FastAPI service).
// Rewrites are resolved when `next dev` starts or when `next build` runs (baked into the build).
const apiInternalUrl = (process.env.API_INTERNAL_URL ?? 'http://localhost:8100').replace(/\/+$/, '');

// Next.js buffers every request body (proxied /api/* ones too) up to this size and forwards only that much:
// above it the API gets a cut-off upload and the client a plain 500. Same value as the API's body cap on
// POST /api/v1/screenshots/uploads (MAX_UPLOAD_REQUEST_BODY_BYTES in backend/app/core/body_limit.py), so every
// body reaches the API whole and the API answers 413 PAYLOAD_TOO_LARGE itself.
const PROXY_MAX_BODY_BYTES = 11 * 1024 * 1024;

// Opt-in file polling for `next dev` inside Docker on Windows bind mounts (no inotify events there).
const pollIntervalMs = Number(process.env.NEXT_WATCH_POLL_MS) || undefined;

// Sent on every response, including proxied /api/* ones. HSTS only in production builds, so local
// http://localhost development is never pinned to HTTPS.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ...(process.env.NODE_ENV === 'production'
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]
    : []),
];

const nextConfig: NextConfig = {
  output: 'standalone',
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  experimental: { proxyClientMaxBodySize: PROXY_MAX_BODY_BYTES },
  ...(pollIntervalMs ? { watchOptions: { pollIntervalMs } } : {}),
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  async rewrites() {
    return {
      // Readiness fans out to Postgres, Redis and S3 and names internal services: internal network only
      // (compose / orchestrator probes call the API directly). Sent to a route that does not exist -> 404.
      beforeFiles: [{ source: '/api/v1/health/ready', destination: '/_internal-only' }],
      afterFiles: [{ source: '/api/:path*', destination: `${apiInternalUrl}/api/:path*` }],
      fallback: [],
    };
  },
};

export default nextConfig;
