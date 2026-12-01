import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import { ToastProvider } from '@/components/ToastProvider';
import type { AiStatusResponse } from '@/types/ai';

export const AI_OFF: AiStatusResponse = { rewrite: false, visionFallback: false };
export const AI_ON: AiStatusResponse = { rewrite: true, visionFallback: true };

/**
 * Renders with a fresh QueryClient (no retries, so failures surface immediately). The AI status query is
 * pre-filled (off unless `ai` says otherwise), so components never call GET /ai/status in unit tests.
 */
export function renderWithQuery(ui: ReactElement, { ai = AI_OFF }: { ai?: AiStatusResponse } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['ai-status'], ai);
  // Same providers as app/providers.tsx: copy buttons confirm with a toast.
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

/** Stubs global fetch with one fixed JSON response (plus optional extra headers, e.g. Retry-After). */
export function mockFetch(status: number, body: unknown, headers: Record<string, string> = {}) {
  const fetchMock = vi.fn<typeof fetch>(
    async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
