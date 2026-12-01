'use client';

import { memo, useState } from 'react';
import { ChevronRight, ImageOff } from 'lucide-react';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import type { CaptionScore, CaptionScoreStatus, LineRole, ScreenshotLine, ScreenshotResult } from '@/types/screenshotText';
import { boxToPercent } from '@/lib/screenshot-text/boxes';
import { captionText, confidenceLevel, formatConfidence, type ConfidenceLevel } from '@/lib/screenshot-text/report';
import { Alert, Badge } from '../ui';
import { CopyButton } from './CopyButton';

/** Tallest the screenshot image gets in a card; wider-than-tall images fill the card width. */
const MAX_IMAGE_HEIGHT_REM = 28;

const CONFIDENCE: Readonly<Record<ConfidenceLevel, { tone: 'green' | 'amber' | 'red'; hint: string }>> = {
  high: { tone: 'green', hint: 'Read clearly' },
  medium: { tone: 'amber', hint: 'Mostly clear' },
  low: { tone: 'red', hint: 'Check the text by eye' },
};

const ROLE_LABELS: Readonly<Record<LineRole, string>> = { headline: 'Headline', subheadline: 'Subheadline', ui: 'UI text' };

type Highlight = { role: LineRole } | { line: number } | null;

const isActive = (highlight: Highlight, line: ScreenshotLine, index: number) =>
  highlight !== null && ('line' in highlight ? highlight.line === index : highlight.role === line.role);

export function ConfidenceBadge({ confidence }: { confidence: number | null }) {
  if (confidence === null) return <Badge tone="gray">No caption</Badge>;
  const level = CONFIDENCE[confidenceLevel(confidence)];
  return (
    <Badge tone={level.tone} title={level.hint}>
      {formatConfidence(confidence)} confidence
    </Badge>
  );
}

const SCORE_STATUS: Readonly<Record<CaptionScoreStatus, { label: string; cls: string }>> = {
  pass: { label: 'Passed', cls: 'text-emerald-700' },
  partial: { label: 'Partly passed', cls: 'text-amber-700' },
  fail: { label: 'Failed', cls: 'text-red-700' },
  notChecked: { label: 'Not checked', cls: 'text-caption' },
};

function CaptionScoreBadge({ score }: { score: CaptionScore }) {
  const tone = score.total >= 80 ? 'green' : score.total >= 50 ? 'amber' : 'red';
  return (
    <Badge tone={tone} title="Caption score: caption, short headline, readable size, keyword">
      Caption {score.total}/100
    </Badge>
  );
}

/** The caption score items (plan section 22.4), collapsed: points and what to change. */
function CaptionScoreDetails({ score, index }: { score: CaptionScore; index: number }) {
  return (
    <details className="group rounded-lg border border-stroke-subtle" data-testid={`caption-score-${index}`}>
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-sm font-medium text-fg-2 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden />
        Caption score {score.total}/100
      </summary>
      <ul className="space-y-1.5 px-3 pb-3" aria-label={`Caption score of screenshot ${index}`}>
        {score.items.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-3 text-sm">
            <span className="min-w-0">
              <span className="font-medium text-fg">{item.label}</span>
              <span className="block text-xs text-fg-3">{item.message}</span>
            </span>
            <span className={`shrink-0 text-xs tabular-nums ${SCORE_STATUS[item.status].cls}`} title={SCORE_STATUS[item.status].label}>
              {item.status === 'notChecked' ? '–' : `${item.points} / ${item.max}`}
              <span className="sr-only"> {SCORE_STATUS[item.status].label}</span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** The screenshot with one box per OCR line; boxes are in percent, so they follow the rendered size. */
function ScreenshotImage({ result, imageUrl, highlight }: { result: ScreenshotResult; imageUrl: string | null; highlight: Highlight }) {
  const [broken, setBroken] = useState(false);
  const { width, height, index } = result;
  const hasSize = width > 0 && height > 0;
  const style = hasSize ? { width: `min(100%, calc(${MAX_IMAGE_HEIGHT_REM}rem * ${width / height}))`, aspectRatio: `${width} / ${height}` } : undefined;

  if (!imageUrl || broken || !hasSize) {
    return (
      <div className="mx-auto grid aspect-[9/16] w-40 place-items-center rounded-lg border border-dashed border-stroke bg-surface-subtle text-center text-xs text-fg-3" style={style}>
        <span className="flex flex-col items-center gap-1 p-2">
          <ImageOff className="size-5" aria-hidden />
          Image not available
        </span>
      </div>
    );
  }
  return (
    <div className="relative mx-auto overflow-hidden rounded-lg border border-stroke-subtle bg-surface-subtle" style={style}>
      {/* Store images come from Apple / Google CDNs and uploads are local blob: URLs; next/image needs neither. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt={`Screenshot ${index}`}
        width={width}
        height={height}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="absolute inset-0 size-full object-fill"
      />
      <svg className="absolute inset-0 size-full" aria-hidden data-testid={`boxes-${index}`}>
        {result.lines.map((line, i) => {
          const box = boxToPercent(line.box, width, height);
          if (!box) return null;
          const active = isActive(highlight, line, i);
          return (
            <rect
              key={i}
              data-testid="line-box"
              data-line={i}
              data-active={active || undefined}
              x={`${box.left}%`}
              y={`${box.top}%`}
              width={`${box.width}%`}
              height={`${box.height}%`}
              rx={3}
              vectorEffect="non-scaling-stroke"
              strokeWidth={active ? 2.5 : 1.5}
              className={`transition-colors ${active ? 'fill-accent/25 stroke-accent' : line.role === 'ui' ? 'fill-transparent stroke-caption/50' : 'fill-transparent stroke-accent/60'}`}
            />
          );
        })}
      </svg>
    </div>
  );
}

/** Headline or subheadline: hovering or focusing it marks its lines on the image. */
function CaptionPart({
  role,
  text,
  index,
  onHighlight,
}: {
  role: 'headline' | 'subheadline';
  text: string;
  index: number;
  onHighlight: (highlight: Highlight) => void;
}) {
  const label = ROLE_LABELS[role];
  return (
    <div
      className="group flex items-start justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-page-alt focus-within:bg-page-alt"
      onMouseEnter={() => onHighlight({ role })}
      onMouseLeave={() => onHighlight(null)}
      onFocus={() => onHighlight({ role })}
      onBlur={() => onHighlight(null)}
      data-testid={`${role}-${index}`}
    >
      <div className="min-w-0">
        <p className="text-xs text-caption">{label}</p>
        {text ? <p className={`break-words text-fg ${role === 'headline' ? 'text-base font-semibold' : 'text-sm'}`}>{text}</p> : <p className="text-sm text-fg-3">None found</p>}
      </div>
      {text && <CopyButton text={text} label={`Copy ${label.toLowerCase()} of screenshot ${index}`} what={label} />}
    </div>
  );
}

/**
 * One screenshot's result: the image with the OCR boxes, headline, subheadline, other (UI) text in a collapsed
 * list, confidence and copy buttons. Hovering or focusing a text marks its box on the image.
 */
export const ScreenshotCard = memo(function ScreenshotCard({ result, imageUrl }: { result: ScreenshotResult; imageUrl: string | null }) {
  const [highlight, setHighlight] = useState<Highlight>(null);
  const titleId = `screenshot-${result.index}-title`;
  const uiLines = result.lines.map((line, i) => ({ line, i })).filter(({ line }) => line.role === 'ui');
  const caption = captionText(result);
  const copyLine = useCopyToClipboard('Line');

  return (
    <article aria-labelledby={titleId} className="flex min-w-0 flex-col gap-3 rounded-xl border border-stroke-subtle bg-white p-3 sm:p-4" data-testid={`screenshot-card-${result.index}`}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={titleId} className="text-sm font-medium text-fg">
          Screenshot {result.index}
        </h3>
        <div className="flex flex-wrap items-center gap-1.5">
          {result.captionScore && <CaptionScoreBadge score={result.captionScore} />}
          {result.status === 'failed' ? (
            <Badge tone="red">Failed</Badge>
          ) : result.textSource === 'ai' ? (
            <Badge tone="blue" title="OCR could not read the caption well, so the AI read it from the image">
              Read by AI
            </Badge>
          ) : (
            <ConfidenceBadge confidence={result.confidence} />
          )}
        </div>
      </header>

      <ScreenshotImage result={result} imageUrl={imageUrl} highlight={highlight} />

      {result.status === 'failed' ? (
        <Alert tone="error">{result.error?.message ?? 'This screenshot could not be read.'}</Alert>
      ) : (
        <>
          <div className="-mx-2 space-y-0.5">
            <CaptionPart role="headline" text={result.headline} index={result.index} onHighlight={setHighlight} />
            <CaptionPart role="subheadline" text={result.subheadline} index={result.index} onHighlight={setHighlight} />
          </div>
          {!caption && <p className="text-sm text-fg-3">No caption text found on this screenshot.</p>}
          {result.captionScore && <CaptionScoreDetails score={result.captionScore} index={result.index} />}

          <details className="group rounded-lg border border-stroke-subtle">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-sm font-medium text-fg-2 [&::-webkit-details-marker]:hidden">
              <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden />
              Other text ({uiLines.length} {uiLines.length === 1 ? 'line' : 'lines'})
            </summary>
            {uiLines.length ? (
              <ul className="space-y-0.5 px-1.5 pb-2" aria-label={`Other text on screenshot ${result.index}`}>
                {uiLines.map(({ line, i }) => (
                  <li key={i}>
                    <button
                      type="button"
                      onMouseEnter={() => setHighlight({ line: i })}
                      onMouseLeave={() => setHighlight(null)}
                      onFocus={() => setHighlight({ line: i })}
                      onBlur={() => setHighlight(null)}
                      onClick={() => void copyLine(line.text)}
                      aria-label={`Copy "${line.text}" (${formatConfidence(line.confidence)} confidence)`}
                      title="Copy this line"
                      className="flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left text-sm text-fg-2 hover:bg-page-alt"
                      data-testid="ui-line"
                    >
                      <span className="min-w-0 break-words">{line.text}</span>
                      <span className="shrink-0 text-xs text-caption tabular-nums">{formatConfidence(line.confidence)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-3 pb-2 text-sm text-fg-3">No other text.</p>
            )}
          </details>

          <div className="mt-auto flex justify-end border-t border-stroke-subtle pt-3">
            <CopyButton text={caption} label={`Copy caption of screenshot ${result.index}`} what="Caption" variant="secondary">
              Copy caption
            </CopyButton>
          </div>
        </>
      )}
    </article>
  );
});
