import { LoaderCircle } from 'lucide-react';
import type { JobStatus } from '@/types/screenshotText';
import { COPY } from '@/lib/screenshot-text/content';

/**
 * Progress of an OCR job: "Reading screenshot 3 of 10" with a progress bar. While queued, the bar shows 0 and
 * says it waits for a worker.
 */
export function JobProgress({ status, done, total }: { status: JobStatus | null; done: number; total: number }) {
  const safeTotal = Math.max(1, total);
  const current = Math.min(done + 1, safeTotal);
  const text = status === 'running' ? `Reading screenshot ${current} of ${safeTotal}` : status === 'queued' ? 'Waiting for a free OCR worker…' : 'Starting…';
  const percent = Math.round((Math.min(done, safeTotal) / safeTotal) * 100);
  return (
    <div className="space-y-2 p-4 sm:p-6" data-testid="job-progress">
      <p className="flex items-center gap-2 text-sm font-medium text-fg">
        <LoaderCircle className="size-4 animate-spin text-fg-3" aria-hidden />
        {text}
      </p>
      <div
        role="progressbar"
        aria-label="Reading screenshots"
        aria-valuemin={0}
        aria-valuemax={safeTotal}
        aria-valuenow={Math.min(done, safeTotal)}
        aria-valuetext={`${Math.min(done, safeTotal)} of ${safeTotal} screenshots read`}
        className="h-2 overflow-hidden rounded-full bg-surface-subtle"
      >
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-xs text-caption">{COPY.jobTimeHint}</p>
    </div>
  );
}
