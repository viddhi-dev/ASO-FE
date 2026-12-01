import { Check, Minus } from 'lucide-react';
import type { KeywordDensityAnalyzeResponse } from '@/types/keywordDensity';
import { placementMatrix } from '@/lib/keyword-density/matrix';
import { Badge } from '../ui';

/**
 * Keyword placement matrix: each target keyword (and the top phrases) against every store field with text.
 * A tick shows the count; fields the store does not index for search are marked, so a keyword found only there
 * reads as "not ranking".
 */
export function PlacementMatrix({ data }: { data: KeywordDensityAnalyzeResponse }) {
  const { columns, rows } = placementMatrix(data);
  if (!rows.length || !columns.length) return <p className="text-sm text-fg-3">No keywords to place yet.</p>;
  return (
    // Focusable region: keyboard users can scroll the matrix sideways on small screens (it holds nothing focusable).
    <div
      role="region"
      aria-label="Keyword placement by field"
      tabIndex={0}
      className="overflow-x-auto rounded-xl border border-stroke-subtle focus-visible:outline-2 focus-visible:outline-accent"
    >
      <table className="w-full text-sm" data-testid="placement-matrix">
        <caption className="sr-only">Keyword placement by field</caption>
        <thead className="bg-page-alt text-xs">
          <tr>
            <th scope="col" className="px-3 py-2.5 text-left font-medium text-fg-2">
              Keyword
            </th>
            {columns.map((c) => (
              <th key={c.field} scope="col" className="px-3 py-2.5 text-center font-medium whitespace-nowrap text-fg-2">
                {c.label}
                {!c.indexed && <span className="block text-[11px] font-normal text-caption">not indexed</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stroke-subtle">
          {rows.map((row) => (
            <tr key={row.keyword}>
              <th scope="row" className="px-3 py-2 text-left font-medium break-words text-fg">
                <span className="mr-1.5">{row.keyword}</span>
                {row.target && <Badge tone="blue">Target</Badge>}{' '}
                {row.target && !row.indexed && (
                  <Badge tone="red" title="Not in any field the store indexes for search">
                    Not indexed
                  </Badge>
                )}
              </th>
              {columns.map((c) => {
                const count = row.counts[c.field] ?? 0;
                return (
                  <td key={c.field} className="px-3 py-2 text-center tabular-nums">
                    {count > 0 ? (
                      <span className={`inline-flex items-center gap-1 ${c.indexed ? 'text-emerald-700' : 'text-fg-3'}`}>
                        <Check className="size-4" aria-hidden />
                        {count}
                        <span className="sr-only">{count === 1 ? ' time' : ' times'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex text-caption">
                        <Minus className="size-4" aria-hidden />
                        <span className="sr-only">not used</span>
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
