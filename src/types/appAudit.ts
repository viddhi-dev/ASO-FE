// Request and response shapes of the Tool 1 app audit and competitor compare (plan section 21).
// Must match backend/app/schemas/app_audit.py exactly (JSON keys are camelCase); same type names as the models.
import type { AppSummary, StoreName } from './apps';
import type { FieldKey, KeywordDensityAnalyzeResponse, LanguageCode } from './keywordDensity';

/** POST /api/v1/keyword-density/app body. */
export interface AppAuditRequest {
  /** 1..500 characters: a store link, a numeric App Store ID, an iOS bundle ID or an Android package name. */
  input: string;
  /** Required when `input` is not a link. */
  store?: StoreName;
  /** ISO 3166-1 alpha-2; default "us". A country in the link wins. */
  country?: string;
  language?: LanguageCode;
  targetKeywords?: string[];
  /** App Store only: the private keyword field, typed by the user. */
  keywordField?: string;
}

export interface AuditedApp extends AppSummary {
  country: string;
  genre: string | null;
}

/** POST /api/v1/keyword-density/app response. */
export interface AppAuditResponse {
  app: AuditedApp;
  /** The listing text that was analyzed, by store field key. */
  fields: Partial<Record<FieldKey, string>>;
  /** App Store: false when the subtitle could not be read; null for Google Play. */
  subtitleFound: boolean | null;
  analysis: KeywordDensityAnalyzeResponse;
}

/** POST /api/v1/keyword-density/compare body. */
export interface CompareRequest {
  store: StoreName;
  country?: string;
  language?: LanguageCode;
  /** One keyword, usually the primary target. */
  keyword: string;
  /** Your listing, to find keyword gaps (store field keys as in /analyze). */
  fields?: Partial<Record<FieldKey, string>>;
  /** Your own app, left out of the top 5. */
  excludeAppId?: string;
}

export interface CompetitorPlacement {
  field: FieldKey;
  label: string;
  found: boolean;
}

export interface Competitor {
  /** 1-based position in the store search for the keyword. */
  rank: number;
  app: AppSummary;
  /** Indexed short fields: title + subtitle, or title + short description. */
  fields: Partial<Record<FieldKey, string>>;
  placement: CompetitorPlacement[];
  /** Times the keyword appears in the full description. */
  descriptionCount: number;
  /** ASO Text Score with the keyword as the primary keyword. */
  score: number;
  subtitleFound: boolean | null;
}

export interface KeywordGap {
  phrase: string;
  words: number;
  usedBy: number;
  appIds: string[];
}

/** POST /api/v1/keyword-density/compare response. */
export interface CompareResponse {
  keyword: string;
  store: StoreName;
  country: string;
  language: LanguageCode;
  competitors: Competitor[];
  /** Top apps left out because their listing could not be loaded. */
  skipped: number;
  /** Keywords at least 2 competitors use in short fields that you do not. */
  gaps: KeywordGap[];
}
