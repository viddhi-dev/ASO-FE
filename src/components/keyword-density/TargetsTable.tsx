import type { TargetKeywordStat } from '@/types/keywordDensity';
import { keywordKey } from '@/lib/keyword-density/schema';
import { Badge } from '../ui';
import type { FieldColumn, SelectedPhrase } from './DensityTable';
import { formatNumber, formatPercent, TARGET_FOUND, TARGET_STATUS } from './format';

// Per-field counts need room: below `sm` the table keeps Keyword, Status, Count and Density only.
const FIELD_CELL = 'hidden px-3 py-2 text-right tabular-nums sm:table-cell';

/**
 * How often each target keyword is used, with a status Badge (missing / under-used / good / high / stuffing)
 * right after the keyword, so it is visible on a phone without scrolling sideways.
 */
export function TargetsTable({
  targets,
  fieldColumns,
  densityChecked,
  selected,
  language,
  onSelect,
}: {
  targets: readonly TargetKeywordStat[];
  fieldColumns: readonly FieldColumn[];
  /** False below the engine's minimum word count: a present target is "found", not "good". */
  densityChecked: boolean;
  selected: string | null;
  language: string;
  onSelect: (phrase: SelectedPhrase | null) => void;
}) {
  const selectedKey = selected === null ? null : keywordKey(selected, language);
  return (
    <div className="overflow-x-auto rounded-xl border border-stroke-subtle">
      <table className="w-full text-sm">
        <caption className="sr-only">Target keyword use</caption>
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
            <th scope="col" className="px-3 py-2.5 text-right font-medium text-fg-2">
              Density
            </th>
            {fieldColumns.map((c) => (
              <th key={c.field} scope="col" className="hidden px-3 py-2.5 text-right font-medium whitespace-nowrap text-fg-2 sm:table-cell">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stroke-subtle">
          {targets.map((t) => {
            // The API echoes targets as typed ("Habit Tracker"); table phrases are normalized ("habit tracker").
            const isSelected = keywordKey(t.keyword, language) === selectedKey;
            const status = t.status === 'ok' && !densityChecked ? TARGET_FOUND : TARGET_STATUS[t.status];
            return (
              <tr
                key={t.keyword}
                onClick={() => onSelect(isSelected ? null : { phrase: t.keyword, count: t.count })}
                className={`cursor-pointer ${isSelected ? 'bg-accent-soft' : 'hover:bg-page-alt'}`}
              >
                <th scope="row" className="px-3 py-2 text-left font-normal">
                  {/* The click bubbles to the row, which toggles the selection. */}
                  <button type="button" aria-pressed={isSelected} className={`rounded text-left font-medium break-words ${isSelected ? 'text-accent-text' : 'text-fg'}`}>
                    {t.keyword}
                  </button>
                </th>
                <td className="px-3 py-2">
                  <Badge tone={status.tone}>{status.label}</Badge>
                </td>
                <td className="px-3 py-2 text-right text-fg tabular-nums">{formatNumber(t.count)}</td>
                <td className="px-3 py-2 text-right text-fg tabular-nums">{formatPercent(t.density)}</td>
                {fieldColumns.map((c) => {
                  const n = t.fields[c.field] ?? 0;
                  return (
                    <td key={c.field} className={`${FIELD_CELL} ${n ? 'text-fg' : 'text-fg-3'}`}>
                      {formatNumber(n)}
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
