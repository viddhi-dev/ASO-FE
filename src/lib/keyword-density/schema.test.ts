import { describe, expect, it } from 'vitest';
import { STORE_FIELDS } from './stores';
import { cleanKeyword, DEFAULT_FORM_VALUES, keywordDensityFormSchema, keywordKey, toAnalyzeRequest, VALIDATION_MESSAGES, type KeywordDensityFormValues } from './schema';

const values = (overrides: Partial<KeywordDensityFormValues>): KeywordDensityFormValues => ({ ...DEFAULT_FORM_VALUES, ...overrides });
const issues = (v: KeywordDensityFormValues) => {
  const result = keywordDensityFormSchema.safeParse(v);
  return result.success ? [] : result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
};

describe('keywordDensityFormSchema', () => {
  it('needs at least one non-empty field of the selected store', () => {
    expect(issues(values({}))).toEqual([{ path: 'fields.title', message: VALIDATION_MESSAGES.fieldsRequired }]);
    expect(issues(values({ fields: { ...DEFAULT_FORM_VALUES.fields, title: '   ' } }))).toHaveLength(1);
    // A subtitle does not count for Play, which has no subtitle field.
    expect(issues(values({ fields: { ...DEFAULT_FORM_VALUES.fields, subtitle: 'Routine planner' } }))).toHaveLength(1);
    expect(issues(values({ store: 'appStore', fields: { ...DEFAULT_FORM_VALUES.fields, subtitle: 'Routine planner' } }))).toEqual([]);
  });

  it('caps each field at 10,000 characters', () => {
    const fields = { ...DEFAULT_FORM_VALUES.fields, title: 'ok', fullDescription: 'a'.repeat(10_001) };
    expect(issues(values({ fields }))).toEqual([{ path: 'fields.fullDescription', message: VALIDATION_MESSAGES.fieldTooLong }]);
    expect(issues(values({ fields: { ...fields, fullDescription: 'a'.repeat(10_000) } }))).toEqual([]);
  });

  it('needs 1 to 20,000 characters of text in paste mode', () => {
    expect(issues(values({ mode: 'paste' }))).toEqual([{ path: 'text', message: VALIDATION_MESSAGES.textRequired }]);
    expect(issues(values({ mode: 'paste', text: 'a'.repeat(20_001) }))).toEqual([{ path: 'text', message: VALIDATION_MESSAGES.textTooLong }]);
    expect(issues(values({ mode: 'paste', text: 'Some text' }))).toEqual([]);
  });

  it('caps target keywords at 10 items of 50 characters', () => {
    const base = values({ mode: 'paste', text: 'text' });
    expect(issues({ ...base, targetKeywords: Array.from({ length: 11 }, (_, i) => `k${i}`) })).toEqual([
      { path: 'targetKeywords', message: VALIDATION_MESSAGES.tooManyTargets },
    ]);
    expect(issues({ ...base, targetKeywords: ['a'.repeat(51)] })).toEqual([{ path: 'targetKeywords.0', message: VALIDATION_MESSAGES.targetTooLong }]);
  });

  it('shows the limits in the messages', () => {
    expect(VALIDATION_MESSAGES.fieldTooLong).toBe('Must be 10,000 characters or fewer.');
    expect(VALIDATION_MESSAGES.textTooLong).toBe('Text must be 20,000 characters or fewer.');
  });
});

describe('toAnalyzeRequest', () => {
  const fields = { title: 'T', subtitle: 'S', shortDescription: 'SD', keywordField: 'k1,k2', promotionalText: 'P', fullDescription: 'F' };

  it('sends only the Play Store fields', () => {
    const request = toAnalyzeRequest(values({ fields }));
    expect(request).toEqual({
      mode: 'fields',
      store: 'play',
      language: 'en',
      fields: { title: 'T', shortDescription: 'SD', fullDescription: 'F' },
      options: { removeStopWords: true },
    });
    expect(Object.keys(request.mode === 'fields' ? request.fields : {})).toEqual(STORE_FIELDS.play.map((f) => f.field));
  });

  it('sends only the App Store fields', () => {
    const request = toAnalyzeRequest(values({ store: 'appStore', fields, language: 'de', removeStopWords: false }));
    expect(request).toEqual({
      mode: 'fields',
      store: 'appStore',
      language: 'de',
      fields: { title: 'T', subtitle: 'S', keywordField: 'k1,k2', promotionalText: 'P', fullDescription: 'F' },
      options: { removeStopWords: false },
    });
  });

  it('sends text without a store in paste mode, and cleaned target keywords when there are any', () => {
    expect(toAnalyzeRequest(values({ mode: 'paste', text: 'Hello', fields, targetKeywords: ['  habit   tracker ', 'goal'] }))).toEqual({
      mode: 'paste',
      text: 'Hello',
      language: 'en',
      targetKeywords: ['habit tracker', 'goal'],
      options: { removeStopWords: true },
    });
  });
});

describe('keyword helpers', () => {
  it('cleans whitespace and compares case-insensitively', () => {
    expect(cleanKeyword('  habit \t tracker ')).toBe('habit tracker');
    expect(keywordKey('Habit  TRACKER')).toBe(keywordKey('habit tracker'));
  });

  it('normalizes keys like the engine, with the language case rules', () => {
    const upper = 'I\u{15E}IK'; // Turkish "IŞIK"
    const lower = '\u{131}\u{15F}\u{131}k'; // "ışık", with dotless i
    expect(keywordKey(upper, 'tr')).toBe(keywordKey(lower, 'tr'));
    expect(keywordKey(upper, 'en')).not.toBe(keywordKey(lower, 'en'));
    expect(keywordKey('Tracker\u{2122}')).toBe('tracker');
  });
});
