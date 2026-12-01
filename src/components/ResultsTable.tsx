'use client';

import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { countryLabel, countryName } from '@/lib/countries';
import type { JobItem } from '@/types/ranking';
import { Badge, RankPosition } from './ui';

type SortKey = 'keyword' | 'country' | 'position';
const PAGE_SIZES = [25, 50, 100];

/** Sort: unranked/failed rows always last when sorting by position. */
function compare(a: JobItem, b: JobItem, key: SortKey): number {
  if (key === 'position') {
    const pa = a.status === 'done' ? (a.position ?? Infinity) : Infinity + 1;
    const pb = b.status === 'done' ? (b.position ?? Infinity) : Infinity + 1;
    return pa === pb ? 0 : pa < pb ? -1 : 1;
  }
  return a[key].localeCompare(b[key]);
}

/** The same search on apps.apple.com, so a rank can be compared by hand. */
const appStoreSearchUrl = (keyword: string, country: string) =>
  `https://apps.apple.com/${country}/iphone/search?term=${encodeURIComponent(keyword)}`;

export function ResultsTable({ items }: { items: JobItem[] }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'position', dir: 1 });
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [page, setPage] = useState(0);

  const rows = useMemo(() => [...items].sort((a, b) => compare(a, b, sort.key) * sort.dir), [items, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages - 1);
  const shown = rows.slice(current * pageSize, (current + 1) * pageSize);

  const header = (key: SortKey, label: string, align = 'text-left') => {
    const activeSort = sort.key === key;
    const Icon = !activeSort ? ArrowUpDown : sort.dir === 1 ? ArrowUp : ArrowDown;
    return (
      <th scope="col" className={`px-3 py-3 sm:px-4 ${align}`} aria-sort={activeSort ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
        <button
          type="button"
          onClick={() => setSort((s) => ({ key, dir: s.key === key ? (-s.dir as 1 | -1) : 1 }))}
          className="inline-flex items-center gap-1 font-medium text-fg-2 hover:text-fg"
        >
          {label}
          <Icon className="size-3.5" aria-hidden />
        </button>
      </th>
    );
  };

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-stroke-subtle">
        <table className="w-full text-sm" aria-label="Ranking results">
          <thead className="bg-page-alt text-xs uppercase tracking-wide">
            <tr>
              {header('keyword', 'Keyword')}
              {header('country', 'Country')}
              {header('position', 'Rank', 'text-right')}
            </tr>
          </thead>
          <tbody className="divide-y divide-stroke-subtle">
            {shown.map((r) => (
              <tr key={`${r.keyword}|${r.country}`} className="hover:bg-page-alt">
                <td className="px-3 py-3 sm:px-4 font-medium text-fg">
                  {r.keyword}
                  <a
                    href={appStoreSearchUrl(r.keyword, r.country)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-1.5 inline-flex align-[-2px] text-caption hover:text-accent-text"
                    aria-label={`Check “${r.keyword}” on the ${countryName(r.country)} App Store`}
                    title="Check on the App Store"
                  >
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                </td>
                <td className="px-3 py-3 sm:px-4 text-fg-2">{countryLabel(r.country)}</td>
                <td className="px-3 py-3 sm:px-4 text-right">
                  {r.status === 'failed' ? (
                    <Badge tone="red" title={r.error ?? ''}>
                      Error
                    </Badge>
                  ) : (
                    <RankPosition position={r.position} />
                  )}
                </td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-fg-3">
                  Results appear here as checks complete.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {rows.length > PAGE_SIZES[0] && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-fg-3">
          <label className="flex items-center gap-2">
            Rows
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(0);
              }}
              className="rounded-md border border-stroke-subtle bg-white px-2 py-1"
            >
              {PAGE_SIZES.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-2">
            <span>
              Page {current + 1} of {pages}
            </span>
            <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)} className="rounded-md border border-stroke-subtle p-1 disabled:opacity-40" aria-label="Previous page">
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button type="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className="rounded-md border border-stroke-subtle p-1 disabled:opacity-40" aria-label="Next page">
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
