import { ExternalLink, PencilLine } from 'lucide-react';
import type { AppAuditResponse } from '@/types/appAudit';
import { countryLabel } from '@/lib/countries';
import { STORE_LABELS } from '@/lib/keyword-density/stores';
import { Alert, AppAvatar, Button } from '../ui';

/** The audited app: icon, name, developer, store and country, a store link and "Edit in Fields mode". */
export function AuditedAppHeader({ audit, onEdit }: { audit: AppAuditResponse; onEdit: () => void }) {
  const { app } = audit;
  return (
    <div className="space-y-3 border-b border-stroke-subtle p-3 sm:p-6" data-testid="audited-app">
      <div className="flex flex-wrap items-start gap-3">
        <AppAvatar name={app.title} iconUrl={app.iconUrl || undefined} size={56} />
        <div className="min-w-0 flex-1">
          <p className="text-lg font-medium break-words text-fg">{app.title}</p>
          <p className="text-sm break-words text-fg-3">{app.developer}</p>
          <p className="mt-0.5 text-xs text-caption">
            {STORE_LABELS[app.store]} · {countryLabel(app.country)}
            {app.genre ? ` · ${app.genre}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={app.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium text-fg-3 hover:bg-surface-subtle hover:text-fg"
          >
            <ExternalLink className="size-4" aria-hidden /> Open in store<span className="sr-only"> (new tab)</span>
          </a>
          <Button variant="secondary" size="sm" icon={<PencilLine className="size-4" aria-hidden />} onClick={onEdit}>
            Edit in Fields mode
          </Button>
        </div>
      </div>
      {audit.subtitleFound === false && (
        <Alert tone="warn" testId="subtitle-missing">
          We could not read this app’s subtitle from the App Store page. Use “Edit in Fields mode” to type it in for a complete score.
        </Alert>
      )}
      {app.store === 'appStore' && !audit.fields.keywordField && (
        <Alert tone="info" testId="keyword-field-hint">
          Apple keeps the 100-character keyword field private. Type yours (from App Store Connect) above to check its use and wasted characters.
        </Alert>
      )}
    </div>
  );
}
