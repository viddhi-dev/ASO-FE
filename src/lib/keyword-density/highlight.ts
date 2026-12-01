// Finds where a keyword phrase occurs in the user's text, for <mark> highlighting.
// Follows the word and phrase rules of the backend engine (backend/app/engine/normalize.py and tokenize.py):
// the same normalization (normalize.ts); Unicode letters, combining marks (Hindi, Arabic) and digits are word
// characters; intra-word hyphens and apostrophes join words, and so do a dot or comma between digits ("4.8");
// a phrase never spans a sentence end (! ? and the Hindi and Arabic marks, a "." not followed by a letter or
// digit or followed by a capital letter, a line break) or a phrase separator (, ; : | bullets, en/em dashes,
// a spaced hyphen; a comma between digits stays in the number). The engine also lemmatizes, so "trackers"
// counts as "tracker" there but is not highlighted here; callers show that difference.
import { lowerText, prepareText } from './normalize';

export interface TextRange {
  /** UTF-16 offset into the original text (inclusive). */
  start: number;
  /** UTF-16 offset into the original text (exclusive). */
  end: number;
}

export interface FindOptions {
  /** App Store keyword field: every comma ends a phrase, even between digits ("1,000" is "1" and "000"). */
  commaIsBoundary?: boolean;
  /** Text language (lower-case rules: Turkish dotless i). Default "en". */
  language?: string;
}

const WORD = '\\p{L}\\p{M}\\p{N}';
// Curly apostrophes and U+2010 are unified to these two by prepareText, as in the engine.
const JOINERS = "'\\-";
// Sentence and phrase ends all become this character before matching (same length, so offsets stay valid).
const BOUNDARY = '\n';
// Always end a phrase: ! ? Devanagari danda and double danda, Arabic question mark, and every line break
// (CR, LF, NEL, line and paragraph separators). "." is handled in phraseRegExp and markBoundaries.
const SENTENCE_MARKS = '!?\\u{964}\\u{965}\\u{61F}\\n\\r\\u{85}\\u{2028}\\u{2029}';
// Phrase separators inside a sentence (engine: _PHRASE_MARKS): ; : | bullet, middle dot, triangular and
// hyphen bullets, bullet operator, Arabic semicolon and comma, figure/en/em dashes and the horizontal bar.
const PHRASE_MARKS = /[;:|\u{2022}\u{B7}\u{2023}\u{2043}\u{2219}\u{61B}\u{60C}\u{2012}\u{2013}\u{2014}\u{2015}]/gu;
// A hyphen run with whitespace on both sides ("habit - tracker"); "to-do" stays one word.
const SPACED_HYPHEN = /(?<=\s)-+(?=\s)/gu;
const COMMA_OUTSIDE_NUMBERS = /(?<!\p{N}),|,(?!\p{N})/gu;
const EVERY_COMMA = /,/gu;
const DOTS = /\.+/gu;
const CAPITAL_START = /^\p{Lu}/u;
const REGEX_SPECIAL = /[.*+?^${}()|[\]\\/]/g;

interface NormalizedText {
  text: string;
  /** For each UTF-16 unit of `text`: start / end offset of the original chunk it came from. */
  starts: number[];
  ends: number[];
  /** For each UTF-16 unit of `text`: its chunk started with a capital letter before lower-casing. */
  capital: boolean[];
}

/**
 * Normalized text, one base character (plus its combining marks) at a time, so every normalized offset maps
 * back to the original text even when normalization changes the length ("ﬁ" -> "fi", decomposed accents).
 */
function normalizeWithMap(source: string, language: string): NormalizedText {
  let text = '';
  const starts: number[] = [];
  const ends: number[] = [];
  const capital: boolean[] = [];
  for (const match of source.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    const start = match.index;
    const end = start + match[0].length;
    const prepared = prepareText(match[0]);
    const normalized = lowerText(prepared, language);
    const isCapital = CAPITAL_START.test(prepared);
    for (let i = 0; i < normalized.length; i++) {
      starts.push(start);
      ends.push(end);
      capital.push(isCapital);
    }
    text += normalized;
  }
  return { text, starts, ends, capital };
}

const toBoundary = (match: string) => BOUNDARY.repeat(match.length);

/** Turns every phrase separator into BOUNDARY, where the engine splits (same length, offsets unchanged). */
function markBoundaries({ text, capital }: NormalizedText, commaIsBoundary: boolean): string {
  return (
    text
      .replace(PHRASE_MARKS, toBoundary)
      .replace(SPACED_HYPHEN, toBoundary)
      .replace(commaIsBoundary ? EVERY_COMMA : COMMA_OUTSIDE_NUMBERS, toBoundary)
      // "habits.Build": a dot right before a capital letter ends the sentence.
      .replace(DOTS, (dots: string, offset: number) => (capital[offset + dots.length] ? toBoundary(dots) : dots))
  );
}

const normalizePhrase = (phrase: string, language: string) => lowerText(prepareText(phrase), language).trim();

function phraseRegExp(words: string[], commaIsBoundary: boolean): RegExp {
  // Between two words: a run of non-word characters without a sentence end, holding at least one character
  // that is not a joiner ("habit-tracker" is one word). Dots may only come last, right before the next word:
  // "example.com" keeps going, "end. Next" stops. The first non-joiner is matched right after the leading
  // joiners, so each gap matches in one way only (no backtracking blow-up on long whitespace runs).
  const gapChar = `[^${WORD}${SENTENCE_MARKS}.]`;
  const gapBreak = `[^${WORD}${SENTENCE_MARKS}.${JOINERS}]`;
  const gap = `(?:[${JOINERS}]*${gapBreak}${gapChar}*\\.*|${gapChar}*\\.+)`;
  // A dot (or, outside the keyword field, a comma) between digits joins them: "4" is not a word in "4.8".
  const digitJoiners = commaIsBoundary ? '.' : '.,';
  const startsWithDigit = (word: string) => /^\p{N}/u.test(word);
  const endsWithDigit = (word: string) => /\p{N}$/u.test(word);
  const body = words
    .map((word, i) => {
      const escaped = word.replace(REGEX_SPECIAL, '\\$&');
      if (i === 0) return escaped;
      // "1 000" must not match the single word "1,000".
      const joinsDigits = endsWithDigit(words[i - 1]) && startsWithDigit(word);
      return `${joinsDigits ? `(?![${digitJoiners}]\\p{N})` : ''}${gap}${escaped}`;
    })
    .join('');
  const before = `(?<![${WORD}])(?<![${WORD}][${JOINERS}])${startsWithDigit(words[0]) ? `(?<!\\p{N}[${digitJoiners}])` : ''}`;
  const after = `(?![${WORD}])(?![${JOINERS}][\\p{L}\\p{N}])${endsWithDigit(words.at(-1) ?? '') ? `(?![${digitJoiners}]\\p{N})` : ''}`;
  return new RegExp(`${before}${body}${after}`, 'gu');
}

/**
 * Every occurrence of `phrase` in `text`, case-insensitive and on word boundaries, in text order.
 * Overlapping occurrences are all returned ("la la" occurs twice in "la la la"), like the engine's n-gram
 * counts; use `mergeRanges` before rendering.
 */
export function findOccurrences(text: string, phrase: string, options: FindOptions = {}): TextRange[] {
  const language = options.language ?? 'en';
  const commaIsBoundary = options.commaIsBoundary ?? false;
  const words = normalizePhrase(phrase, language).split(/\s+/u).filter(Boolean);
  if (!words.length || !text) return [];
  const normalized = normalizeWithMap(text, language);
  const searchable = markBoundaries(normalized, commaIsBoundary);
  const re = phraseRegExp(words, commaIsBoundary);
  const ranges: TextRange[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(searchable)) !== null) {
    const first = match.index;
    const last = first + match[0].length - 1;
    ranges.push({ start: normalized.starts[first], end: normalized.ends[last] });
    // Step one code point, not past the match, so overlapping occurrences are found too.
    re.lastIndex = first + ((searchable.codePointAt(first) ?? 0) > 0xffff ? 2 : 1);
  }
  return ranges;
}

/** Sorted, non-overlapping ranges (overlapping ones are joined). */
export function mergeRanges(ranges: readonly TextRange[]): TextRange[] {
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: TextRange[] = [];
  for (const range of sorted) {
    const last = merged.at(-1);
    if (last && range.start < last.end) last.end = Math.max(last.end, range.end);
    else merged.push({ ...range });
  }
  return merged;
}

export interface TextPiece {
  text: string;
  marked: boolean;
}

/** Splits `text` into plain and marked pieces for rendering; `ranges` must come from `mergeRanges`. */
export function splitByRanges(text: string, ranges: readonly TextRange[]): TextPiece[] {
  const pieces: TextPiece[] = [];
  let cursor = 0;
  for (const { start, end } of ranges) {
    if (start > cursor) pieces.push({ text: text.slice(cursor, start), marked: false });
    pieces.push({ text: text.slice(start, end), marked: true });
    cursor = end;
  }
  if (cursor < text.length) pieces.push({ text: text.slice(cursor), marked: false });
  return pieces;
}
