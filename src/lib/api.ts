// Browser-side API client. Calls go to the relative /api base; Next.js rewrites
// /api/* to the FastAPI service (API_INTERNAL_URL, see next.config.ts).
// Paths are relative to /api, e.g. apiGet('/v1/health') -> GET /api/v1/health.

/** Error envelope returned by the backend for every non-2xx response. */
export interface ApiErrorBody {
  error: { code: string; message: string } & Record<string, unknown>;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    /** Extra fields from the error body, e.g. `details` for VALIDATION_ERROR. */
    public details: Record<string, unknown> = {},
    /** Seconds from the `Retry-After` header (429 RATE_LIMITED), or null when the server sent none. */
    public retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Parses a `Retry-After` header: delta-seconds or an HTTP date. Returns whole seconds (>= 0) or null. */
export function parseRetryAfter(value: string | null, nowMs: number = Date.now()): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const dateMs = Date.parse(trimmed);
  if (Number.isNaN(dateMs)) return null;
  return Math.max(0, Math.ceil((dateMs - nowMs) / 1000));
}

async function apiRequest<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const { code, message, ...details } = (data as ApiErrorBody | null)?.error ?? ({} as Partial<ApiErrorBody['error']>);
    throw new ApiError(
      res.status,
      code ?? 'HTTP_ERROR',
      message ?? `Request failed (${res.status})`,
      details,
      parseRetryAfter(res.headers.get('Retry-After')),
    );
  }
  return data as T;
}

export const apiGet = <T>(path: string) => apiRequest<T>('GET', path);
export const apiPost = <T>(path: string, body?: unknown) => apiRequest<T>('POST', path, body ?? {});
