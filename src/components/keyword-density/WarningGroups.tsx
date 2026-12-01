import type { ReactNode } from 'react';
import { CircleAlert, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { WarningSeverity } from '@/types/keywordDensity';
import { Badge } from '../ui';
import { SEVERITY, SEVERITY_ORDER } from './format';

const ICONS: Readonly<Record<WarningSeverity, { icon: LucideIcon; cls: string }>> = {
  high: { icon: CircleAlert, cls: 'text-red-600' },
  medium: { icon: TriangleAlert, cls: 'text-amber-600' },
  low: { icon: Info, cls: 'text-sky-600' },
};

/** The fields every tool's warnings share. */
export interface WarningLike {
  code: string;
  severity: WarningSeverity;
  message: string;
}

/**
 * Warnings grouped High / Medium / Low, each item with Badges for what it is about (`tags`). Used by both tools;
 * the caller renders the "no warnings" state. `idPrefix` keeps heading ids unique ("warnings-high").
 */
export function WarningGroups<W extends WarningLike>({
  warnings,
  tags,
  itemKey,
  idPrefix = 'warnings',
}: {
  warnings: readonly W[];
  /** Badge labels for one warning (a keyword, a field, a screenshot). */
  tags: (warning: W) => readonly ReactNode[];
  itemKey: (warning: W, index: number) => string;
  idPrefix?: string;
}) {
  return (
    <>
      {SEVERITY_ORDER.map((severity) => {
        const items = warnings.filter((w) => w.severity === severity);
        if (!items.length) return null;
        const { icon: Icon, cls } = ICONS[severity];
        const headingId = `${idPrefix}-${severity}`;
        return (
          <section key={severity} aria-labelledby={headingId} data-testid={headingId}>
            <h4 id={headingId} className="flex items-center gap-2 text-sm font-medium text-fg">
              {SEVERITY[severity].label}
              <Badge tone={SEVERITY[severity].tone}>{items.length}</Badge>
            </h4>
            <ul className="mt-2 space-y-2">
              {items.map((w, i) => {
                const labels = tags(w);
                return (
                  <li key={itemKey(w, i)} className="flex items-start gap-2 rounded-lg border border-stroke-subtle bg-white px-3 py-2 text-sm">
                    <Icon className={`mt-0.5 size-4 shrink-0 ${cls}`} aria-hidden />
                    <div className="min-w-0">
                      <p className="break-words text-fg-2">{w.message}</p>
                      {labels.length > 0 && (
                        <p className="mt-1 flex flex-wrap gap-1.5">
                          {labels.map((label, j) => (
                            <Badge key={j} tone="gray">
                              {label}
                            </Badge>
                          ))}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
