'use client';

import { useId } from 'react';
import type { FieldKey, KeywordStat, NgramSize } from '@/types/keywordDensity';
import { DensityTable, type FieldColumn, type SelectedPhrase } from './DensityTable';
import { SegmentedTabs, tabId, tabPanelId, type TabItem } from './SegmentedTabs';
import { formatNumber } from './format';

const SIZES: readonly NgramSize[] = ['1', '2', '3'];
const NAMES: Readonly<Record<NgramSize, string>> = { '1': '1 word', '2': '2 words', '3': '3 words' };
/** Adjective form for captions and messages: "2-word keywords". */
const ADJECTIVES: Readonly<Record<NgramSize, string>> = { '1': '1-word', '2': '2-word', '3': '3-word' };

/**
 * 1 / 2 / 3-word tabs over one DensityTable (its search and sort stay when switching tabs). `K` is the key of the
 * per-field counts (store fields in Tool 1, screenshot1..10 in Tool 2). Without `onSelect` rows are not selectable.
 */
export function NgramTabs<K extends string = FieldKey>({
  keywords,
  value,
  onChange,
  fieldColumns,
  selected = null,
  language,
  onSelect,
  emptyMessage,
}: {
  keywords: Readonly<Record<NgramSize, readonly KeywordStat<K>[]>>;
  value: NgramSize;
  onChange: (size: NgramSize) => void;
  fieldColumns: readonly FieldColumn<K>[];
  selected?: string | null;
  language: string;
  onSelect?: (phrase: SelectedPhrase | null) => void;
  /** Overrides the empty-table advice (Tool 1 suggests more text or keeping stop words). */
  emptyMessage?: string;
}) {
  const idPrefix = useId();
  const items: TabItem<NgramSize>[] = SIZES.map((n) => ({
    value: n,
    label: (
      <>
        {NAMES[n]}
        <span className="rounded-full bg-surface-subtle px-1.5 text-xs text-fg-3 tabular-nums">{formatNumber(keywords[n].length)}</span>
      </>
    ),
  }));

  return (
    <div className="min-w-0 space-y-4">
      <SegmentedTabs label="Phrase length" idPrefix={idPrefix} items={items} value={value} onChange={onChange} className="w-fit max-w-full" />
      <div role="tabpanel" id={tabPanelId(idPrefix, value)} aria-labelledby={tabId(idPrefix, value)}>
        <DensityTable<K>
          rows={keywords[value]}
          caption={`${ADJECTIVES[value]} keywords by density`}
          fieldColumns={fieldColumns}
          selected={selected}
          language={language}
          onSelect={onSelect}
          emptyTitle={`No ${ADJECTIVES[value]} phrases found`}
          emptyMessage={emptyMessage}
        />
      </div>
    </div>
  );
}
