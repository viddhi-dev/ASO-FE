// Keyword density API calls (POST /api/v1/keyword-density/analyze) and the TanStack Query hook.
import { useMutation } from '@tanstack/react-query';
import { ApiError, apiPost } from '@/lib/api';
import type { AppAuditRequest, AppAuditResponse, CompareRequest, CompareResponse } from '@/types/appAudit';
import type { KeywordDensityAnalyzeRequest, KeywordDensityAnalyzeResponse } from '@/types/keywordDensity';

export const ANALYZE_PATH = '/v1/keyword-density/analyze';
export const APP_AUDIT_PATH = '/v1/keyword-density/app';
export const COMPARE_PATH = '/v1/keyword-density/compare';

export const auditApp = (request: AppAuditRequest) => apiPost<AppAuditResponse>(APP_AUDIT_PATH, request);
export const compareCompetitors = (request: CompareRequest) => apiPost<CompareResponse>(COMPARE_PATH, request);

/** App audit (store fetch + analysis, about 1-3 s). A mutation: one call per click, rate limited per hour. */
export function useAuditApp() {
  return useMutation<AppAuditResponse, Error, AppAuditRequest>({ mutationFn: auditApp });
}

/** Competitor compare for one keyword (up to 5 store listings). One call per click. */
export function useCompareCompetitors() {
  return useMutation<CompareResponse, Error, CompareRequest>({ mutationFn: compareCompetitors });
}

export const analyzeKeywords = (request: KeywordDensityAnalyzeRequest) => apiPost<KeywordDensityAnalyzeResponse>(ANALYZE_PATH, request);

/** Sync analysis (< 300 ms on the server), so a mutation: no caching, one call per click. */
export function useAnalyzeKeywords() {
  return useMutation<KeywordDensityAnalyzeResponse, Error, KeywordDensityAnalyzeRequest>({ mutationFn: analyzeKeywords });
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** First `msg` of a VALIDATION_ERROR's `details` list (the envelope message itself is generic). */
function firstValidationDetail(error: ApiError): string | null {
  const list = error.details.details;
  if (!Array.isArray(list)) return null;
  for (const item of list) {
    const msg: unknown = typeof item === 'object' && item !== null ? (item as { msg?: unknown }).msg : null;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return null;
}

/** User-facing text for a failed analysis. Branches on the error code, never on the server's wording. */
export function analyzeErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Could not reach the server. Check your connection and try again.';
  if (error.code === 'RATE_LIMITED' || error.status === 429) {
    return error.retryAfterSeconds === null
      ? 'Too many requests, try again in a minute.'
      : `Too many requests, try again in ${plural(Math.max(1, error.retryAfterSeconds), 'second')}.`;
  }
  if (error.code === 'VALIDATION_ERROR') return firstValidationDetail(error) ?? error.message;
  if (error.status >= 500) return 'The server could not analyze your text. Please try again.';
  return error.message;
}

/** User-facing text for a failed app audit or competitor compare. */
export function storeRequestErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'APP_NOT_FOUND') return 'No app with this link or ID in the selected country. Check the link, or pick another country.';
    if (error.code === 'STORE_UNAVAILABLE') return 'The store did not answer. Try again in a moment, or paste the listing text in Fields mode.';
    if (error.code === 'RATE_LIMITED' || error.status === 429) {
      const minutes = error.retryAfterSeconds === null ? null : Math.max(1, Math.ceil(error.retryAfterSeconds / 60));
      return minutes === null ? 'Too many app checks, try again later.' : `Too many app checks, try again in ${plural(minutes, 'minute')}.`;
    }
    if (error.status >= 500) return 'The server could not check this app. Please try again.';
  }
  return analyzeErrorMessage(error);
}
