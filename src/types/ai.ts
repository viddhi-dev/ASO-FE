// Types for the AI endpoints (plan sections 22.1 and 22.2). camelCase, as the API sends them.
import type { StoreName } from './apps';
import type { DensityWarning, FieldKey, LanguageCode, TargetKeywordStat } from './keywordDensity';

/** GET /api/v1/ai/status. AI controls are shown only when on (decision 21). */
export interface AiStatusResponse {
  rewrite: boolean;
  visionFallback: boolean;
}

/** Fields the AI may rewrite. Play: short + full description; App Store: subtitle + description. */
export type RewriteField = 'shortDescription' | 'fullDescription' | 'subtitle';

/** POST /api/v1/ai/rewrite body. */
export interface RewriteRequest {
  store: StoreName;
  language: LanguageCode;
  field: RewriteField;
  text: string;
  /** 1-10; the first is the main keyword. */
  targetKeywords: string[];
  /** The other listing fields, for facts and tone. */
  context?: Partial<Record<FieldKey, string>>;
}

export interface RewriteResponse {
  field: RewriteField;
  text: string;
  length: number;
  limit: number;
  /** Target keywords in the whole listing with the new text. */
  targets: TargetKeywordStat[];
  /** Density warnings for the new text in its field. */
  warnings: DensityWarning[];
}
