// Form schema (zod) for the keyword density tool and the mapping from form values to the API request.
// Mirrors the backend limits for fast feedback; the backend still validates everything.
import { z } from 'zod';
import type { KeywordDensityAnalyzeRequest } from '@/types/keywordDensity';
import { normalizeText } from './normalize';
import { codePointLength, LANGUAGE_CODES, LIMITS, MAX_TARGET_KEYWORD_CHARS, STORE_FIELDS } from './stores';

const formatCount = (n: number) => n.toLocaleString('en-US');

export const VALIDATION_MESSAGES = {
  fieldsRequired: 'Enter text in at least one field.',
  fieldTooLong: `Must be ${formatCount(LIMITS.maxFieldChars)} characters or fewer.`,
  textRequired: 'Paste some text to analyze.',
  textTooLong: `Text must be ${formatCount(LIMITS.maxPasteChars)} characters or fewer.`,
  tooManyTargets: `Add up to ${LIMITS.maxTargets} target keywords.`,
  targetTooLong: `Each target keyword must be ${MAX_TARGET_KEYWORD_CHARS} characters or fewer.`,
} as const;

/** Trims and collapses inner whitespace: "  habit   tracker " -> "habit tracker". */
export const cleanKeyword = (keyword: string) => keyword.trim().replace(/\s+/gu, ' ');

/**
 * Case-insensitive identity of a keyword: chips, and matching a target to a table row. Same normalization as the
 * engine (Turkish i rules with `language`); JS has no casefold, so rare cases like "Straße" / "STRASSE" stay two
 * chips here and the backend drops the second one.
 */
export const keywordKey = (keyword: string, language = 'en') => cleanKeyword(normalizeText(keyword, language));

export const keywordDensityFormSchema = z
  .object({
    mode: z.enum(['fields', 'paste']),
    store: z.enum(['play', 'appStore']),
    language: z.enum(LANGUAGE_CODES),
    fields: z.object({
      title: z.string(),
      subtitle: z.string(),
      shortDescription: z.string(),
      keywordField: z.string(),
      promotionalText: z.string(),
      fullDescription: z.string(),
    }),
    text: z.string(),
    targetKeywords: z
      .array(z.string().refine((k) => codePointLength(cleanKeyword(k)) <= MAX_TARGET_KEYWORD_CHARS, VALIDATION_MESSAGES.targetTooLong))
      .max(LIMITS.maxTargets, VALIDATION_MESSAGES.tooManyTargets),
    removeStopWords: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.mode === 'paste') {
      if (!values.text.trim()) ctx.addIssue({ code: 'custom', path: ['text'], message: VALIDATION_MESSAGES.textRequired });
      else if (codePointLength(values.text) > LIMITS.maxPasteChars) {
        ctx.addIssue({ code: 'custom', path: ['text'], message: VALIDATION_MESSAGES.textTooLong });
      }
      return;
    }
    // Only the selected store's fields are sent, so only they are checked.
    const keys = STORE_FIELDS[values.store].map((f) => f.field);
    if (!keys.some((key) => values.fields[key].trim())) {
      // Reported on the first field so it gets aria-invalid, the message and focus.
      ctx.addIssue({ code: 'custom', path: ['fields', keys[0]], message: VALIDATION_MESSAGES.fieldsRequired });
      return;
    }
    for (const key of keys) {
      if (codePointLength(values.fields[key]) > LIMITS.maxFieldChars) {
        ctx.addIssue({ code: 'custom', path: ['fields', key], message: VALIDATION_MESSAGES.fieldTooLong });
      }
    }
  });

export type KeywordDensityFormValues = z.infer<typeof keywordDensityFormSchema>;

export const EMPTY_FIELDS: KeywordDensityFormValues['fields'] = {
  title: '',
  subtitle: '',
  shortDescription: '',
  keywordField: '',
  promotionalText: '',
  fullDescription: '',
};

export const DEFAULT_FORM_VALUES: KeywordDensityFormValues = {
  mode: 'fields',
  store: 'play',
  language: 'en',
  fields: EMPTY_FIELDS,
  text: '',
  targetKeywords: [],
  removeStopWords: true,
};

/** Builds the API body: only the selected store's fields (other keys are a 422), targets only when given. */
export function toAnalyzeRequest(values: KeywordDensityFormValues): KeywordDensityAnalyzeRequest {
  const targets = values.targetKeywords.map(cleanKeyword).filter(Boolean);
  const base = {
    language: values.language,
    ...(targets.length ? { targetKeywords: targets } : {}),
    options: { removeStopWords: values.removeStopWords },
  };
  if (values.mode === 'paste') return { mode: 'paste', text: values.text, ...base };
  const { title, subtitle, shortDescription, keywordField, promotionalText, fullDescription } = values.fields;
  if (values.store === 'play') return { mode: 'fields', store: 'play', fields: { title, shortDescription, fullDescription }, ...base };
  return { mode: 'fields', store: 'appStore', fields: { title, subtitle, keywordField, promotionalText, fullDescription }, ...base };
}
