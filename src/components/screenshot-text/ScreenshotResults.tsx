'use client';

import { memo, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ScanSearch } from 'lucide-react';
import type { LanguageCode, NgramSize } from '@/types/keywordDensity';
import { auditPrefillHref } from '@/lib/keyword-density/prefill';
import { screenshotCsv } from '@/lib/export/csv';
import { screenshotPdf } from '@/lib/export/pdf';
import { ExportBar } from '../export/ExportBar';
import { LANGUAGES } from '@/lib/keyword-density/stores';
import type { ScreenshotReport } from '@/types/screenshotText';
import { COPY } from '@/lib/screenshot-text/content';
import { DEVICE_LABELS, OCR_LANGUAGES } from '@/lib/screenshot-text/constants';
import { allCaptionsText, formatConfidence, screenshotColumns } from '@/lib/screenshot-text/report';
import { Alert, AppAvatar, Card } from '../ui';
import { formatNumber } from '../keyword-density/format';
import { NgramTabs } from '../keyword-density/NgramTabs';
import { StatTiles } from '../keyword-density/ResultsSummary';
import { WarningGroups } from '../keyword-density/WarningGroups';
import { CompetitorScreenshots } from './CompetitorScreenshots';
import { CopyButton } from './CopyButton';
import { ScreenshotCard } from './ScreenshotCard';
import { ScreenshotTargetsTable } from './ScreenshotTargetsTable';

function Block({ title, children, actions, className = '' }: { title: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <Card className={`min-w-0 p-3 sm:p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-medium text-fg">{title}</h3>
        {actions}
      </div>
      {children}
    </Card>
  );
}

/**
 * One OCR report: stats, a card per screenshot, keyword tables of the caption text (per-screenshot columns),
 * target keywords per screenshot and warnings. `images` gives each screenshot's image (store URL or local
 * preview). Remount (key) per report.
 */
export const ScreenshotResults = memo(function ScreenshotResults({
  report,
  images,
  jobId,
  readOnly = false,
}: {
  report: ScreenshotReport;
  /** Image URL per screenshot index (store URL or local preview). */
  images: Readonly<Record<number, string | null>>;
  /** The job that made the report: share links copy its saved report. */
  jobId?: string;
  /** A shared report page: no export, share, links or new jobs. */
  readOnly?: boolean;
}) {
  const [ngram, setNgram] = useState<NgramSize>('1');
  const columns = useMemo(() => screenshotColumns(report), [report]);
  const allCaptions = useMemo(() => allCaptionsText(report), [report]);
  const { stats } = report;
  const languageName = OCR_LANGUAGES.find((l) => l.code === report.language)?.name ?? report.language;

  return (
    <div className="space-y-5 p-3 sm:p-6">
      {!readOnly && (
        <ExportBar
          tool="screenshot-text"
          language={report.language}
          filenameBase="app-screenshot-text"
          name={report.app?.title}
          appUrl={report.app?.url}
          csv={() => screenshotCsv(report)}
          pdf={() => screenshotPdf(report)}
          share={jobId ? { tool: 'screenshot-text', jobId } : null}
        />
      )}
      {report.app && (
        <div className="flex min-w-0 items-center gap-3" data-testid="report-app">
          <AppAvatar name={report.app.title} iconUrl={report.app.iconUrl || undefined} size={40} />
          <div className="min-w-0">
            <p className="line-clamp-2 text-sm font-medium break-words text-fg" title={report.app.title}>
              {report.app.title}
            </p>
            <p className="truncate text-xs text-fg-3">
              {[report.app.developer, report.device ? DEVICE_LABELS[report.device] : null, report.country?.toUpperCase(), languageName].filter(Boolean).join(' · ')}
            </p>
          </div>
          {!readOnly && (
          <Link
            href={auditPrefillHref({
              app: report.app.url,
              country: report.country ?? undefined,
              language: LANGUAGES.some((l) => l.code === report.language) ? (report.language as LanguageCode) : undefined,
              targetKeywords: report.targets.map((t) => t.keyword),
            })}
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-stroke-subtle px-3 py-1.5 text-sm font-medium text-fg-2 hover:bg-page-alt"
            data-testid="coverage-link"
          >
            <ScanSearch className="size-4" aria-hidden />
            Check listing coverage
          </Link>
          )}
        </div>
      )}

      <StatTiles
        tiles={[
          { key: 'screenshots', label: 'Screenshots', value: formatNumber(stats.screenshots) },
          { key: 'processed', label: 'Read', value: formatNumber(stats.processed) },
          { key: 'failed', label: 'Failed', value: formatNumber(stats.failed) },
          { key: 'withCaption', label: 'With caption', value: formatNumber(stats.withCaption) },
          { key: 'captionWords', label: 'Caption words', value: formatNumber(stats.captionWords) },
          { key: 'averageConfidence', label: 'Avg. confidence', value: stats.averageConfidence === null ? '–' : formatConfidence(stats.averageConfidence) },
          ...(stats.averageCaptionScore === undefined
            ? []
            : [{ key: 'averageCaptionScore', label: 'Avg. caption score', value: stats.averageCaptionScore === null ? '–' : `${stats.averageCaptionScore} / 100` }]),
        ]}
      />

      <Block
        title="Screenshot text"
        actions={
          <CopyButton text={allCaptions} label="Copy all captions" what="All captions" variant="secondary">
            Copy all captions
          </CopyButton>
        }
      >
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Screenshots">
          {report.screenshots.map((s) => (
            <li key={s.index} className="flex min-w-0">
              <ScreenshotCard result={s} imageUrl={images[s.index] ?? null} />
            </li>
          ))}
        </ul>
      </Block>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Block title="Warnings">
          {report.warnings.length ? (
            <div className="space-y-4">
              <WarningGroups
                warnings={report.warnings}
                idPrefix="screenshot-warnings"
                itemKey={(w, i) => `${w.code}-${w.screenshot ?? ''}-${w.keyword ?? ''}-${i}`}
                tags={(w) => [...(w.screenshot ? [`Screenshot ${w.screenshot}`] : []), ...(w.keyword ? [`“${w.keyword}”`] : [])]}
              />
            </div>
          ) : (
            <Alert tone="info">No warnings. Every screenshot has caption text that reads clearly.</Alert>
          )}
        </Block>
        <Block title="Target keywords">
          {report.targets.length ? (
            <ScreenshotTargetsTable targets={report.targets} screenshots={report.screenshots} />
          ) : (
            <Alert tone="info">Add target keywords before you extract to see which screenshots mention them.</Alert>
          )}
        </Block>
      </div>

      <Block title="Caption keywords">
        <p className="mb-3 text-xs text-caption">Headline and subheadline text only. Columns S1… show the count on each screenshot.</p>
        <NgramTabs
          keywords={report.keywords}
          value={ngram}
          onChange={setNgram}
          fieldColumns={columns}
          language={report.language}
          emptyMessage="No caption text was found on these screenshots."
        />
      </Block>

      {report.app && report.device && !readOnly && (
        <Block title="Competitor screenshots">
          <CompetitorScreenshots report={report} />
        </Block>
      )}

      <p className="text-xs text-caption">{COPY.indexingNote}</p>
    </div>
  );
});
