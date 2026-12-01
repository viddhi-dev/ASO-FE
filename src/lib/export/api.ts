// Leads (export emails) and share links (plan section 22.7).
import { useMutation } from '@tanstack/react-query';
import { ApiError, apiGet, apiPost } from '@/lib/api';
import type { KeywordDensityAnalyzeRequest } from '@/types/keywordDensity';
import type { StoreName } from '@/types/apps';

export const LEADS_PATH = '/v1/leads';
export const REPORTS_PATH = '/v1/reports';

export type LeadPurpose = 'export_csv' | 'export_pdf' | 'share' | 'expert_audit';
export type ReportTool = 'keyword-density' | 'screenshot-text';

export interface LeadRequest {
  email: string;
  consentMarketing: boolean;
  purpose: LeadPurpose;
  tool: ReportTool;
  appUrl?: string;
}

export type ShareRequest =
  | { tool: 'keyword-density'; analyze: KeywordDensityAnalyzeRequest; audit?: { store: StoreName; appId: string; country: string } }
  | { tool: 'screenshot-text'; jobId: string };

export interface ShareResponse {
  shareId: string;
  /** Site path of the shared page. */
  url: string;
  expiresAt: string;
}

export interface SharedReportResponse {
  shareId: string;
  tool: ReportTool;
  createdAt: string;
  expiresAt: string;
  app: import('@/types/apps').AppSummary | null;
  input: Record<string, unknown>;
  result: Record<string, unknown>;
}

export const createLead = (request: LeadRequest) => apiPost<{ leadId: string }>(LEADS_PATH, request);
export const createShare = (request: ShareRequest) => apiPost<ShareResponse>(REPORTS_PATH, request);
export const getSharedReport = (shareId: string) => apiGet<SharedReportResponse>(`${REPORTS_PATH}/${encodeURIComponent(shareId)}`);

export function useCreateLead() {
  return useMutation<{ leadId: string }, Error, LeadRequest>({ mutationFn: createLead });
}

export function useCreateShare() {
  return useMutation<ShareResponse, Error, ShareRequest>({ mutationFn: createShare });
}

const EMAIL_KEY = 'aso-toolkit:export-email';

/** The email given earlier in this browser session (sessionStorage), so the next export does not ask again. */
export function rememberedEmail(): string | null {
  try {
    return window.sessionStorage.getItem(EMAIL_KEY);
  } catch {
    return null;
  }
}

export function rememberEmail(email: string): void {
  try {
    window.sessionStorage.setItem(EMAIL_KEY, email);
  } catch {
    // Storage blocked (private mode): the next export asks again.
  }
}

/** Mirrors the server's practical email check (backend/app/schemas/leads.py). */
export const isValidEmail = (value: string) => /^[^@\s<>]{1,64}@[^@\s<>]+\.[^@\s<>.]{2,}$/.test(value.trim()) && value.trim().length <= 254;

export function exportErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Could not reach the server. Check your connection and try again.';
  if (error.code === 'RATE_LIMITED' || error.status === 429) return 'Too many requests. Try again later.';
  if (error.code === 'VALIDATION_ERROR') return 'Enter a valid email address.';
  if (error.code === 'JOB_NOT_FOUND') return 'This result has expired. Run it again to share it.';
  return 'Something went wrong. Please try again.';
}
