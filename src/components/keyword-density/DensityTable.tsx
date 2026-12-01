'use client';

import { useId, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import type { FieldKey, KeywordStat } from '@/types/keywordDensity';
import { keywordKey } from '@/lib/keyword-density/schema';
import { EmptyState, inputClass } from '../ui';
import { formatNumber, formatPercent } from './format';

type SortKey = 'phrase' | 'count' | 'density';
type SortDir = 'ascending' | 'descending';

/** A per-field count column. `K` is the key in KeywordStat.fields (store fields, or screenshot1..10). */
export interface FieldColumn<K extends string = FieldKey> {
  field: K;
  /** Short visible header, e.g. "Title" or "S1". */
  label: string;
  /** Full name for screen readers and the tooltip when `label` is an abbreviation ("Screenshot 1"). */
  title?: string;
}

/** A phrase picked for highlighting, with the engine's count (lemmatized, so it can exceed exact matches). */
export interface SelectedPhrase {
  phrase: string;
  count: number;
}

// First click on a column: A-Z for text, biggest first for numbers.
const FIRST_DIR: Readonly<Record<SortKey, SortDir>> = { phrase: 'ascending', count: 'descending', density: 'descending' };
const collator = new Intl.Collator('en');
const normalizeQuery = (q: string) => q.normalize('NFKC').toLowerCase().trim();

function compare<K extends string>(a: KeywordStat<K>, b: KeywordStat<K>, key: SortKey, dir: SortDir): number {
  const sign = dir === 'ascending' ? 1 : -1;
  const primary = key === 'phrase' ? collator.compare(a.phrase, b.phrase) : a[key] - b[key];
  // Ties keep the API order rule: phrase A-Z.
  return primary * sign || collator.compare(a.phrase, b.phrase);
}

/**
 * Keyword density table: sortable by phrase, count and density (aria-sort on the headers), filterable,
 * with per-field counts in fields mode. Clicking a row (or its keyword button) selects it for highlighting;
 * without `onSelect` the rows are plain (no selection, no hint).
 */
export function DensityTable<K extends string = FieldKey>({
  rows,
  caption,
  fieldColumns,
  selected,
  language,
  onSelect,
  emptyTitle,
  emptyMessage = 'Add more text, or turn off stop-word removal, then analyze again.',
  hint = 'Click a keyword to highlight it in your text.',
}: {
  rows: readonly KeywordStat<K>[];
  caption: string;
  fieldColumns: readonly FieldColumn<K>[];
  selected: string | null;
  /** Analysis language, for matching the selection the way the engine normalizes text. */
  language: string;
  onSelect?: (phrase: SelectedPhrase | null) => void;
  emptyTitle: string;
  emptyMessage?: string;
  /** Shown above the table when rows are selectable. */
  hint?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'count', dir: 'descending' });

  // A selected target keeps the user's spelling ("Habit Tracker"); rows hold the normalized phrase.
  const selectedKey = selected === null ? null : keywordKey(selected, language);
  const shown = useMemo(() => {
    const q = normalizeQuery(query);
    const matching = q ? rows.filter((r) => normalizeQuery(r.phrase).includes(q)) : [...rows];
    return matching.sort((a, b) => compare(a, b, sort.key, sort.dir));
  }, [rows, query, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'ascending' ? 'descending' : 'ascending' } : { key, dir: FIRST_DIR[key] }));

  const header = (key: SortKey, label: string, align: 'text-left' | 'text-right') => {
    const active = sort.key === key;
    const Icon = !active ? ArrowUpDown : sort.dir === 'ascending' ? ArrowUp : ArrowDown;
    return (
      <th scope="col" aria-sort={active ? sort.dir : 'none'} className={`px-3 py-2.5 font-medium whitespace-nowrap ${align}`}>
        <button type="button" onClick={() => toggleSort(key)} className="inline-flex items-center gap-1 rounded text-fg-2 hover:text-fg">
          {label}
          <Icon className={`size-3.5 ${active ? 'text-fg' : 'text-caption'}`} aria-hidden />
        </button>
      </th>
    );
  };

  if (!rows.length) return <EmptyState title={emptyTitle} message={emptyMessage} />;

  const searchId = `${id}-search`;
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full sm:w-64">
          <label htmlFor={searchId} className="sr-only">
            Filter keywords
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
          <input id={searchId} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter keywords" className={`${inputClass} h-9 pl-9`} />
        </div>
        <p role="status" className="text-xs text-caption tabular-nums">
          {shown.length === rows.length ? `${formatNumber(rows.length)} keywords` : `${formatNumber(shown.length)} of ${formatNumber(rows.length)} keywords`}
        </p>
      </div>
      {onSelect && <p className="text-xs text-caption">{hint}</p>}
      <div className="max-h-[28rem] overflow-auto rounded-xl border border-stroke-subtle">
        <table className="w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 z-10 bg-page-alt text-xs">
            <tr>
              {header('phrase', 'Keyword', 'text-left')}
              {header('count', 'Count', 'text-right')}
              {header('density', 'Density', 'text-right')}
              {fieldColumns.map((c) => (
                <th key={c.field} scope="col" className="px-3 py-2.5 text-right font-medium whitespace-nowrap text-fg-2">
                  {c.title ? (
                    <>
                      <span aria-hidden title={c.title}>
                        {c.label}
                      </span>
                      <span className="sr-only">{c.title}</span>
                    </>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stroke-subtle">
            {shown.map((row) => {
              const isSelected = keywordKey(row.phrase, language) === selectedKey;
              return (
                <tr
                  key={row.phrase}
                  onClick={onSelect ? () => onSelect(isSelected ? null : { phrase: row.phrase, count: row.count }) : undefined}
                  className={onSelect ? `cursor-pointer ${isSelected ? 'bg-accent-soft' : 'hover:bg-page-alt'}` : 'hover:bg-page-alt'}
                >
                  <th scope="row" className="px-3 py-2 text-left font-normal">
                    {onSelect ? (
                      // The click bubbles to the row, which toggles the selection.
                      <button type="button" aria-pressed={isSelected} className={`rounded text-left font-medium break-words ${isSelected ? 'text-accent-text' : 'text-fg'}`}>
                        {row.phrase}
                      </button>
                    ) : (
                      <span className="font-medium break-words text-fg">{row.phrase}</span>
                    )}
                  </th>
                  <td className="px-3 py-2 text-right text-fg tabular-nums">{formatNumber(row.count)}</td>
                  <td className="px-3 py-2 text-right text-fg tabular-nums">{formatPercent(row.density)}</td>
                  {fieldColumns.map((c) => {
                    const n = row.fields[c.field] ?? 0;
                    return (
                      <td key={c.field} className={`px-3 py-2 text-right tabular-nums ${n ? 'text-fg' : 'text-fg-3'}`}>
                        {formatNumber(n)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {!shown.length && (
              <tr>
                <td colSpan={3 + fieldColumns.length} className="px-4 py-8 text-center text-fg-3">
                  No keywords match “{query.trim()}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
