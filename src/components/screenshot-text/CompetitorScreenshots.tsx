'use client';

import { useMemo, useState } from 'react';
import { ExternalLink, RotateCcw, Users } from 'lucide-react';
import type { CompetitorScreenshotReport, ScreenshotReport } from '@/types/screenshotText';
import { screenshotErrorMessage, useCreateCompetitorJob, useScreenshotJob } from '@/lib/screenshot-text/api';
import { DEVICE_LABELS, STORE_LABELS } from '@/lib/screenshot-text/constants';
import { Alert, AppAvatar, Badge, Button, inputClass } from '../ui';

/** Phrases at least this many competitors put on their first screenshots. */
const SHARED_MIN_APPS = 2;
const SHARED_MAX = 15;

/** 1- and 2-word caption phrases used by 2+ apps, most apps first. */
export function sharedCaptionPhrases(report: CompetitorScreenshotReport): { phrase: string; apps: number }[] {
  const phrases = [...report.keywords['2'], ...report.keywords['1']].map((stat) => ({
    phrase: stat.phrase,
    apps: Object.values(stat.fields).filter((count) => (count ?? 0) > 0).length,
  }));
  return phrases
    .filter((p) => p.apps >= SHARED_MIN_APPS)
    .sort((a, b) => b.apps - a.apps)
    .slice(0, SHARED_MAX);
}

function CompetitorRow({ competitor }: { competitor: CompetitorScreenshotReport['competitors'][number] }) {
  const { app, rank, screenshots } = competitor;
  return (
    <li className="space-y-2 rounded-xl border border-stroke-subtle bg-white p-3" data-testid="competitor-screenshots-row">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="w-6 shrink-0 text-sm text-fg-3 tabular-nums">#{rank}</span>
        <AppAvatar name={app.title} iconUrl={app.iconUrl || undefined} size={32} />
        <a href={app.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1 text-sm font-medium text-fg hover:underline">
          <span className="truncate">{app.title}</span>
          <ExternalLink className="size-3.5 shrink-0" aria-hidden />
          <span className="sr-only">(opens the store in a new tab)</span>
        </a>
      </div>
      <ol className="grid gap-2 sm:grid-cols-3" aria-label={`First screenshots of ${app.title}`}>
        {screenshots.map((shot) => (
          <li key={shot.index} className="min-w-0 rounded-lg bg-page-alt px-2.5 py-2">
            <div className="mb-1 flex items-center justify-between gap-2 text-xs text-caption">
              <span>Screenshot {shot.index}</span>
              {shot.captionScore && <Badge tone={shot.captionScore.total >= 80 ? 'green' : shot.captionScore.total >= 50 ? 'amber' : 'red'}>{shot.captionScore.total}/100</Badge>}
            </div>
            {shot.status === 'failed' ? (
              <p className="text-xs text-fg-3">Could not be read.</p>
            ) : shot.headline ? (
              <>
                <p className="text-sm font-semibold break-words text-fg">{shot.headline}</p>
                {shot.subheadline && <p className="text-xs break-words text-fg-2">{shot.subheadline}</p>}
              </>
            ) : (
              <p className="text-xs text-fg-3">No caption.</p>
            )}
          </li>
        ))}
      </ol>
    </li>
  );
}

/**
 * Competitor screenshot text (plan section 22.6): what the top 5 apps for a keyword write on their first three
 * screenshots, and the caption words two or more of them share. Offered on an app job's results.
 */
export function CompetitorScreenshots({ report }: { report: ScreenshotReport }) {
  const app = report.app;
  const [keyword, setKeyword] = useState(report.targets[0]?.keyword ?? '');
  const create = useCreateCompetitorJob();
  const [jobId, setJobId] = useState<string | null>(null);
  const { job, error: pollError, timedOut, polling } = useScreenshotJob<CompetitorScreenshotReport>(jobId);
  const result = job?.status === 'done' ? job.result : null;
  const shared = useMemo(() => (result ? sharedCaptionPhrases(result) : []), [result]);

  if (!app || !report.device) return null;
  const device = report.device;

  const start = () => {
    if (!keyword.trim()) return;
    setJobId(null);
    create.mutate(
      { store: app.store, country: report.country ?? undefined, language: report.language, keyword: keyword.trim(), device, excludeAppId: app.appId },
      { onSuccess: (created) => setJobId(created.jobId) },
    );
  };

  const failed = job?.status === 'failed' ? (job.error?.message ?? 'The screenshots could not be read.') : null;
  const errorText = create.isError ? screenshotErrorMessage(create.error) : pollError ? screenshotErrorMessage(pollError) : failed;
  const busy = create.isPending || polling;
  const progress = job?.progress;

  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
      >
        <label className="flex w-full flex-col gap-1 sm:w-64">
          <span className="text-sm font-medium text-fg">Keyword</span>
          <input className={inputClass} value={keyword} maxLength={50} onChange={(e) => setKeyword(e.target.value)} placeholder="e.g. habit tracker" />
        </label>
        <Button type="submit" variant="secondary" loading={busy} disabled={busy || !keyword.trim()} icon={<Users className="size-4" aria-hidden />}>
          See top 5 apps’ screenshots
        </Button>
      </form>
      <p className="text-xs text-caption">
        {STORE_LABELS[app.store]} search in {report.country?.toUpperCase() ?? 'US'}: we read the first 3 {DEVICE_LABELS[device]} screenshots of the top 5 apps (about
        20 seconds). Limited per hour.
      </p>
      {busy && progress && progress.total > 0 && (
        <p className="text-xs text-fg-3" role="status" data-testid="competitor-progress">
          Reading screenshot {Math.min(progress.done + 1, progress.total)} of {progress.total}
        </p>
      )}
      {(errorText || timedOut) && (
        <Alert tone="error" testId="competitor-screenshots-error">
          <p className="text-sm">{timedOut ? 'Reading the screenshots took too long. Try again in a minute.' : errorText}</p>
          <Button variant="ghost" size="sm" className="mt-1" icon={<RotateCcw className="size-4" aria-hidden />} onClick={start}>
            Try again
          </Button>
        </Alert>
      )}
      {result && (
        <div className="space-y-4" data-testid="competitor-screenshots">
          <ol className="space-y-3" aria-label={`Top apps for “${result.keyword}”`}>
            {result.competitors.map((competitor) => (
              <CompetitorRow key={competitor.app.appId} competitor={competitor} />
            ))}
          </ol>
          {result.skipped > 0 && (
            <p className="text-xs text-caption">
              {result.skipped} top {result.skipped === 1 ? 'app was' : 'apps were'} left out: no listing or no {DEVICE_LABELS[device]} screenshots.
            </p>
          )}
          <section aria-labelledby="shared-captions-heading">
            <h4 id="shared-captions-heading" className="text-sm font-medium text-fg">
              Caption words they share
            </h4>
            {shared.length ? (
              <ul className="mt-2 flex flex-wrap gap-2" data-testid="shared-caption-words">
                {shared.map((p) => (
                  <li key={p.phrase} className="rounded-lg border border-stroke-subtle bg-white px-2.5 py-1.5 text-sm">
                    <span className="font-medium text-fg">{p.phrase}</span> <span className="text-xs text-fg-3">· {p.apps} apps</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-fg-3">No caption word is shared by two or more of these apps.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
