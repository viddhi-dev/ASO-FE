// Keyword Coverage Map (plan section 22.5): the placement matrix rows against the listing fields AND every
// screenshot caption, built from the /analyze response and a Tool 2 screenshot report.
import type { KeywordDensityAnalyzeResponse } from '@/types/keywordDensity';
import type { ScreenshotFieldKey, ScreenshotReport } from '@/types/screenshotText';
import { MATRIX_MAX_ROWS, placementMatrix, type MatrixRow, type PlacementMatrix } from './matrix';
import { keywordKey } from './schema';

/** Server caption limit for the score (MAX_CAPTION_CHARS). */
export const MAX_CAPTION_CHARS = 500;

export interface CoverageRow extends MatrixRow {
  /** Screenshot index (1-based) -> times the keyword is in its caption; missing = not in it. */
  shots: Record<number, number>;
}

export interface CoverageMap {
  fields: PlacementMatrix['columns'];
  /** Indexes of the screenshots that were read, in order. */
  screenshots: number[];
  rows: CoverageRow[];
}

/** Captions in store order for the score: one string per screenshot, "" for a failed one. */
export function screenshotCaptions(report: ScreenshotReport): string[] {
  const last = Math.max(0, ...report.screenshots.map((s) => s.index));
  const byIndex = new Map(report.screenshots.map((s) => [s.index, s.status === 'done' ? s.caption : '']));
  return Array.from({ length: last }, (_, i) => (byIndex.get(i + 1) ?? '').slice(0, MAX_CAPTION_CHARS));
}

const screenshotIndex = (field: string) => Number(field.replace('screenshot', ''));

export function coverageMap(data: KeywordDensityAnalyzeResponse, report: ScreenshotReport, maxRows = MATRIX_MAX_ROWS): CoverageMap {
  const matrix = placementMatrix(data, maxRows);
  const key = (phrase: string) => keywordKey(phrase, data.language);

  // Caption phrase counts per screenshot, by keyword key (the tables already group plurals on the server).
  const captionCounts = new Map<string, Partial<Record<ScreenshotFieldKey, number>>>();
  for (const size of ['1', '2', '3'] as const) {
    for (const stat of report.keywords[size]) captionCounts.set(key(stat.phrase), stat.fields);
  }
  // Target keywords: the server matched them by lemma, so their screenshot list is exact.
  const targetShots = new Map(report.targets.map((t) => [key(t.keyword), t.screenshots]));

  const rows = matrix.rows.map<CoverageRow>((row) => {
    const rowKey = key(row.keyword);
    const counts = captionCounts.get(rowKey) ?? {};
    const shots: Record<number, number> = {};
    const fromTargets = targetShots.get(rowKey);
    if (fromTargets) {
      for (const index of fromTargets) shots[index] = counts[`screenshot${index}` as ScreenshotFieldKey] ?? 1;
    } else {
      for (const [field, count] of Object.entries(counts)) if (count) shots[screenshotIndex(field)] = count;
    }
    return { ...row, shots };
  });

  return {
    fields: matrix.columns,
    screenshots: report.screenshots.filter((s) => s.status === 'done').map((s) => s.index),
    rows,
  };
}
