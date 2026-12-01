// Mock responses for POST /api/v1/keyword-density/analyze, shared by the Vitest and Playwright specs.
// Shaped exactly like the API contract; counts are plausible for the example texts, not engine output.
// Type-only imports, so Playwright can load this file without the "@/" path alias.
import type {
  AsoScore,
  FieldCounts,
  KeywordDensityAnalyzeResponse,
  KeywordStat,
  TargetKeywordStat,
  TargetStatus,
  WasteCheck,
} from '@/types/keywordDensity';

const round2 = (n: number) => Math.round(n * 100) / 100;

const stat = (phrase: string, count: number, totalWords: number, fields: FieldCounts = {}): KeywordStat => ({
  phrase,
  count,
  density: round2((count / totalWords) * 100),
  fields,
});

const target = (keyword: string, count: number, totalWords: number, status: TargetStatus, fields: FieldCounts = {}): TargetKeywordStat => ({
  keyword,
  count,
  density: round2((count / totalWords) * 100),
  fields,
  status,
});

const PLAY_TOTAL_WORDS = 132;

export const PLAY_SCORE: AsoScore = {
  version: '1',
  total: 78,
  earned: 78,
  checkedMax: 100,
  maxPoints: 100,
  primaryKeyword: 'habit tracker',
  items: [
    { id: 'titleKeyword', label: 'Main keyword in title', points: 25, max: 25, status: 'pass', message: '"habit tracker" is in the title.' },
    { id: 'shortDescriptionKeyword', label: 'Main keyword in short description', points: 0, max: 15, status: 'fail', message: '"habit tracker" is not in the short description.' },
    { id: 'fullDescriptionDensity', label: 'Main keyword density in full description', points: 20, max: 20, status: 'pass', message: '"habit tracker" is 2.61% of the full description, in the 1-3% range.' },
    { id: 'secondaryKeywords', label: 'Secondary keywords covered', points: 15, max: 15, status: 'pass', message: '2 of 2 secondary keywords are in the listing.' },
    { id: 'noStuffing', label: 'No keyword stuffing', points: 0, max: 10, status: 'fail', message: 'A keyword is used too often (over 5% of words).' },
    { id: 'characterUse', label: 'Character use', points: 10, max: 15, status: 'partial', message: 'Full description 640/4000 characters.' },
  ],
  fixes: [
    { item: 'shortDescriptionKeyword', priority: 'high', pointsLost: 15, message: 'Use "habit tracker" in the short description (80 characters, indexed by Google Play).' },
    { item: 'noStuffing', priority: 'medium', pointsLost: 10, message: 'Cut repeats of the over-used keyword (see the warnings).' },
    { item: 'characterUse', priority: 'low', pointsLost: 5, message: 'Use more of the space: full description to 2500+ characters.' },
  ],
};

export const APP_STORE_SCORE: AsoScore = {
  version: '1',
  total: 81,
  earned: 73,
  checkedMax: 90,
  maxPoints: 100,
  primaryKeyword: 'habit tracker',
  items: [
    { id: 'nameKeyword', label: 'Main keyword in app name', points: 30, max: 30, status: 'pass', message: '"habit tracker" is in the app name.' },
    { id: 'subtitleKeyword', label: 'Keyword in subtitle', points: 20, max: 20, status: 'pass', message: 'The subtitle has "routine".' },
    { id: 'keywordFieldUse', label: 'Keyword field use', points: 14, max: 15, status: 'partial', message: 'The keyword field uses 84 of 100 characters.' },
    { id: 'noDuplicates', label: 'No duplicate words', points: 0, max: 15, status: 'fail', message: '3 repeated words: goal, habit, streak.' },
    { id: 'screenshotKeywords', label: 'Keywords in screenshots 1-3', points: 0, max: 10, status: 'notChecked', message: 'Screenshot captions are checked by the App Screenshot Text Extractor.' },
    { id: 'nameSubtitleUse', label: 'App name and subtitle length', points: 10, max: 10, status: 'pass', message: 'Every field uses most of its space.' },
  ],
  fixes: [
    { item: 'noDuplicates', priority: 'high', pointsLost: 15, message: 'Remove repeated words (see the waste check) and use the space for new keywords.' },
    { item: 'keywordFieldUse', priority: 'low', pointsLost: 1, message: 'Fill the keyword field to 90+ of 100 characters with new keywords.' },
  ],
};

export const APP_STORE_WASTE: WasteCheck = {
  wastedChars: 19,
  keywordFieldChars: 84,
  issues: [
    { code: 'KEYWORD_IN_NAME', severity: 'medium', message: '"habit" is already in the app name. Apple indexes it from there, so it wastes keyword-field characters.', word: 'habit', wastedChars: 6 },
    { code: 'KEYWORD_IN_NAME', severity: 'medium', message: '"streak" is already in the subtitle. Apple indexes it from there, so it wastes keyword-field characters.', word: 'streak', wastedChars: 7 },
    { code: 'SPACE_AFTER_COMMA', severity: 'low', message: '6 spaces around commas. Apple splits on commas, so write "word1,word2" without spaces.', word: null, wastedChars: 6 },
  ],
};


export const PLAY_RESPONSE: KeywordDensityAnalyzeResponse = {
  language: 'en',
  store: 'play',
  mode: 'fields',
  stats: { totalWords: PLAY_TOTAL_WORDS, uniqueWords: 88, characters: 845, charactersNoSpaces: 712, sentences: 14, stopWordsRemoved: 41 },
  fields: [
    { field: 'title', label: 'Title', length: 28, limit: 30, status: 'near', indexed: true, words: 4 },
    { field: 'shortDescription', label: 'Short description', length: 79, limit: 80, status: 'near', indexed: true, words: 13 },
    { field: 'fullDescription', label: 'Full description', length: 640, limit: 4000, status: 'ok', indexed: true, words: 115 },
  ],
  keywords: {
    '1': [
      stat('habit', 9, PLAY_TOTAL_WORDS, { title: 1, shortDescription: 1, fullDescription: 7 }),
      stat('tracker', 4, PLAY_TOTAL_WORDS, { title: 1, fullDescription: 3 }),
      stat('daily', 4, PLAY_TOTAL_WORDS, { title: 1, shortDescription: 1, fullDescription: 2 }),
      stat('streak', 3, PLAY_TOTAL_WORDS, { shortDescription: 1, fullDescription: 2 }),
      stat('routine', 2, PLAY_TOTAL_WORDS, { fullDescription: 2 }),
      stat('planner', 2, PLAY_TOTAL_WORDS, { title: 1, fullDescription: 1 }),
      stat('reminder', 2, PLAY_TOTAL_WORDS, { shortDescription: 1, fullDescription: 1 }),
      stat('calendar', 1, PLAY_TOTAL_WORDS, { fullDescription: 1 }),
    ],
    '2': [
      stat('habit tracker', 4, PLAY_TOTAL_WORDS, { title: 1, fullDescription: 3 }),
      stat('daily goals', 2, PLAY_TOTAL_WORDS, { shortDescription: 1, fullDescription: 1 }),
      stat('daily planner', 2, PLAY_TOTAL_WORDS, { title: 1, fullDescription: 1 }),
      stat('morning routine', 1, PLAY_TOTAL_WORDS, { fullDescription: 1 }),
    ],
    '3': [
      stat('build good habits', 2, PLAY_TOTAL_WORDS, { shortDescription: 1, fullDescription: 1 }),
      stat('track any habit', 1, PLAY_TOTAL_WORDS, { fullDescription: 1 }),
    ],
  },
  targets: [
    target('habit tracker', 4, PLAY_TOTAL_WORDS, 'high', { title: 1, fullDescription: 3 }),
    target('daily planner', 2, PLAY_TOTAL_WORDS, 'ok', { title: 1, fullDescription: 1 }),
    target('morning routine', 1, PLAY_TOTAL_WORDS, 'low', { fullDescription: 1 }),
  ],
  warnings: [
    {
      code: 'KEYWORD_STUFFING',
      severity: 'high',
      message: '“habit” is 6.82% of all words. Above 5% can look like keyword stuffing.',
      keyword: 'habit',
    },
    {
      code: 'HIGH_DENSITY',
      severity: 'medium',
      message: '“habit tracker” is 3.03% of all words. Keep it between 1% and 3%.',
      keyword: 'habit tracker',
    },
    {
      code: 'TARGET_UNDERUSED',
      severity: 'medium',
      message: '“morning routine” is only 0.76% of all words. Aim for 1% to 3%.',
      keyword: 'morning routine',
    },
  ],
  score: PLAY_SCORE,
  wasteCheck: null,
};

const APP_STORE_TOTAL_WORDS = 96;

export const APP_STORE_RESPONSE: KeywordDensityAnalyzeResponse = {
  language: 'en',
  store: 'appStore',
  mode: 'fields',
  stats: { totalWords: APP_STORE_TOTAL_WORDS, uniqueWords: 70, characters: 702, charactersNoSpaces: 598, sentences: 11, stopWordsRemoved: 28 },
  fields: [
    { field: 'title', label: 'App name', length: 26, limit: 30, status: 'ok', indexed: true, words: 4 },
    { field: 'subtitle', label: 'Subtitle', length: 27, limit: 30, status: 'near', indexed: true, words: 4 },
    { field: 'keywordField', label: 'Keyword field', length: 84, limit: 100, status: 'ok', indexed: true, words: 12 },
    { field: 'promotionalText', label: 'Promotional text', length: 82, limit: 170, status: 'ok', indexed: false, words: 14 },
    { field: 'fullDescription', label: 'Description', length: 480, limit: 4000, status: 'ok', indexed: false, words: 62 },
  ],
  keywords: {
    '1': [
      stat('habit', 7, APP_STORE_TOTAL_WORDS, { title: 1, keywordField: 1, promotionalText: 1, fullDescription: 4 }),
      stat('streak', 4, APP_STORE_TOTAL_WORDS, { subtitle: 1, keywordField: 1, promotionalText: 1, fullDescription: 1 }),
      stat('routine', 3, APP_STORE_TOTAL_WORDS, { subtitle: 1, keywordField: 1, fullDescription: 1 }),
      stat('goal', 3, APP_STORE_TOTAL_WORDS, { title: 1, keywordField: 1, fullDescription: 1 }),
    ],
    '2': [stat('habit tracker', 3, APP_STORE_TOTAL_WORDS, { title: 1, fullDescription: 2 })],
    '3': [],
  },
  targets: [
    target('habit tracker', 3, APP_STORE_TOTAL_WORDS, 'ok', { title: 1, fullDescription: 2 }),
    target('routine', 3, APP_STORE_TOTAL_WORDS, 'ok', { subtitle: 1, keywordField: 1, fullDescription: 1 }),
    target('streak', 4, APP_STORE_TOTAL_WORDS, 'high', { subtitle: 1, keywordField: 1, promotionalText: 1, fullDescription: 1 }),
  ],
  warnings: [
    {
      code: 'FIELD_NOT_INDEXED',
      severity: 'low',
      message: 'Apple does not index the promotional text for search. Use it to convert visitors.',
      field: 'promotionalText',
    },
    {
      code: 'FIELD_NOT_INDEXED',
      severity: 'low',
      message: 'Apple does not index the description for search. Keywords here do not help ranking.',
      field: 'fullDescription',
    },
  ],
  score: APP_STORE_SCORE,
  wasteCheck: APP_STORE_WASTE,
};

const PASTE_TOTAL_WORDS = 110;

export const PASTE_RESPONSE: KeywordDensityAnalyzeResponse = {
  language: 'en',
  store: null,
  mode: 'paste',
  stats: { totalWords: PASTE_TOTAL_WORDS, uniqueWords: 76, characters: 590, charactersNoSpaces: 484, sentences: 12, stopWordsRemoved: 52 },
  fields: [],
  keywords: {
    '1': [stat('habit', 4, PASTE_TOTAL_WORDS), stat('routine', 3, PASTE_TOTAL_WORDS), stat('morning', 3, PASTE_TOTAL_WORDS), stat('day', 3, PASTE_TOTAL_WORDS)],
    '2': [stat('morning routine', 3, PASTE_TOTAL_WORDS), stat('habit tracker', 1, PASTE_TOTAL_WORDS)],
    '3': [stat('build a morning routine', 1, PASTE_TOTAL_WORDS)],
  },
  targets: [
    target('morning routine', 3, PASTE_TOTAL_WORDS, 'ok'),
    target('habit tracker', 1, PASTE_TOTAL_WORDS, 'low'),
  ],
  warnings: [
    {
      code: 'TARGET_UNDERUSED',
      severity: 'medium',
      message: '“habit tracker” is only 0.91% of all words. Aim for 1% to 3%.',
      keyword: 'habit tracker',
    },
  ],
  score: null,
  wasteCheck: null,
};

export const RATE_LIMITED_BODY = { error: { code: 'RATE_LIMITED', message: 'Too many requests' } } as const;
export const INTERNAL_ERROR_BODY = { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } } as const;
