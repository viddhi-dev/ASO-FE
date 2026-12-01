'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { FileDown, FileSpreadsheet, Link2, X } from 'lucide-react';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import { downloadCsv } from '@/lib/csv';
import { exportFilename } from '@/lib/export/csv';
import { downloadPdf, needsPrintView } from '@/lib/export/pdf';
import {
  exportErrorMessage,
  isValidEmail,
  rememberEmail,
  rememberedEmail,
  useCreateLead,
  useCreateShare,
  type ReportTool,
  type ShareRequest,
} from '@/lib/export/api';
import { CopyButton } from '../screenshot-text/CopyButton';
import { Alert, Button, inputClass } from '../ui';

type ExportKind = 'csv' | 'pdf';

/** Email gate before an export (decision 4): a lead is saved once per browser session. */
function EmailDialog({
  kind,
  tool,
  appUrl,
  onDone,
  onCancel,
}: {
  kind: ExportKind;
  tool: ReportTool;
  appUrl?: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const lead = useCreateLead();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setInvalid(true);
      return;
    }
    const clean = email.trim().toLowerCase();
    lead.mutate(
      { email: clean, consentMarketing: consent, purpose: kind === 'csv' ? 'export_csv' : 'export_pdf', tool, ...(appUrl ? { appUrl } : {}) },
      {
        onSuccess: () => {
          rememberEmail(clean);
          onDone();
        },
      },
    );
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-panel"
        onClick={(e) => e.stopPropagation()}
        data-testid="email-dialog"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id={`${id}-title`} className="text-base font-semibold text-fg">
            Get your {kind === 'csv' ? 'CSV' : 'PDF'} report
          </h2>
          <button type="button" onClick={onCancel} aria-label="Close" className="rounded-md p-1 text-fg-3 hover:bg-page-alt">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <form onSubmit={submit} noValidate className="space-y-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-fg">Email</span>
            <input
              ref={inputRef}
              type="email"
              autoComplete="email"
              className={inputClass}
              value={email}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? `${id}-error` : undefined}
              onChange={(e) => {
                setEmail(e.target.value);
                setInvalid(false);
              }}
            />
          </label>
          {invalid && (
            <p id={`${id}-error`} className="text-xs font-medium text-red-700" role="alert">
              Enter a valid email address.
            </p>
          )}
          <label className="flex items-start gap-2 text-sm text-fg-2">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 accent-accent" />
            Send me occasional ASO tips (optional).
          </label>
          <p className="text-xs text-caption">We use your email only for this report and, if you tick the box, for tips. No spam.</p>
          {lead.isError && <Alert tone="error">{exportErrorMessage(lead.error)}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" loading={lead.isPending}>
              Download
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Export CSV / PDF (email first, once per session) and a share link (plan section 22.7). `share` is null when the
 * result cannot be shared (an upload job without a job ID, for example).
 */
export function ExportBar({
  tool,
  language,
  filenameBase,
  name,
  csv,
  pdf,
  share,
  appUrl,
}: {
  tool: ReportTool;
  language: string;
  filenameBase: string;
  /** App name for the file name. */
  name?: string | null;
  csv: () => string;
  pdf: () => TDocumentDefinitions;
  share: ShareRequest | null;
  appUrl?: string;
}) {
  const [asking, setAsking] = useState<ExportKind | null>(null);
  const [pdfError, setPdfError] = useState(false);
  const shareLink = useCreateShare();

  const run = async (kind: ExportKind) => {
    if (kind === 'csv') {
      downloadCsv(exportFilename(filenameBase, name, 'csv'), csv());
      return;
    }
    if (needsPrintView(language)) {
      window.print(); // Arabic / Hindi: the browser shapes these scripts; "Save as PDF" in the print dialog
      return;
    }
    setPdfError(false);
    try {
      await downloadPdf(pdf(), exportFilename(filenameBase, name, 'pdf'));
    } catch {
      setPdfError(true);
    }
  };

  const start = (kind: ExportKind) => {
    if (rememberedEmail()) void run(kind);
    else setAsking(kind);
  };

  const shareUrl = shareLink.data ? `${window.location.origin}${shareLink.data.url}` : null;

  return (
    <div className="space-y-2 print:hidden" data-testid="export-bar">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" icon={<FileSpreadsheet className="size-4" aria-hidden />} onClick={() => start('csv')}>
          Export CSV
        </Button>
        <Button variant="secondary" size="sm" icon={<FileDown className="size-4" aria-hidden />} onClick={() => start('pdf')}>
          Export PDF
        </Button>
        {share && (
          <Button variant="secondary" size="sm" loading={shareLink.isPending} icon={<Link2 className="size-4" aria-hidden />} onClick={() => shareLink.mutate(share)}>
            Share link
          </Button>
        )}
      </div>
      {pdfError && <Alert tone="error">The PDF could not be created. Try again, or export CSV instead.</Alert>}
      {shareLink.isError && <Alert tone="error">{exportErrorMessage(shareLink.error)}</Alert>}
      {shareUrl && shareLink.data && (
        <div className="flex flex-wrap items-center gap-2 text-sm" data-testid="share-url">
          <input readOnly value={shareUrl} aria-label="Share link" className={`${inputClass} w-full sm:w-96`} onFocus={(e) => e.currentTarget.select()} />
          <CopyButton text={shareUrl} label="Copy share link" what="Share link" variant="secondary" size="md">
            Copy
          </CopyButton>
          <span className="text-xs text-caption">Works for 30 days. Anyone with the link can see this report.</span>
        </div>
      )}
      {asking && (
        <EmailDialog
          kind={asking}
          tool={tool}
          appUrl={appUrl}
          onCancel={() => setAsking(null)}
          onDone={() => {
            const kind = asking;
            setAsking(null);
            void run(kind);
          }}
        />
      )}
    </div>
  );
}
