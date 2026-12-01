import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { jobStatus, JOB_DONE, JOB_FAILED, JOB_ID, SEARCH_RESPONSE } from '@/test/fixtures/screenshotText';
import { screenshotErrorMessage, searchTerm, useAppSearch, useScreenshotJob, validationType } from './api';
import { JOB_POLL_INTERVAL_MS, JOB_POLL_TIMEOUT_MS, SEARCH_DEBOUNCE_MS } from './constants';

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

/** Answers each fetch with the next response in `answers` (the last one repeats). */
function fetchSequence(answers: Response[]) {
  let i = 0;
  const mock = vi.fn<typeof fetch>(async () => answers[Math.min(i++, answers.length - 1)].clone());
  vi.stubGlobal('fetch', mock);
  return mock;
}

describe('useScreenshotJob', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('polls every second while queued or running and stops when done', async () => {
    const fetchMock = fetchSequence([json(200, jobStatus('queued')), json(200, jobStatus('running', 1)), json(200, JOB_DONE)]);
    const { result } = renderHook(() => useScreenshotJob(JOB_ID), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.job?.status).toBe('queued'));
    expect(fetchMock.mock.calls[0][0]).toBe(`/api/v1/screenshots/jobs/${JOB_ID}`);
    await act(() => vi.advanceTimersByTimeAsync(JOB_POLL_INTERVAL_MS));
    await waitFor(() => expect(result.current.job?.status).toBe('running'));
    await act(() => vi.advanceTimersByTimeAsync(JOB_POLL_INTERVAL_MS));
    await waitFor(() => expect(result.current.job?.status).toBe('done'));
    expect(result.current.polling).toBe(false);

    await act(() => vi.advanceTimersByTimeAsync(JOB_POLL_INTERVAL_MS * 5));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('stops on a failed job and exposes its error', async () => {
    const fetchMock = fetchSequence([json(200, jobStatus('running', 1)), json(200, JOB_FAILED)]);
    const { result } = renderHook(() => useScreenshotJob(JOB_ID), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.job?.status).toBe('running'));
    await act(() => vi.advanceTimersByTimeAsync(JOB_POLL_INTERVAL_MS));
    await waitFor(() => expect(result.current.job?.status).toBe('failed'));
    expect(result.current.job?.error?.code).toBe('OCR_FAILED');
    expect(result.current.polling).toBe(false);
    await act(() => vi.advanceTimersByTimeAsync(JOB_POLL_INTERVAL_MS * 3));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('times out after two minutes of queued / running and stops polling', async () => {
    const fetchMock = fetchSequence([json(200, jobStatus('running', 1))]);
    const { result } = renderHook(() => useScreenshotJob(JOB_ID), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.job?.status).toBe('running'));
    expect(result.current.timedOut).toBe(false);

    await act(() => vi.advanceTimersByTimeAsync(JOB_POLL_TIMEOUT_MS + JOB_POLL_INTERVAL_MS));
    await waitFor(() => expect(result.current.timedOut).toBe(true));
    expect(result.current.polling).toBe(false);
    const calls = fetchMock.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(JOB_POLL_INTERVAL_MS * 5));
    expect(fetchMock).toHaveBeenCalledTimes(calls);
  });

  it('stops on JOB_NOT_FOUND', async () => {
    const fetchMock = fetchSequence([json(404, { error: { code: 'JOB_NOT_FOUND', message: 'Job not found or expired' } })]);
    const { result } = renderHook(() => useScreenshotJob(JOB_ID), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.error).toBeInstanceOf(ApiError));
    expect(result.current.polling).toBe(false);
    await act(() => vi.advanceTimersByTimeAsync(JOB_POLL_INTERVAL_MS * 3));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does nothing without a job', () => {
    const fetchMock = fetchSequence([json(200, JOB_DONE)]);
    const { result } = renderHook(() => useScreenshotJob(null), { wrapper: wrapper() });
    expect(result.current).toEqual({ job: null, error: null, timedOut: false, polling: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('useAppSearch', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('waits 300 ms after the last keystroke and needs at least 2 characters', async () => {
    const fetchMock = fetchSequence([json(200, SEARCH_RESPONSE)]);
    const { result, rerender } = renderHook(({ q }) => useAppSearch(q, 'appStore', 'us'), { wrapper: wrapper(), initialProps: { q: 'h' } });
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS * 2));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.results).toBeNull();

    rerender({ q: 'ha' });
    rerender({ q: 'hab' });
    expect(result.current.loading).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS - 50));
    expect(fetchMock).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(100));
    await waitFor(() => expect(result.current.results).toEqual(SEARCH_RESPONSE.results));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/apps/search?q=hab&store=appStore&country=us&lang=en&limit=8');
  });

  it('reports a store failure', async () => {
    fetchSequence([json(502, { error: { code: 'STORE_UNAVAILABLE', message: 'down' } })]);
    const { result } = renderHook(() => useAppSearch('habit', 'play', 'gb'), { wrapper: wrapper() });
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS));
    await waitFor(() => expect(result.current.error).toMatchObject({ code: 'STORE_UNAVAILABLE' }));
  });
});

describe('searchTerm', () => {
  it('trims, caps at 100 characters and needs 2', () => {
    expect(searchTerm(' a ')).toBe('');
    expect(searchTerm(' ab ')).toBe('ab');
    expect(searchTerm('x'.repeat(150))).toHaveLength(100);
  });
});

describe('screenshotErrorMessage', () => {
  const error = (status: number, code: string, details: Record<string, unknown> = {}, retryAfter: number | null = null) =>
    new ApiError(status, code, 'Server text', details, retryAfter);

  it('branches on the error code', () => {
    expect(screenshotErrorMessage(error(429, 'RATE_LIMITED', {}, 30))).toBe('Too many requests. Try again in 30 seconds.');
    expect(screenshotErrorMessage(error(429, 'RATE_LIMITED'))).toBe('Too many requests. Try again in a minute.');
    expect(screenshotErrorMessage(error(502, 'STORE_UNAVAILABLE'))).toMatch(/upload the screenshots instead/);
    expect(screenshotErrorMessage(error(404, 'APP_NOT_FOUND'))).toMatch(/^No app found/);
    expect(screenshotErrorMessage(error(422, 'NO_SCREENSHOTS'))).toMatch(/no screenshots/);
    expect(screenshotErrorMessage(error(413, 'PAYLOAD_TOO_LARGE'))).toBe('The image is larger than 10 MB.');
    expect(screenshotErrorMessage(error(415, 'UNSUPPORTED_MEDIA_TYPE'))).toBe('Not a PNG, JPEG or WebP image.');
    expect(screenshotErrorMessage(error(500, 'INTERNAL_ERROR'))).toBe('The server had a problem. Please try again.');
    expect(screenshotErrorMessage(new TypeError('Failed to fetch'))).toMatch(/Could not reach the server/);
  });

  it('uses our wording for known 422 types and the server message for the rest', () => {
    const unsupported = error(422, 'VALIDATION_ERROR', { details: [{ loc: ['body', 'input'], msg: 'x', type: 'unsupported_link' }] });
    expect(screenshotErrorMessage(unsupported)).toMatch(/^Paste an App Store link/);
    expect(validationType(unsupported)).toBe('unsupported_link');
    const small = error(422, 'VALIDATION_ERROR', { details: [{ loc: ['body', 'file'], msg: 'Each side needs 200 px', type: 'image_too_small' }] });
    expect(screenshotErrorMessage(small)).toBe('Each side needs 200 px');
  });
});
