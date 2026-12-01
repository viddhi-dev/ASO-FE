// The analyzed text as labelled segments (one per non-empty field, or the pasted text) for highlighting.
import type { FieldKey, KeywordDensityAnalyzeRequest } from '@/types/keywordDensity';
import { STORE_FIELDS } from './stores';

export interface TextSegment {
  key: string;
  label: string;
  text: string;
  /** Commas end a phrase here (App Store keyword field), as in the engine. */
  commaIsBoundary?: boolean;
}

export const PASTE_SEGMENT_LABEL = 'Pasted text';

export function textSegments(request: KeywordDensityAnalyzeRequest): TextSegment[] {
  if (request.mode === 'paste') return [{ key: 'text', label: PASTE_SEGMENT_LABEL, text: request.text }];
  const values: Partial<Record<FieldKey, string>> = request.fields;
  return STORE_FIELDS[request.store]
    .filter((f) => values[f.field]?.trim())
    .map((f) => ({ key: f.field, label: f.label, text: values[f.field] ?? '', commaIsBoundary: f.field === 'keywordField' }));
}
