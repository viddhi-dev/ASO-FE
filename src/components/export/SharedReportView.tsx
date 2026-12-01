'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import type { KeywordDensityAnalyzeRequest, KeywordDensityAnalyzeResponse } from '@/types/keywordDensity';
import type { ScreenshotReport } from '@/types/screenshotText';
import { ApiError } from '@/lib/api';
import { getSharedReport, type SharedReportResponse } from '@/lib/export/api';
import { getTool } from '@/lib/tools';
import { KeywordDensityResults } from '../keyword-density/KeywordDensityResults';
import { ScreenshotResults } from '../screenshot-text/ScreenshotResults';
import { Alert, AppAvatar, Panel } from '../ui';

const dateLabel = (iso: string) => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

function Body({ report }: { report: SharedReportResponse }) {
  if (report.tool === 'keyword-density') {
    const request = report.input.analyze as KeywordDensityAnalyzeRequest;
    return <KeywordDensityResults data={report.result as unknown as KeywordDensityAnalyzeResponse} request={request} readOnly />;
  }
  const screenshots = report.result as unknown as ScreenshotReport;
  // Store images are public; uploads were never shared, so their images are not shown.
  const images = Object.fromEntries(screenshots.screenshots.map((s) => [s.index, s.sourceUrl]));
  return <ScreenshotResults report={screenshots} images={images} readOnly />;
}

/** A shared report (plan section 22.7): read-only results, with links to run the tool yourself. */
export function SharedReportView({ shareId }: { shareId: string }) {
  const query = useQuery<SharedReportResponse, Error>({ queryKey: ['shared-report', shareId], queryFn: () => getSharedReport(shareId), retry: false });

  if (query.isPending) {
    return (
      <p className="flex items-center justify-center gap-2 py-16 text-sm text-fg-3">
        <LoaderCircle className="size-4 animate-spin" aria-hidden /> Loading the shared report…
      </p>
    );
  }
  if (query.isError) {
    const gone = query.error instanceof ApiError && query.error.status === 404;
    return (
      <Alert tone="error" testId="shared-report-error">
        {gone ? 'This shared report does not exist or has expired (links work for 30 days).' : 'The report could not be loaded. Please try again.'}
      </Alert>
    );
  }
  const report = query.data;
  const tool = getTool(report.tool === 'keyword-density' ? 'keyword-density' : 'screenshot-text');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {report.app && <AppAvatar name={report.app.title} iconUrl={report.app.iconUrl || undefined} size={40} />}
          <div className="min-w-0">
            <p className="text-sm font-medium text-fg" data-testid="shared-report-title">
              {report.app ? report.app.title : tool.title}
            </p>
            <p className="text-xs text-fg-3">
              {tool.title} · shared {dateLabel(report.createdAt)} · link works until {dateLabel(report.expiresAt)}
            </p>
          </div>
        </div>
        <Link href={tool.href} className="rounded-lg bg-fg px-3 py-2 text-sm font-medium text-white hover:bg-black">
          Check your own app
        </Link>
      </div>
      <Panel>
        <Body report={report} />
      </Panel>
    </div>
  );
}
