'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Images, LoaderCircle, RotateCcw, ScanText, Search, Sparkles, Upload } from 'lucide-react';
import type { ScreenshotJobRequest, ScreenshotReport } from '@/types/screenshotText';
import { useAnnouncer } from '@/hooks/useAnnouncer';
import { ApiError } from '@/lib/api';
import { screenshotErrorMessage, useCreateScreenshotJob, useScreenshotJob } from '@/lib/screenshot-text/api';
import { DEFAULT_OCR_LANGUAGE, JOB_POLL_TIMEOUT_MS, OCR_LANGUAGES, SCREENSHOT_LIMITS } from '@/lib/screenshot-text/constants';
import { COPY, EXAMPLE_APP_QUERY, EXAMPLE_TARGET_KEYWORDS } from '@/lib/screenshot-text/content';
import { loadExampleScreenshots } from '@/lib/screenshot-text/examples';
import { useFindApp } from '@/lib/screenshot-text/useFindApp';
import { uploadSummary, useScreenshotUploads } from '@/lib/screenshot-text/uploads';
import { Alert, Button, Panel } from '../ui';
import { LanguageSelect } from '../keyword-density/LanguageSelect';
import { SegmentedTabs, tabId, tabPanelId, type TabItem } from '../keyword-density/SegmentedTabs';
import { TargetKeywordsInput } from '../keyword-density/TargetKeywordsInput';
import { FindAppPanel } from './FindAppPanel';
import { JobProgress } from './JobProgress';
import { ScreenshotResults } from './ScreenshotResults';
import { UploadPanel } from './UploadPanel';

type InputTab = 'find' | 'upload';

const TABS: readonly TabItem<InputTab>[] = [
  {
    value: 'find',
    label: (
      <>
        <Search className="size-4" aria-hidden /> {COPY.findTab}
      </>
    ),
  },
  {
    value: 'upload',
    label: (
      <>
        <Upload className="size-4" aria-hidden /> {COPY.uploadTab}
      </>
    ),
  },
];

/** One started job, with what the result cards need to show the images. */
interface Run {
  jobId: string;
  total: number;
  request: ScreenshotJobRequest;
  /** Upload source: local preview URL per uploadId (the API does not serve stored images back). */
  previews: Readonly<Record<string, string | null>>;
}

/** What "Try again" starts again: the last request sent, with the previews of that same request. */
interface Attempt {
  request: ScreenshotJobRequest;
  previews: Run['previews'];
}

interface ShownReport {
  jobId: string;
  report: ScreenshotReport;
  /** Image per screenshot index: the store URL, or the local preview of the uploaded file. */
  images: Readonly<Record<number, string | null>>;
}

const reportImages = (report: ScreenshotReport, previews: Run['previews']): ShownReport['images'] =>
  Object.fromEntries(report.screenshots.map((s) => [s.index, s.sourceUrl ?? (s.uploadId ? (previews[s.uploadId] ?? null) : null)]));

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const prefersReducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TIMEOUT_MESSAGE = `Reading the screenshots took longer than ${JOB_POLL_TIMEOUT_MS / 60_000} minutes. Please try again in a moment.`;

/** Message for a job the worker marked failed (the error code comes from the worker, e.g. STORE_UNAVAILABLE). */
const jobFailureMessage = (error: { code: string; message: string } | null) =>
  error ? screenshotErrorMessage(new ApiError(200, error.code, error.message)) : 'The job failed. Please try again.';

/**
 * App Screenshot Text Extractor: pick an app (search, link or ID) or upload up to 10 screenshots, then read their
 * text with the OCR job API (POST /screenshots/jobs, polled until done) and show the report.
 */
export function ScreenshotTextTool() {
  const id = useId();
  const [tab, setTab] = useState<InputTab>('find');
  const [language, setLanguage] = useState<string>(DEFAULT_OCR_LANGUAGE);
  const [targets, setTargets] = useState<string[]>([]);
  const find = useFindApp(language);
  const uploads = useScreenshotUploads();
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadAnnouncement, announceUploads] = useAnnouncer();
  const [exampleLoading, setExampleLoading] = useState(false);

  const create = useCreateScreenshotJob();
  const [run, setRun] = useState<Run | null>(null);
  const [lastAttempt, setLastAttempt] = useState<Attempt | null>(null);
  const poll = useScreenshotJob(run?.jobId ?? null);
  const [createFailure, setCreateFailure] = useState<unknown>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [shown, setShown] = useState<ShownReport | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // A finished job becomes the shown report (render-time update, so there is no extra effect pass).
  const job = poll.job;
  if (run && job?.jobId === run.jobId && job.status === 'done' && job.result && shown?.jobId !== job.jobId) {
    const report = job.result;
    setShown({ jobId: job.jobId, report, images: reportImages(report, run.previews) });
    setAnnouncement(
      `Text extracted from ${plural(report.stats.processed, 'screenshot')}: ${report.stats.withCaption} with a caption, ${plural(report.warnings.length, 'warning')}.`,
    );
  }

  useEffect(() => {
    if (shown) resultsRef.current?.scrollIntoView?.({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }, [shown]);

  // Each row's "Uploaded" or error text is not a live region: when a batch of uploads ends, say how it went.
  const previousPending = useRef(0);
  const { pending: uploadsPending, items: uploadItems } = uploads;
  useEffect(() => {
    if (previousPending.current > 0 && uploadsPending === 0 && uploadItems.length) announceUploads(uploadSummary(uploadItems));
    previousPending.current = uploadsPending;
  }, [uploadsPending, uploadItems, announceUploads]);

  const busy = create.isPending || poll.polling;
  const jobFailed = run !== null && job?.jobId === run.jobId && job.status === 'failed';
  const pollFailure: string | null = jobFailed
    ? jobFailureMessage(job.error)
    : poll.error
      ? screenshotErrorMessage(poll.error)
      : poll.timedOut
        ? TIMEOUT_MESSAGE
        : null;
  const failureMessage = createFailure !== null ? screenshotErrorMessage(createFailure) : pollFailure;
  // The store went down between picking the app and starting the job: offer the upload path in one click.
  const storeDown =
    (createFailure instanceof ApiError && createFailure.code === 'STORE_UNAVAILABLE') || (jobFailed && job.error?.code === 'STORE_UNAVAILABLE');

  const start = (request: ScreenshotJobRequest, previews: Run['previews']) => {
    setCreateFailure(null);
    setAnnouncement('');
    setLastAttempt({ request, previews });
    create.mutate(request, {
      onSuccess: (created) => {
        setRun({ jobId: created.jobId, total: created.total, request, previews });
        setAnnouncement(`Reading ${plural(created.total, 'screenshot')}…`);
      },
      onError: (error) => {
        setCreateFailure(error);
        setAnnouncement(`Could not start: ${screenshotErrorMessage(error)}`);
      },
    });
  };

  const focusById = (elementId: string) => document.getElementById(elementId)?.focus();

  const extract = () => {
    setFormError(null);
    if (busy) return;
    const options = { language, targetKeywords: targets };
    if (tab === 'find') {
      const { app, device, readScreenshots } = find;
      if (find.resolving) {
        // A pasted link or ID is loading ("Loading the app listing…" is on screen): not a missing app.
        setFormError('Wait until the app listing has loaded.');
        return;
      }
      if (!app || !device) {
        setFormError('Pick an app first: search by name, or paste an App Store or Google Play link.');
        focusById(`${id}-app-search`);
        return;
      }
      if (!readScreenshots.length) {
        setFormError('This app has no screenshots for the selected device. Pick another device, or upload screenshots.');
        return;
      }
      start({ source: 'app', store: app.store, appId: app.appId, country: app.country, device, ...options }, {});
      return;
    }
    if (uploads.pending) {
      setFormError('Wait until every screenshot is uploaded.');
      return;
    }
    if (!uploads.uploadIds.length) {
      setFormError('Add at least one screenshot (PNG, JPEG or WebP).');
      return;
    }
    const previews = Object.fromEntries(uploads.items.filter((i) => i.result).map((i) => [i.result?.uploadId ?? '', i.previewUrl]));
    start({ source: 'upload', uploadIds: uploads.uploadIds, ...options }, previews);
  };

  const retry = () => {
    if (lastAttempt) start(lastAttempt.request, lastAttempt.previews);
  };

  const addFiles = (files: File[]) => {
    setFormError(null);
    const { overLimit } = uploads.add(files);
    const notice = overLimit
      ? `You can add up to ${SCREENSHOT_LIMITS.maxFiles} screenshots. ${plural(overLimit, 'file')} ${overLimit === 1 ? 'was' : 'were'} not added.`
      : files.length
        ? `Added ${plural(files.length, 'file')}.`
        : null;
    setUploadNotice(notice);
    if (notice) announceUploads(notice);
  };

  const switchToUpload = () => {
    setTab('upload');
    focusById(tabId(id, 'upload'));
  };

  const fillExample = async () => {
    if (!targets.length) setTargets([...EXAMPLE_TARGET_KEYWORDS]);
    if (tab === 'find') {
      find.setQuery(EXAMPLE_APP_QUERY);
      focusById(`${id}-app-search`);
      return;
    }
    if (uploads.items.length && !window.confirm(COPY.replaceUploadsPrompt)) return;
    setExampleLoading(true);
    try {
      uploads.clear();
      addFiles(await loadExampleScreenshots());
    } catch {
      setUploadNotice('Could not load the example screenshots. Please try again.');
      announceUploads('Could not load the example screenshots. Please try again.');
    } finally {
      setExampleLoading(false);
    }
  };

  const skipped = tab === 'upload' ? uploads.failed : 0;
  const progressDone = job?.jobId === run?.jobId ? (job?.progress.done ?? 0) : 0;
  const progressTotal = job?.jobId === run?.jobId ? (job?.progress.total ?? run?.total ?? 0) : (run?.total ?? 0);
  return (
    <div className="relative mx-auto mt-12 max-w-6xl space-y-6 text-left">
      <Panel
        label={
          <>
            <ScanText className="size-3.5" aria-hidden /> Screenshot text extractor
          </>
        }
      >
        <div className="p-4 sm:p-6">
          <SegmentedTabs label="Input mode" idPrefix={id} items={TABS} value={tab} onChange={setTab} />

          <div className="mt-5 space-y-5">
            <div role="tabpanel" id={tabPanelId(id, 'find')} aria-labelledby={tabId(id, 'find')} hidden={tab !== 'find'}>
              <FindAppPanel state={find} idPrefix={id} onUseUpload={switchToUpload} />
            </div>
            <div role="tabpanel" id={tabPanelId(id, 'upload')} aria-labelledby={tabId(id, 'upload')} hidden={tab !== 'upload'}>
              <UploadPanel
                items={uploads.items}
                onAdd={addFiles}
                onRemove={uploads.remove}
                onRetry={uploads.retry}
                notice={uploadNotice}
                announcement={uploadAnnouncement}
              />
            </div>

            <div className="flex flex-wrap items-end gap-4">
              <LanguageSelect<string> value={language} onChange={setLanguage} languages={OCR_LANGUAGES} label="Screenshot language" />
            </div>
            <TargetKeywordsInput id={`${id}-targets`} value={targets} onChange={setTargets} />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stroke-subtle pt-5">
              <Button variant="secondary" loading={exampleLoading} icon={<Sparkles className="size-4" aria-hidden />} onClick={() => void fillExample()}>
                {COPY.tryExample}
              </Button>
              <div className="flex flex-wrap items-center gap-3">
                {skipped > 0 && (
                  <span className="text-xs text-fg-3">
                    {plural(skipped, 'file')} with errors will be skipped.
                  </span>
                )}
                <Button loading={busy} icon={<Images className="size-4" aria-hidden />} onClick={extract} aria-describedby={formError ? `${id}-form-error` : undefined}>
                  {COPY.extract}
                </Button>
              </div>
            </div>
            {formError && (
              <p id={`${id}-form-error`} role="alert" className="text-sm font-medium text-red-700">
                {formError}
              </p>
            )}
          </div>
        </div>
      </Panel>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <div ref={resultsRef} className="scroll-mt-20 space-y-4" aria-busy={busy || undefined}>
        {failureMessage && !busy && (
          <Alert tone="error" testId="job-error">
            <p className="text-sm font-medium">Text extraction failed</p>
            <p className="mt-0.5 text-sm">{failureMessage}</p>
            {shown && <p className="mt-0.5 text-sm">The results below are from your previous extraction.</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              {storeDown && tab === 'find' && (
                <Button variant="secondary" size="sm" icon={<Upload className="size-4" aria-hidden />} onClick={switchToUpload}>
                  Upload screenshots instead
                </Button>
              )}
              <Button variant="secondary" size="sm" icon={<RotateCcw className="size-4" aria-hidden />} onClick={retry}>
                Try again
              </Button>
            </div>
          </Alert>
        )}
        {busy && (
          <Panel>
            {create.isPending ? (
              <p className="flex items-center justify-center gap-2 py-8 text-sm text-fg-3">
                <LoaderCircle className="size-4 animate-spin" aria-hidden /> Starting the job…
              </p>
            ) : (
              <JobProgress status={job?.jobId === run?.jobId ? (job?.status ?? null) : null} done={progressDone} total={progressTotal} />
            )}
          </Panel>
        )}
        {shown && (
          <Panel
            label={
              <>
                <ScanText className="size-3.5" aria-hidden />
                <h2 className="text-xs font-medium text-fg-3">Results</h2>
              </>
            }
          >
            <ScreenshotResults key={shown.jobId} report={shown.report} images={shown.images} jobId={shown.jobId} />
          </Panel>
        )}
      </div>
    </div>
  );
}
