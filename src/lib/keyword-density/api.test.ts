import { describe, expect, it } from 'vitest';
import { mockFetch } from '@/test/render';
import { PASTE_RESPONSE } from '@/test/fixtures/keywordDensity';
import { ApiError } from '@/lib/api';
import { analyzeErrorMessage, analyzeKeywords } from './api';

describe('analyzeKeywords', () => {
  it('POSTs the request as JSON to /api/v1/keyword-density/analyze', async () => {
    const fetchMock = mockFetch(200, PASTE_RESPONSE);
    const request = { mode: 'paste', text: 'Some text', language: 'en' } as const;

    await expect(analyzeKeywords(request)).resolves.toEqual(PASTE_RESPONSE);
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/keyword-density/analyze', expect.objectContaining({ method: 'POST', body: JSON.stringify(request) }));
  });
});

describe('analyzeErrorMessage', () => {
  it('says when to retry after a 429', () => {
    expect(analyzeErrorMessage(new ApiError(429, 'RATE_LIMITED', 'Too many requests', {}, 30))).toBe('Too many requests, try again in 30 seconds.');
    expect(analyzeErrorMessage(new ApiError(429, 'RATE_LIMITED', 'Too many requests', {}, 1))).toBe('Too many requests, try again in 1 second.');
    expect(analyzeErrorMessage(new ApiError(429, 'RATE_LIMITED', 'Too many requests', {}, 0))).toBe('Too many requests, try again in 1 second.');
    expect(analyzeErrorMessage(new ApiError(429, 'RATE_LIMITED', 'Too many requests'))).toBe('Too many requests, try again in a minute.');
  });

  it('shows the server message for validation errors and a generic one for server errors', () => {
    expect(analyzeErrorMessage(new ApiError(422, 'VALIDATION_ERROR', 'Japanese is not supported yet'))).toBe('Japanese is not supported yet');
    // The real envelope: a generic message, the useful text in details[].msg.
    const details = { details: [{ loc: ['body', 'language'], msg: "Language 'ja' is not supported yet", type: 'language_not_supported_yet' }] };
    expect(analyzeErrorMessage(new ApiError(422, 'VALIDATION_ERROR', 'Request validation failed', details))).toBe("Language 'ja' is not supported yet");
    expect(analyzeErrorMessage(new ApiError(422, 'VALIDATION_ERROR', 'Request validation failed', { details: [{ loc: [] }] }))).toBe('Request validation failed');
    expect(analyzeErrorMessage(new ApiError(500, 'INTERNAL_ERROR', 'Internal server error'))).toBe('The server could not analyze your text. Please try again.');
    expect(analyzeErrorMessage(new ApiError(502, 'HTTP_ERROR', 'Request failed (502)'))).toBe('The server could not analyze your text. Please try again.');
  });

  it('reports a network failure', () => {
    expect(analyzeErrorMessage(new TypeError('Failed to fetch'))).toBe('Could not reach the server. Check your connection and try again.');
  });
});
