import { describe, expect, it } from 'vitest';
import { mockFetch } from '@/test/render';
import { ApiError, apiPost, parseRetryAfter } from './api';

describe('parseRetryAfter', () => {
  it('reads delta-seconds and HTTP dates', () => {
    const now = Date.parse('2026-11-18T10:00:00Z');
    expect(parseRetryAfter('30', now)).toBe(30);
    expect(parseRetryAfter(' 0 ', now)).toBe(0);
    expect(parseRetryAfter('Wed, 18 Nov 2026 10:00:42 GMT', now)).toBe(42);
    expect(parseRetryAfter('Wed, 18 Nov 2026 09:00:00 GMT', now)).toBe(0);
  });

  it('returns null for a missing or unreadable header', () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter('')).toBeNull();
    expect(parseRetryAfter('soon')).toBeNull();
  });
});

describe('apiPost', () => {
  it('throws an ApiError with the envelope code and the Retry-After seconds', async () => {
    mockFetch(429, { error: { code: 'RATE_LIMITED', message: 'Too many requests' } }, { 'Retry-After': '17' });

    const error = await apiPost('/v1/keyword-density/analyze', {}).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 429, code: 'RATE_LIMITED', message: 'Too many requests', retryAfterSeconds: 17 });
  });

  it('keeps extra envelope fields as details and has no retry time without the header', async () => {
    mockFetch(422, { error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: [{ loc: ['body', 'text'] }] } });

    const error = await apiPost('/v1/keyword-density/analyze', {}).catch((e: unknown) => e);

    expect(error).toMatchObject({ code: 'VALIDATION_ERROR', retryAfterSeconds: null, details: { details: [{ loc: ['body', 'text'] }] } });
  });
});
