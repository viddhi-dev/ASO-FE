import { Check, Minus } from 'lucide-react';
import type { ScreenshotResult, ScreenshotTarget } from '@/types/screenshotText';
import { Badge } from '../ui';
import { formatNumber } from '../keyword-density/format';

const STATUS = {
  found: { label: 'Found', tone: 'green' },
  missing: { label: 'Missing', tone: 'red' },
} as const;

/** Target keywords × screenshots: which caption holds each keyword, with a Found / Missing badge. */
export function ScreenshotTargetsTable({ targets, screenshots }: { targets: readonly ScreenshotTarget[]; screenshots: readonly Pick<ScreenshotResult, 'index'>[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-stroke-subtle">
      <table className="w-full text-sm">
        <caption className="sr-only">Target keywords per screenshot</caption>
        <thead className="bg-page-alt text-xs">
          <tr>
            <th scope="col" className="px-3 py-2.5 text-left font-medium text-fg-2">
              Keyword
            </th>
            <th scope="col" className="px-3 py-2.5 text-left font-medium text-fg-2">
              Status
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium text-fg-2">
              Count
            </th>
            {screenshots.map((s) => (
              <th key={s.index} scope="col" className="px-2 py-2.5 text-center font-medium whitespace-nowrap text-fg-2">
                <span aria-hidden title={`Screenshot ${s.index}`}>
                  S{s.index}
                </span>
                <span className="sr-only">Screenshot {s.index}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stroke-subtle">
          {targets.map((t) => {
            const status = STATUS[t.status];
            return (
              <tr key={t.keyword}>
                <th scope="row" className="px-3 py-2 text-left font-medium break-words text-fg">
                  {t.keyword}
                </th>
                <td className="px-3 py-2">
                  <Badge tone={status.tone}>{status.label}</Badge>
                </td>
                <td className="px-3 py-2 text-right text-fg tabular-nums">{formatNumber(t.count)}</td>
                {screenshots.map((s) => {
                  const present = t.screenshots.includes(s.index);
                  return (
                    <td key={s.index} className="px-2 py-2 text-center">
                      {present ? <Check className="mx-auto size-4 text-emerald-600" aria-hidden /> : <Minus className="mx-auto size-4 text-caption" aria-hidden />}
                      <span className="sr-only">{present ? 'In caption' : 'Not in caption'}</span>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
