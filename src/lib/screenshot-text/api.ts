// Screenshot text extractor API calls and their TanStack Query hooks: app search and resolve (/api/v1/apps/*),
// job creation and job polling (/api/v1/screenshots/jobs). Uploads use XMLHttpRequest (see upload.ts).
import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { ApiError, apiGet, apiPost } from '@/lib/api';
import type { AppDetails, AppResolveRequest, AppSearchResponse, AppSummary, StoreName } from '@/types/apps';
import type { CompetitorJobRequest, ScreenshotJobCreatedResponse, ScreenshotReport, ScreenshotJobRequest, ScreenshotJobResponse } from '@/types/screenshotText';
import {
  DEFAULT_STORE_LANG,
  JOB_POLL_INTERVAL_MS,
  JOB_POLL_TIMEOUT_MS,
  MAX_SEARCH_CHARS,
  MIN_SEARCH_CHARS,
  SEARCH_DEBOUNCE_MS,
  SEARCH_LIMIT,
} from './constants';

export const APPS_SEARCH_PATH = '/v1/apps/search';
export const APPS_RESOLVE_PATH = '/v1/apps/resolve';
export const JOBS_PATH = '/v1/screenshots/jobs';
export const COMPETITOR_JOBS_PATH = '/v1/screenshots/competitor-jobs';

/** Store answers change slowly (the API caches them for hours), so the browser keeps them for a while too. */
const STORE_STALE_MS = 10 * 60_000;

/** No automatic retry for answers the API gave on purpose (429, 404, 502 ...); one retry for a network error. */
const retryNetworkOnce = (failureCount: number, error: unknown) => !(error instanceof ApiError) && failureCount < 1;

export const searchApps = (query: string, store: StoreName, country: string, limit = SEARCH_LIMIT) => {
  const params = new URLSearchParams({ q: query, store, country, lang: DEFAULT_STORE_LANG, limit: String(limit) });
  return apiGet<AppSearchResponse>(`${APPS_SEARCH_PATH}?${params.toString()}`);
};

export const resolveApp = (request: AppResolveRequest) => apiPost<AppDetails>(APPS_RESOLVE_PATH, request);

export const createScreenshotJob = (request: ScreenshotJobRequest) => apiPost<ScreenshotJobCreatedResponse>(JOBS_PATH, request);

export const getScreenshotJob = <R = ScreenshotReport>(jobId: string) => apiGet<ScreenshotJobResponse<R>>(`${JOBS_PATH}/${encodeURIComponent(jobId)}`);

export const createCompetitorJob = (request: CompetitorJobRequest) => apiPost<ScreenshotJobCreatedResponse>(COMPETITOR_JOBS_PATH, request);

/** Competitor screenshot job (plan section 22.6); polled with useScreenshotJob like any job. */
export function useCreateCompetitorJob() {
  return useMutation<ScreenshotJobCreatedResponse, Error, CompetitorJobRequest>({ mutationFn: createCompetitorJob });
}

/** The search term as the API takes it, or '' when it is too short to search. */
export const searchTerm = (query: string) => {
  const term = query.trim().slice(0, MAX_SEARCH_CHARS);
  return term.length >= MIN_SEARCH_CHARS ? term : '';
};

/**
 * App name search for the picker: debounced 300 ms, at least 2 characters, one cached query per store, country
 * and term. Pass '' as `query` to switch it off (for example while the box holds a link).
 */
export function useAppSearch(query: string, store: StoreName, country: string) {
  const term = searchTerm(query);
  const debounced = useDebouncedValue(term, SEARCH_DEBOUNCE_MS);
  const result = useQuery<AppSummary[], Error>({
    queryKey: ['apps', 'search', store, country, debounced],
    queryFn: async () => (await searchApps(debounced, store, country)).results,
    enabled: debounced !== '' && debounced === term,
    staleTime: STORE_STALE_MS,
    retry: retryNetworkOnce,
  });
  const active = term !== '' && debounced === term;
  return {
    results: active ? (result.data ?? null) : null,
    /** Waiting for the debounce or the answer. */
    loading: term !== '' && (debounced !== term || result.isFetching),
    error: active ? result.error : null,
    refetch: result.refetch,
  };
}

/** Resolves a picked app, a pasted link or an ID to the listing with its screenshot URLs. `null` = idle. */
export function useResolveApp(request: AppResolveRequest | null) {
  return useQuery<AppDetails, Error>({
    queryKey: ['apps', 'resolve', request?.store ?? null, request?.input ?? '', request?.country ?? '', request?.lang ?? ''],
    queryFn: () => resolveApp(request as AppResolveRequest),
    enabled: request !== null,
    staleTime: STORE_STALE_MS,
    retry: retryNetworkOnce,
  });
}

export function useCreateScreenshotJob() {
  return useMutation<ScreenshotJobCreatedResponse, Error, ScreenshotJobRequest>({ mutationFn: createScreenshotJob });
}

const isFinished = (job: { status: ScreenshotJobResponse['status'] } | undefined) => job?.status === 'done' || job?.status === 'failed';

/** An error that will not go away by asking again: any 4xx except 429 (JOB_NOT_FOUND, validation). */
const isFinalError = (error: unknown) => error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 429;

/**
 * Polls GET /screenshots/jobs/{jobId} every second while the job is queued or running, and stops when it is done
 * or failed, on a final error, or after `timeoutMs` (then `timedOut` is true). `null` = no job.
 */
export function useScreenshotJob<R = ScreenshotReport>(jobId: string | null, { intervalMs = JOB_POLL_INTERVAL_MS, timeoutMs = JOB_POLL_TIMEOUT_MS } = {}) {
  const [timedOutJob, setTimedOutJob] = useState<string | null>(null);
  useEffect(() => {
    if (jobId === null) return;
    const timer = setTimeout(() => setTimedOutJob(jobId), timeoutMs);
    return () => clearTimeout(timer);
  }, [jobId, timeoutMs]);
  const expired = jobId !== null && timedOutJob === jobId;

  const query = useQuery<ScreenshotJobResponse<R>, Error>({
    queryKey: ['screenshots', 'job', jobId],
    queryFn: () => getScreenshotJob<R>(jobId as string),
    enabled: jobId !== null && !expired,
    retry: false,
    staleTime: 0,
    // A poll answer is only useful for this run; do not keep old jobs in memory.
    gcTime: 0,
    refetchIntervalInBackground: true,
    refetchInterval: (q) => (isFinished(q.state.data) || isFinalError(q.state.error) ? false : intervalMs),
  });

  const job = query.data ?? null;
  const finished = isFinished(query.data);
  const finalError = isFinalError(query.error) ? query.error : null;
  return {
    job,
    /** A 4xx that ends polling (JOB_NOT_FOUND ...). Network and 5xx errors keep polling until the timeout. */
    error: finished ? null : finalError,
    timedOut: expired && !finished && finalError === null,
    polling: jobId !== null && !finished && !expired && finalError === null,
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** First `{type, msg}` of a VALIDATION_ERROR's `details` list. */
export function firstValidationDetail(error: ApiError): { type: string | null; msg: string | null } | null {
  const list = error.details.details;
  if (!Array.isArray(list) || !list.length) return null;
  const item: unknown = list[0];
  if (typeof item !== 'object' || item === null) return null;
  const { type, msg } = item as { type?: unknown; msg?: unknown };
  return { type: typeof type === 'string' ? type : null, msg: typeof msg === 'string' && msg.trim() ? msg : null };
}

/** The 422 `details[].type` of a validation error, or null. */
export const validationType = (error: unknown) =>
  error instanceof ApiError && error.code === 'VALIDATION_ERROR' ? (firstValidationDetail(error)?.type ?? null) : null;

export const rateLimitMessage = (error: ApiError) =>
  error.retryAfterSeconds === null
    ? 'Too many requests. Try again in a minute.'
    : `Too many requests. Try again in ${plural(Math.max(1, error.retryAfterSeconds), 'second')}.`;

export const STORE_UNAVAILABLE_MESSAGE = 'The store did not answer. Try again in a moment, or upload the screenshots instead.';

/** Validation types with our own wording; the rest show the server's message. */
const VALIDATION_TYPE_MESSAGES: Readonly<Record<string, string>> = {
  unsupported_link: 'Paste an App Store link (apps.apple.com) or a Google Play link (play.google.com).',
  upload_not_found: 'An uploaded screenshot has expired. Remove it and upload it again.',
  language_not_supported_yet: 'Screenshot text in this language is not supported yet.',
  device_store_mismatch: 'Pick iPhone or iPad for the App Store, Android phone for Google Play.',
  image_unreadable: 'The image could not be read. Export it again as PNG or JPEG.',
  image_animated: 'Animated images are not supported. Upload a still screenshot.',
};

/**
 * User-facing text for a failed screenshot-tool call. Branches on the error code (and the 422 type), never on the
 * server's wording.
 */
export function screenshotErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Could not reach the server. Check your connection and try again.';
  if (error.code === 'RATE_LIMITED' || error.status === 429) return rateLimitMessage(error);
  switch (error.code) {
    case 'STORE_UNAVAILABLE':
      return STORE_UNAVAILABLE_MESSAGE;
    case 'QUEUE_BUSY':
      return error.retryAfterSeconds === null
        ? 'Many screenshots are being read right now. Try again in a minute.'
        : `Many screenshots are being read right now. Try again in ${plural(Math.max(1, error.retryAfterSeconds), 'second')}.`;
    case 'APP_NOT_FOUND':
      return 'No app found for this link or ID in the selected country. Check it, or pick another country.';
    case 'NO_SCREENSHOTS':
      return 'This app has no screenshots for the selected device. Pick another device or upload screenshots.';
    case 'JOB_NOT_FOUND':
      return 'This job has expired. Extract the text again.';
    case 'PAYLOAD_TOO_LARGE':
      return 'The image is larger than 10 MB.';
    case 'UNSUPPORTED_MEDIA_TYPE':
      return 'Not a PNG, JPEG or WebP image.';
    case 'VALIDATION_ERROR': {
      const detail = firstValidationDetail(error);
      return (detail?.type && VALIDATION_TYPE_MESSAGES[detail.type]) || detail?.msg || error.message;
    }
    default:
      return error.status >= 500 ? 'The server had a problem. Please try again.' : error.message;
  }
}
