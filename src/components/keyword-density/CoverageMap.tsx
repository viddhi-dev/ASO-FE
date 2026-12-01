import { Check, Minus } from 'lucide-react';
import type { CoverageMap as CoverageMapData } from '@/lib/keyword-density/coverage';
import { Badge } from '../ui';

function Cell({ count, strong }: { count: number; strong: boolean }) {
  return count > 0 ? (
    <span className={`inline-flex items-center gap-1 ${strong ? 'text-emerald-700' : 'text-fg-3'}`}>
      <Check className="size-4" aria-hidden />
      {count}
      <span className="sr-only">{count === 1 ? ' time' : ' times'}</span>
    </span>
  ) : (
    <span className="inline-flex text-caption">
      <Minus className="size-4" aria-hidden />
      <span className="sr-only">not used</span>
    </span>
  );
}

/**
 * Keyword Coverage Map (plan section 22.5): each keyword against the listing fields and every screenshot caption.
 * Fields the store does not index for search are marked; screenshot columns are the read screenshots in order.
 */
export function CoverageMap({ map }: { map: CoverageMapData }) {
  if (!map.rows.length) return <p className="text-sm text-fg-3">No keywords to place yet.</p>;
  return (
    // Focusable region: keyboard users can scroll the wide map sideways (it holds nothing focusable).
    <div
      role="region"
      aria-label="Keyword coverage map"
      tabIndex={0}
      className="overflow-x-auto rounded-xl border border-stroke-subtle focus-visible:outline-2 focus-visible:outline-accent"
    >
      <table className="w-full text-sm" data-testid="coverage-map">
        <caption className="sr-only">Keyword coverage by listing field and screenshot</caption>
        <thead className="bg-page-alt text-xs">
          <tr>
            <th scope="col" className="px-3 py-2.5 text-left font-medium text-fg-2">
              Keyword
            </th>
            {map.fields.map((c) => (
              <th key={c.field} scope="col" className="px-3 py-2.5 text-center font-medium whitespace-nowrap text-fg-2">
                {c.label}
                {!c.indexed && <span className="block text-[11px] font-normal text-caption">not indexed</span>}
              </th>
            ))}
            {map.screenshots.map((index) => (
              <th key={index} scope="col" className="border-l border-stroke-subtle px-2 py-2.5 text-center font-medium whitespace-nowrap text-fg-2">
                <span aria-hidden>S{index}</span>
                <span className="sr-only">Screenshot {index}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stroke-subtle">
          {map.rows.map((row) => (
            <tr key={row.keyword}>
              <th scope="row" className="px-3 py-2 text-left font-medium break-words text-fg">
                <span className="mr-1.5">{row.keyword}</span>
                {row.target && <Badge tone="blue">Target</Badge>}
              </th>
              {map.fields.map((c) => (
                <td key={c.field} className="px-3 py-2 text-center tabular-nums">
                  <Cell count={row.counts[c.field] ?? 0} strong={c.indexed} />
                </td>
              ))}
              {map.screenshots.map((index) => (
                <td key={index} className="border-l border-stroke-subtle px-2 py-2 text-center tabular-nums">
                  <Cell count={row.shots[index] ?? 0} strong={index <= 3} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
