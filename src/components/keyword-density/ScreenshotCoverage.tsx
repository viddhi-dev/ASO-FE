'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Images, RotateCcw } from 'lucide-react';
import type { StoreName } from '@/types/apps';
import type { KeywordDensityAnalyzeResponse } from '@/types/keywordDensity';
import type { OcrLanguageCode, ScreenshotReport } from '@/types/screenshotText';
import { coverageMap } from '@/lib/keyword-density/coverage';
import { screenshotErrorMessage, useCreateScreenshotJob, useScreenshotJob } from '@/lib/screenshot-text/api';
import { DEVICE_LABELS, STORE_DEVICES } from '@/lib/screenshot-text/constants';
import { Alert, Button } from '../ui';
import { CoverageMap } from './CoverageMap';

/**
 * "Add screenshot text" after an app audit (plan section 22.5): reads the app's screenshots with Tool 2's OCR job,
 * then shows the Keyword Coverage Map and hands the report up, so the tool re-scores the listing with the captions.
 * The report lives in the tool (it survives the re-scored result); this component only runs the job.
 */
export function ScreenshotCoverage({
  data,
  store,
  appId,
  country,
  targets,
  report,
  onReport,
}: {
  data: KeywordDensityAnalyzeResponse;
  store: StoreName;
  appId: string;
  country: string;
  targets: readonly string[];
  report: ScreenshotReport | null;
  onReport: (report: ScreenshotReport) => void;
}) {
  const device = STORE_DEVICES[store][0];
  const create = useCreateScreenshotJob();
  const [jobId, setJobId] = useState<string | null>(null);
  const { job, error: pollError, timedOut, polling } = useScreenshotJob(report ? null : jobId);
  const handed = useRef<string | null>(null);

  useEffect(() => {
    if (job?.status === 'done' && job.result && handed.current !== job.jobId) {
      handed.current = job.jobId;
      onReport(job.result);
    }
  }, [job, onReport]);

  const map = useMemo(() => (report ? coverageMap(data, report) : null), [data, report]);

  const start = () => {
    setJobId(null);
    create.mutate(
      { source: 'app', store, appId, country, device, language: data.language as OcrLanguageCode, targetKeywords: [...targets] },
      { onSuccess: (created) => setJobId(created.jobId) },
    );
  };

  if (map) {
    return (
      <div className="space-y-3">
        <CoverageMap map={map} />
        <p className="text-xs text-caption">
          S1, S2… are the {DEVICE_LABELS[device]} screenshots in store order. Most visitors see only the first three, so put your main keyword there.
        </p>
      </div>
    );
  }

  const failed = job?.status === 'failed' ? (job.error?.message ?? 'The screenshots could not be read.') : null;
  const errorText = create.isError ? screenshotErrorMessage(create.error) : pollError ? screenshotErrorMessage(pollError) : failed;
  const busy = create.isPending || polling;
  const progress = job?.progress;

  return (
    <div className="space-y-3">
      <p className="text-sm text-fg-2">
        See every keyword against your listing <span className="font-medium">and</span> the text on your screenshots. We read the {DEVICE_LABELS[device]} screenshots
        of this app (about 10 seconds), then add them to the score.
      </p>
      <Button variant="secondary" loading={busy} icon={<Images className="size-4" aria-hidden />} onClick={start} disabled={busy}>
        {busy ? 'Reading screenshots…' : 'Add screenshot text'}
      </Button>
      {busy && progress && progress.total > 0 && (
        <p className="text-xs text-fg-3" role="status" data-testid="coverage-progress">
          Reading screenshot {Math.min(progress.done + 1, progress.total)} of {progress.total}
        </p>
      )}
      {(errorText || timedOut) && (
        <Alert tone="error" testId="coverage-error">
          <p className="text-sm">{timedOut ? 'Reading the screenshots took too long. Try again in a minute.' : errorText}</p>
          <Button variant="ghost" size="sm" className="mt-1" icon={<RotateCcw className="size-4" aria-hidden />} onClick={start}>
            Try again
          </Button>
        </Alert>
      )}
    </div>
  );
}
