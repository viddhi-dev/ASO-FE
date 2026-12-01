// Store field limits, languages and input caps for the keyword density tool.
// Mirrors GET /api/v1/keyword-density/config; an @live e2e test (e2e/keyword-density.spec.ts) checks they match.
// Type-only imports keep this file loadable from the Playwright specs (no runtime path alias needed).
import type {
  FieldKey,
  FieldStatus,
  InputLimits,
  LanguageCode,
  LanguageOption,
  Store,
  StoreFieldSpec,
} from '@/types/keywordDensity';

/** Fields per store, in store order, with the store's character limit and whether search indexes the field. */
export const STORE_FIELDS: Readonly<Record<Store, readonly StoreFieldSpec[]>> = {
  play: [
    { field: 'title', label: 'Title', limit: 30, indexed: true },
    { field: 'shortDescription', label: 'Short description', limit: 80, indexed: true },
    { field: 'fullDescription', label: 'Full description', limit: 4000, indexed: true },
  ],
  appStore: [
    { field: 'title', label: 'App name', limit: 30, indexed: true },
    { field: 'subtitle', label: 'Subtitle', limit: 30, indexed: true },
    { field: 'keywordField', label: 'Keyword field', limit: 100, indexed: true },
    { field: 'promotionalText', label: 'Promotional text', limit: 170, indexed: false },
    { field: 'fullDescription', label: 'Description', limit: 4000, indexed: false },
  ],
};

export const STORES: readonly Store[] = ['play', 'appStore'];

export const STORE_LABELS: Readonly<Record<Store, string>> = { play: 'Play Store', appStore: 'App Store' };

/** Every field key the form can hold (union of both stores). */
export const ALL_FIELD_KEYS: readonly FieldKey[] = ['title', 'subtitle', 'shortDescription', 'keywordField', 'promotionalText', 'fullDescription'];

export const LANGUAGES: readonly LanguageOption[] = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'nl', name: 'Dutch' },
  { code: 'ru', name: 'Russian' },
  { code: 'tr', name: 'Turkish' },
  { code: 'id', name: 'Indonesian' },
  { code: 'hi', name: 'Hindi' },
  { code: 'ar', name: 'Arabic' },
];

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code) as [LanguageCode, ...LanguageCode[]];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

/**
 * Server-side caps (the backend validates the same numbers), and the word count below which the engine does not
 * judge density: under 50 words a single repeat swings density by several percent, so no stuffing is flagged.
 */
export const LIMITS: Readonly<InputLimits> = { maxTargets: 10, maxPasteChars: 20_000, maxFieldChars: 10_000, minWordsForDensityCheck: 50 };

/** A target keyword is 1..50 characters after trim. */
export const MAX_TARGET_KEYWORD_CHARS = 50;

/** "near" starts at 90% of a field's limit. */
export const NEAR_LIMIT_RATIO = 0.9;

/** Length as the store counts it: Unicode code points after NFC (an emoji is 1, not 2), leading and trailing spaces trimmed. */
export const charLength = (text: string): number => [...text.trim().normalize('NFC')].length;

/** Raw code point count, the unit the backend's max-length checks use. */
export const codePointLength = (text: string): number => [...text].length;

/** Same rule as the backend: empty = 0, over = above the limit, near = at least 90% of it. */
export function fieldStatus(length: number, limit: number): FieldStatus {
  if (length === 0) return 'empty';
  if (length > limit) return 'over';
  if (length >= limit * NEAR_LIMIT_RATIO) return 'near';
  return 'ok';
}
