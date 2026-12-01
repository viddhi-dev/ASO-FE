import type { FieldStat, TextStats } from '@/types/keywordDensity';
import { NOT_INDEXED_LABEL } from '@/lib/keyword-density/content';
import { Badge } from '../ui';
import { FIELD_STATUS, formatNumber } from './format';

const TILES: readonly { key: keyof TextStats; label: string }[] = [
  { key: 'totalWords', label: 'Total words' },
  { key: 'uniqueWords', label: 'Unique words' },
  { key: 'characters', label: 'Characters' },
  { key: 'charactersNoSpaces', label: 'Characters (no spaces)' },
  { key: 'sentences', label: 'Sentences' },
  { key: 'stopWordsRemoved', label: 'Stop words removed' },
];

export interface StatTile {
  /** Stable key; the value cell gets data-testid="stat-{key}". */
  key: string;
  label: string;
  value: string;
}

/** A row of small stat tiles (2 columns on phones, up to 6 on wide screens). */
export function StatTiles({ tiles }: { tiles: readonly StatTile[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map(({ key, label, value }) => (
        <div key={key} className="min-w-0 rounded-xl border border-stroke-subtle bg-white px-3 py-2.5">
          <dt className="text-xs text-caption">{label}</dt>
          <dd className="mt-0.5 text-xl font-semibold text-fg tabular-nums" data-testid={`stat-${key}`}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Stat tiles for the analyzed text. */
export function ResultsSummary({ stats }: { stats: TextStats }) {
  return <StatTiles tiles={TILES.map(({ key, label }) => ({ key, label, value: formatNumber(stats[key]) }))} />;
}

/** Character use per store field (fields mode): length against the limit and a status Badge. */
export function FieldUsage({ fields }: { fields: readonly FieldStat[] }) {
  return (
    <ul className="divide-y divide-stroke-subtle">
      {fields.map((f) => {
        const status = FIELD_STATUS[f.status];
        return (
          <li key={f.field} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm first:pt-0 last:pb-0">
            <span className="flex flex-wrap items-center gap-2 font-medium text-fg">
              {f.label}
              {!f.indexed && <Badge tone="gray">{NOT_INDEXED_LABEL}</Badge>}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-xs text-fg-3 tabular-nums">
                {formatNumber(f.length)} / {formatNumber(f.limit)}
              </span>
              <Badge tone={status.tone}>{status.label}</Badge>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
