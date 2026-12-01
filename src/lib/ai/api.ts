// AI endpoints: which features are on (GET /api/v1/ai/status) and the field rewrite (POST /api/v1/ai/rewrite).
import { useMutation, useQuery } from '@tanstack/react-query';
import { ApiError, apiGet, apiPost } from '@/lib/api';
import type { StoreName } from '@/types/apps';
import type { AiStatusResponse, RewriteField, RewriteRequest, RewriteResponse } from '@/types/ai';

export const AI_STATUS_PATH = '/v1/ai/status';
export const AI_REWRITE_PATH = '/v1/ai/rewrite';

/** Fields the AI may rewrite per store, in menu order (plan section 22.2). */
export const REWRITE_FIELDS: Readonly<Record<StoreName, readonly RewriteField[]>> = {
  play: ['shortDescription', 'fullDescription'],
  appStore: ['subtitle', 'fullDescription'],
};

const AI_OFF: AiStatusResponse = { rewrite: false, visionFallback: false };
const STATUS_STALE_MS = 5 * 60_000;

/** AI feature switches. Off while loading or when the call fails, so AI controls never flash in and out. */
export function useAiStatus(): AiStatusResponse {
  const query = useQuery<AiStatusResponse, Error>({
    queryKey: ['ai-status'],
    queryFn: () => apiGet<AiStatusResponse>(AI_STATUS_PATH),
    staleTime: STATUS_STALE_MS,
    retry: false,
  });
  return query.data ?? AI_OFF;
}

export const rewriteField = (request: RewriteRequest) => apiPost<RewriteResponse>(AI_REWRITE_PATH, request);

/** One AI rewrite per click (rate limited per hour). */
export function useRewriteField() {
  return useMutation<RewriteResponse, Error, RewriteRequest>({ mutationFn: rewriteField });
}

/** User-facing text for a failed AI call. Branches on the error code, never on the server's wording. */
export function aiErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Could not reach the server. Check your connection and try again.';
  if (error.code === 'RATE_LIMITED' || error.status === 429) {
    const minutes = error.retryAfterSeconds === null ? null : Math.max(1, Math.ceil(error.retryAfterSeconds / 60));
    return minutes === null ? 'Too many AI rewrites, try again later.' : `Too many AI rewrites, try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`;
  }
  if (error.code === 'AI_QUOTA_REACHED') return 'The free AI budget for today is used up. Please try again tomorrow.';
  if (error.code === 'AI_DISABLED') return 'AI rewrites are not available on this site right now.';
  if (error.code === 'AI_UNAVAILABLE' || error.status >= 500) return 'The AI could not write a version right now. Please try again in a minute.';
  return error.message;
}
