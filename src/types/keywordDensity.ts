// Request and response shapes of the keyword density API (/api/v1/keyword-density/*).
// Must match the backend Pydantic models exactly (JSON keys are camelCase). Each type has the same name as its
// model in backend/app/schemas/keyword_density.py; the per-store request variants exist only on this side.

export type Store = 'play' | 'appStore';
export type AnalyzeMode = 'fields' | 'paste';

export type PlayFieldKey = 'title' | 'shortDescription' | 'fullDescription';
export type AppStoreFieldKey = 'title' | 'subtitle' | 'keywordField' | 'promotionalText' | 'fullDescription';
export type FieldKey = PlayFieldKey | AppStoreFieldKey;

/** ISO 639-1 codes the Phase 1 engine supports (whitespace-tokenizable languages). */
export type LanguageCode = 'en' | 'es' | 'pt' | 'fr' | 'de' | 'it' | 'nl' | 'ru' | 'tr' | 'id' | 'hi' | 'ar';

export type FieldStatus = 'empty' | 'ok' | 'near' | 'over';
export type NgramSize = '1' | '2' | '3';
export type TargetStatus = 'missing' | 'low' | 'ok' | 'high' | 'stuffing';
export type WarningSeverity = 'high' | 'medium' | 'low';
export type WarningCode =
  | 'KEYWORD_STUFFING'
  | 'HIGH_DENSITY'
  | 'TARGET_MISSING'
  | 'TARGET_UNDERUSED'
  | 'FIELD_OVER_LIMIT'
  | 'FIELD_EMPTY'
  | 'FIELD_NOT_INDEXED';

export interface AnalyzeOptions {
  /** Default true. */
  removeStopWords?: boolean;
  /** 1..10, default 1. */
  minCount?: number;
}

interface KeywordDensityAnalyzeRequestBase {
  /** Default "en". */
  language?: LanguageCode;
  /** 0..10 items, each 1..50 characters after trim. */
  targetKeywords?: string[];
  options?: AnalyzeOptions;
}

export interface KeywordDensityPlayFieldsRequest extends KeywordDensityAnalyzeRequestBase {
  mode: 'fields';
  store: 'play';
  fields: Partial<Record<PlayFieldKey, string>>;
  /** Screenshot captions in store order (≤ 10, each ≤ 500 chars). Play scoring ignores them. */
  screenshotCaptions?: string[];
}

export interface KeywordDensityAppStoreFieldsRequest extends KeywordDensityAnalyzeRequestBase {
  mode: 'fields';
  store: 'appStore';
  fields: Partial<Record<AppStoreFieldKey, string>>;
  /** Screenshot captions in store order: the score checks "Keywords in screenshots 1-3" (score version "2"). */
  screenshotCaptions?: string[];
}

export interface KeywordDensityPasteRequest extends KeywordDensityAnalyzeRequestBase {
  mode: 'paste';
  /** Optional in paste mode; only echoed back. */
  store?: Store;
  /** 1..20,000 characters. */
  text: string;
}

/** POST /api/v1/keyword-density/analyze body. */
export type KeywordDensityAnalyzeRequest = KeywordDensityPlayFieldsRequest | KeywordDensityAppStoreFieldsRequest | KeywordDensityPasteRequest;

export interface TextStats {
  /** Every token, stop words included. */
  totalWords: number;
  uniqueWords: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  stopWordsRemoved: number;
}

/** Character use of one store field (fields mode only). */
export interface FieldStat {
  field: FieldKey;
  label: string;
  /** Unicode code points after NFC. */
  length: number;
  limit: number;
  status: FieldStatus;
  /** False for App Store fields Apple does not index for search. */
  indexed: boolean;
  words: number;
}

/** Per-field counts; {} in paste mode. */
export type FieldCounts = Partial<Record<FieldKey, number>>;

/**
 * `K` = keys of the per-field counts: store fields here; the screenshot report reuses the model with
 * "screenshot1".."screenshot10" (types/screenshotText.ts).
 */
export interface KeywordStat<K extends string = FieldKey> {
  /** Most frequent surface form of the (lemmatized) phrase. */
  phrase: string;
  count: number;
  /** Percent of totalWords, rounded to 2 decimals. */
  density: number;
  fields: Partial<Record<K, number>>;
}

export interface TargetKeywordStat {
  keyword: string;
  count: number;
  density: number;
  fields: FieldCounts;
  status: TargetStatus;
}

export interface DensityWarning {
  code: WarningCode;
  severity: WarningSeverity;
  message: string;
  keyword?: string;
  field?: FieldKey;
}

/** 1-, 2- and 3-word phrases. Each list is sorted by count desc, then phrase asc, and capped at 200. */
export type KeywordTables<K extends string = FieldKey> = Record<NgramSize, KeywordStat<K>[]>;

export type ScoreStatus = 'pass' | 'partial' | 'fail' | 'notChecked';

/** One ASO Text Score item (plan section 4.3). */
export interface ScoreItem {
  id: string;
  label: string;
  /** 1 decimal; 0 when not checked. */
  points: number;
  max: number;
  status: ScoreStatus;
  message: string;
}

export interface ScoreFix {
  /** ScoreItem.id */
  item: string;
  priority: WarningSeverity;
  /** 0 for a fix that only asks for missing input. */
  pointsLost: number;
  message: string;
}

/** ASO Text Score 0-100 of a store listing (fields mode only). */
export interface AsoScore {
  /** Rules version; changes when weights change. */
  version: string;
  /** earned / checkedMax * 100, rounded. */
  total: number;
  earned: number;
  /** Max points of the items that could be checked. */
  checkedMax: number;
  maxPoints: number;
  /** The first target keyword, or null without targets. */
  primaryKeyword: string | null;
  items: ScoreItem[];
  /** High priority first, then by points lost. */
  fixes: ScoreFix[];
}

export type WasteCode =
  | 'KEYWORD_IN_NAME'
  | 'KEYWORD_REPEATED'
  | 'PLURAL_REPEATED'
  | 'SPACE_AFTER_COMMA'
  | 'STOP_WORD_IN_KEYWORDS'
  | 'NAME_SUBTITLE_DUPLICATE';

export interface WasteIssue {
  code: WasteCode;
  severity: WarningSeverity;
  message: string;
  word: string | null;
  wastedChars: number;
}

/** App Store waste check (App Store fields mode only). */
export interface WasteCheck {
  wastedChars: number;
  keywordFieldChars: number;
  issues: WasteIssue[];
}

/** POST /api/v1/keyword-density/analyze response. */
export interface KeywordDensityAnalyzeResponse {
  language: LanguageCode;
  store: Store | null;
  mode: AnalyzeMode;
  stats: TextStats;
  /** Store order; [] in paste mode. */
  fields: FieldStat[];
  keywords: KeywordTables;
  targets: TargetKeywordStat[];
  warnings: DensityWarning[];
  /** Fields mode only. */
  score: AsoScore | null;
  /** App Store fields mode only. */
  wasteCheck: WasteCheck | null;
}

export interface StoreFieldSpec {
  field: FieldKey;
  label: string;
  limit: number;
  indexed: boolean;
}

export interface LanguageOption {
  code: LanguageCode;
  name: string;
}

export interface InputLimits {
  maxTargets: number;
  maxPasteChars: number;
  maxFieldChars: number;
  /** Below this many words the engine does not judge density (no stuffing or high-density warnings). */
  minWordsForDensityCheck: number;
}

/** GET /api/v1/keyword-density/config response. */
export interface KeywordDensityConfigResponse {
  stores: Record<Store, StoreFieldSpec[]>;
  languages: LanguageOption[];
  limits: InputLimits;
}
