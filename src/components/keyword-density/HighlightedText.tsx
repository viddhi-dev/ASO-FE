'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { findOccurrences, mergeRanges, splitByRanges, type TextPiece } from '@/lib/keyword-density/highlight';
import type { TextSegment } from '@/lib/keyword-density/segments';
import { Button } from '../ui';
import type { SelectedPhrase } from './DensityTable';
import { formatNumber } from './format';

const matches = (n: number) => `${formatNumber(n)} ${n === 1 ? 'match' : 'matches'}`;

/** True while the element's content is taller than its box (it scrolls). Re-checked when the box resizes. */
function useScrolls<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    // The observer also reports once right after observe(), which gives the first measurement.
    const observer = new ResizeObserver(() => setScrolls(element.scrollHeight > element.clientHeight + 1));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, scrolls] as const;
}

/**
 * One field's text. Only a box that scrolls is a focusable, named region: keyboard users need it to scroll.
 * The name differs from the form field's label, so "Full description" names one control only.
 */
function SegmentText({ segment, pieces, count, showCount }: { segment: TextSegment; pieces: readonly TextPiece[]; count: number; showCount: boolean }) {
  const [ref, scrolls] = useScrolls<HTMLDivElement>();
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-medium text-fg-3">
          {segment.label}
        </h4>
        {showCount && <span className="text-xs text-caption tabular-nums">{matches(count)}</span>}
      </div>
      <div
        ref={ref}
        data-testid={`highlight-${segment.key}`}
        {...(scrolls ? { role: 'region', 'aria-label': `Analyzed text: ${segment.label}`, tabIndex: 0 } : {})}
        className="mt-1 max-h-64 overflow-auto rounded-lg border border-stroke-subtle bg-page-alt px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-fg-2"
      >
        {pieces.map((piece, i) =>
          piece.marked ? (
            <mark key={i} className="rounded-sm bg-accent-soft text-accent-text">
              {piece.text}
            </mark>
          ) : (
            <Fragment key={i}>{piece.text}</Fragment>
          ),
        )}
      </div>
    </div>
  );
}

/** The analyzed text, field by field, with every exact occurrence of the selected phrase in <mark>. */
export function HighlightedText({
  segments,
  language,
  selected,
  onClear,
}: {
  segments: readonly TextSegment[];
  language: string;
  selected: SelectedPhrase | null;
  onClear: () => void;
}) {
  const phrase = selected?.phrase ?? null;
  const rendered = useMemo(
    () =>
      segments.map((segment) => {
        const ranges = phrase ? findOccurrences(segment.text, phrase, { commaIsBoundary: segment.commaIsBoundary, language }) : [];
        return { segment, count: ranges.length, pieces: splitByRanges(segment.text, mergeRanges(ranges)) };
      }),
    [segments, phrase, language],
  );
  const total = rendered.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-fg-2" data-testid="highlight-summary">
          {selected ? (
            <>
              <span className="font-medium text-fg">“{selected.phrase}”</span>: {matches(total)} in your text
            </>
          ) : (
            'Select a keyword in a table to highlight it here.'
          )}
        </p>
        {/* Always mounted: removing a focused button would drop keyboard focus to <body>. */}
        <Button variant="ghost" size="sm" icon={<X className="size-4" aria-hidden />} aria-disabled={!selected} onClick={onClear}>
          Clear highlight
        </Button>
      </div>
      {selected && total < selected.count && (
        <p className="text-xs text-caption">
          The count of {formatNumber(selected.count)} also includes other forms of the words, such as plurals. Only exact matches are highlighted.
        </p>
      )}
      {rendered.map(({ segment, count, pieces }) => (
        <SegmentText key={segment.key} segment={segment} pieces={pieces} count={count} showCount={Boolean(selected)} />
      ))}
    </div>
  );
}
