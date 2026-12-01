// Keyword placement matrix (plan section 21): keywords x store fields, from the per-field counts /analyze returns.
import type { FieldCounts, FieldStat, KeywordDensityAnalyzeResponse } from '@/types/keywordDensity';
import { keywordKey } from './schema';

export const MATRIX_MAX_ROWS = 12;
/** Top phrases added after the target keywords: a few 2-word phrases, then 1-word ones. */
export const MATRIX_TWO_WORD_ROWS = 3;

export interface MatrixRow {
  keyword: string;
  /** A target keyword the user entered (always listed, even when missing). */
  target: boolean;
  counts: FieldCounts;
  /** In at least one field the store indexes for search. */
  indexed: boolean;
}

export interface PlacementMatrix {
  /** Fields with text: indexed fields first, each group in store order. */
  columns: FieldStat[];
  rows: MatrixRow[];
}

/** Target keywords first, then the top 2-word and 1-word phrases, up to `maxRows`, without repeats. */
export function placementMatrix(data: KeywordDensityAnalyzeResponse, maxRows = MATRIX_MAX_ROWS): PlacementMatrix {
  const filled = data.fields.filter((f) => f.length > 0);
  const columns = [...filled.filter((f) => f.indexed), ...filled.filter((f) => !f.indexed)];
  const indexedKeys = new Set(columns.filter((f) => f.indexed).map((f) => f.field));
  const seen = new Set<string>();
  const rows: MatrixRow[] = [];

  const add = (keyword: string, counts: FieldCounts, target: boolean) => {
    const key = keywordKey(keyword, data.language);
    if (seen.has(key) || rows.length >= maxRows) return;
    seen.add(key);
    const indexed = Object.entries(counts).some(([field, count]) => indexedKeys.has(field as FieldStat['field']) && (count ?? 0) > 0);
    rows.push({ keyword, target, counts, indexed });
  };

  data.targets.forEach((t) => add(t.keyword, t.fields, true));
  data.keywords['2'].slice(0, MATRIX_TWO_WORD_ROWS).forEach((k) => add(k.phrase, k.fields, false));
  data.keywords['1'].forEach((k) => add(k.phrase, k.fields, false));
  return { columns, rows };
}
