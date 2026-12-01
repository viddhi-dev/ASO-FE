import { describe, expect, it } from 'vitest';
import { findOccurrences, mergeRanges, splitByRanges, type TextRange } from './highlight';

/** The original substrings the ranges point at. */
const found = (text: string, ranges: TextRange[]) => ranges.map(({ start, end }) => text.slice(start, end));

describe('findOccurrences', () => {
  it('matches case-insensitively and returns offsets into the original text', () => {
    const text = 'Habit Tracker app. The best HABIT tracker!';
    const ranges = findOccurrences(text, 'habit tracker');

    expect(ranges).toEqual([
      { start: 0, end: 13 },
      { start: 28, end: 41 },
    ]);
    expect(found(text, ranges)).toEqual(['Habit Tracker', 'HABIT tracker']);
  });

  it('only matches whole words', () => {
    expect(findOccurrences('trackers tracked retracker', 'tracker')).toEqual([]);
    expect(found('my tracker, your tracker.', findOccurrences('my tracker, your tracker.', 'tracker'))).toEqual(['tracker', 'tracker']);
  });

  it('treats intra-word hyphens and apostrophes as part of the word', () => {
    expect(findOccurrences('a habit-tracker app', 'tracker')).toEqual([]);
    expect(findOccurrences('a habit-tracker app', 'habit tracker')).toEqual([]);
    expect(found('a habit-tracker app', findOccurrences('a habit-tracker app', 'habit-tracker'))).toEqual(['habit-tracker']);
    expect(findOccurrences("don't stop", 'don')).toEqual([]);
  });

  it('treats straight and curly apostrophes as the same character', () => {
    const text = 'Don’t break the chain. Don\'t give up.';
    expect(found(text, findOccurrences(text, "don't"))).toEqual(['Don’t', "Don't"]);
  });

  it('allows spaces and other punctuation between words but not a sentence end or line break', () => {
    expect(found('habit  tracker', findOccurrences('habit  tracker', 'habit tracker'))).toEqual(['habit  tracker']);
    expect(found('habit "tracker"', findOccurrences('habit "tracker"', 'habit tracker'))).toEqual(['habit "tracker']);
    expect(findOccurrences('Build a habit. Tracker included', 'habit tracker')).toEqual([]);
    expect(findOccurrences('Track every habit!\ntracker', 'habit tracker')).toEqual([]);
    expect(findOccurrences('habit?tracker', 'habit tracker')).toEqual([]);
  });

  it('ends phrases at the separators the engine splits on', () => {
    for (const separator of [', ', ': ', '; ', ' | ', ' • ', ' · ', ' - ', ' – ', ' — ', '—', '：']) {
      expect(findOccurrences(`habit${separator}tracker`, 'habit tracker'), JSON.stringify(separator)).toEqual([]);
    }
    expect(found('to-do list', findOccurrences('to-do list', 'to-do list'))).toEqual(['to-do list']);
    expect(found('habit -tracker', findOccurrences('habit -tracker', 'habit tracker'))).toEqual(['habit -tracker']);
    expect(found('Habit Tracker: Daily', findOccurrences('Habit Tracker: Daily', 'habit tracker'))).toEqual(['Habit Tracker']);
  });

  it('ends a sentence at a dot right before a capital letter', () => {
    expect(findOccurrences('Track habits.Build routines', 'habits build')).toEqual([]);
    expect(found('Track habits.Build routines', findOccurrences('Track habits.Build routines', 'build routines'))).toEqual(['Build routines']);
  });

  it('applies the engine clean-up for trademark signs, Turkish i, Arabic tatweel and harakat', () => {
    expect(found('Habit Tracker™ – Routine', findOccurrences('Habit Tracker™ – Routine', 'habit tracker'))).toEqual(['Habit Tracker']);
    expect(findOccurrences('Calm™ app', 'calm')).toHaveLength(1);
    const turkish = 'İngilizce öğren. ingilizce kelime İNGİLİZCE IŞIK ışık';
    expect(found(turkish, findOccurrences(turkish, 'ingilizce', { language: 'tr' }))).toEqual(['İngilizce', 'ingilizce', 'İNGİLİZCE']);
    expect(found(turkish, findOccurrences(turkish, 'ışık', { language: 'tr' }))).toEqual(['IŞIK', 'ışık']);
    expect(findOccurrences(turkish, 'ışık', { language: 'en' })).toHaveLength(1); // "IŞIK" is "işik" outside Turkish
    expect(findOccurrences('تـتـبع تتبع', 'تتبع', { language: 'ar' })).toHaveLength(2);
    expect(findOccurrences('كِتاب كتاب', 'كتاب', { language: 'ar' })).toHaveLength(2);
  });

  it('stays fast on long gaps that never reach the next word (no catastrophic backtracking)', () => {
    const start = performance.now();
    expect(findOccurrences(`a${' '.repeat(19_998)}c`, 'a b')).toEqual([]);
    expect(findOccurrences(`a${' -'.repeat(5_000)}c`, 'a b c')).toEqual([]);
    expect(performance.now() - start).toBeLessThan(500);
  });

  it('ends phrases at Hindi and Arabic sentence marks and Unicode line breaks, like the engine', () => {
    expect(findOccurrences('अच्छा खेल है। अच्छा। खेल', 'अच्छा खेल')).toHaveLength(1);
    expect(findOccurrences('अच्छा खेल है॥ अच्छा॥ खेल', 'अच्छा खेल')).toHaveLength(1);
    expect(findOccurrences('النوم العميق مفيد. النوم؟ العميق', 'النوم العميق')).toHaveLength(1);
    expect(findOccurrences('sleep sounds sleep sounds sleep\u0085sounds', 'sleep sounds')).toEqual([]);
  });

  it('ends a phrase at a dot only when no letter or digit follows it', () => {
    expect(found('visit example.com now', findOccurrences('visit example.com now', 'example com'))).toEqual(['example.com']);
    expect(findOccurrences('the end. Com', 'end com')).toEqual([]);
    expect(findOccurrences('the end.. com', 'end com')).toEqual([]);
  });

  it('keeps numbers joined by a dot or comma as one word, except commas in the keyword field', () => {
    expect(findOccurrences('rated 4.8 stars', '4')).toEqual([]);
    expect(findOccurrences('rated 4.8 stars', '8 stars')).toEqual([]);
    expect(findOccurrences('1,000 downloads', '1 000')).toEqual([]);
    expect(found('1,000 downloads and 1 000 fans', findOccurrences('1,000 downloads and 1 000 fans', '1 000'))).toEqual(['1 000']);
    expect(found('rated 4.8 stars', findOccurrences('rated 4.8 stars', '4.8 stars'))).toEqual(['4.8 stars']);
    expect(found('1,000,app', findOccurrences('1,000,app', '1', { commaIsBoundary: true }))).toEqual(['1']);
    expect(findOccurrences('app 2.5,app', '2', { commaIsBoundary: true })).toEqual([]);
  });

  it('applies the engine clean-up: U+2010 hyphen, modifier apostrophe, zero-width characters, keycaps', () => {
    expect(findOccurrences('habit‐tracker', 'tracker')).toEqual([]);
    expect(found('habit‐tracker', findOccurrences('habit‐tracker', 'habit-tracker'))).toEqual(['habit‐tracker']);
    expect(found('Donʼt stop', findOccurrences('Donʼt stop', "don't stop"))).toEqual(['Donʼt stop']);
    expect(found('sleep​tracker', findOccurrences('sleep​tracker', 'sleep tracker'))).toEqual(['sleep​tracker']);
    expect(found('sle‍ep app', findOccurrences('sle‍ep app', 'sleep'))).toEqual(['sle‍ep']);
    expect(findOccurrences('1️⃣ app', '1 app')).toEqual([]);
  });

  it('can treat commas as boundaries (App Store keyword field)', () => {
    expect(findOccurrences('النوم،العميق', 'النوم العميق', { commaIsBoundary: true })).toEqual([]);
    expect(findOccurrences('habit,tracker,goal', 'habit tracker', { commaIsBoundary: true })).toEqual([]);
    expect(findOccurrences('habit,tracker,goal', 'habit tracker')).toEqual([]); // commas end phrases everywhere
    expect(found('1,000 app', findOccurrences('1,000 app', '1,000 app'))).toEqual(['1,000 app']);
    expect(findOccurrences('1,000 app', '000 app', { commaIsBoundary: true })).toHaveLength(1);
    expect(found('habit,self care,goal', findOccurrences('habit,self care,goal', 'self care', { commaIsBoundary: true }))).toEqual(['self care']);
  });

  it('returns overlapping occurrences, like n-gram counts', () => {
    expect(findOccurrences('la la la', 'la la')).toEqual([
      { start: 0, end: 5 },
      { start: 3, end: 8 },
    ]);
  });

  it('handles Hindi words with combining vowel signs', () => {
    const text = 'यह खेल अच्छा है। खेलना भी अच्छा है। नया खेल';
    const ranges = findOccurrences(text, 'खेल');

    expect(found(text, ranges)).toEqual(['खेल', 'खेल']);
    expect(ranges[0]).toEqual({ start: 3, end: 6 });
    expect(found(text, findOccurrences(text, 'अच्छा है'))).toEqual(['अच्छा है', 'अच्छा है']);
  });

  it('handles Arabic, accented Latin and decomposed (NFD) text', () => {
    expect(findOccurrences('تطبيق رائع للعادات، تطبيق مجاني', 'تطبيق')).toHaveLength(2);

    const decomposed = 'Música gratis. MÚSICA';
    const ranges = findOccurrences(decomposed, 'música');
    expect(found(decomposed, ranges)).toEqual(['Música', 'MÚSICA']);
  });

  it('keeps offsets right after emoji (surrogate pairs) and NFKC-expanding characters', () => {
    const text = '🔥 habit 🔥 habit';
    expect(found(text, findOccurrences(text, 'habit'))).toEqual(['habit', 'habit']);
    expect(findOccurrences(text, 'habit')[0]).toEqual({ start: 3, end: 8 });
    // "ﬁ" (one character) normalizes to "fi".
    expect(found('ﬁtness app', findOccurrences('ﬁtness app', 'fitness'))).toEqual(['ﬁtness']);
  });

  it('matches numbers as words and escapes regex characters in the phrase', () => {
    expect(found('Top 10 apps of 2026', findOccurrences('Top 10 apps of 2026', '10 apps'))).toEqual(['10 apps']);
    expect(() => findOccurrences('what (is) this?', '(is)')).not.toThrow();
    expect(findOccurrences('a+b a+b', 'a+b')).toHaveLength(2);
  });

  it('returns nothing for an empty phrase or text', () => {
    expect(findOccurrences('habit tracker', '   ')).toEqual([]);
    expect(findOccurrences('', 'habit')).toEqual([]);
  });
});

describe('mergeRanges', () => {
  it('sorts and joins overlapping ranges, keeps separate ones', () => {
    expect(
      mergeRanges([
        { start: 10, end: 12 },
        { start: 0, end: 5 },
        { start: 3, end: 8 },
      ]),
    ).toEqual([
      { start: 0, end: 8 },
      { start: 10, end: 12 },
    ]);
  });

  it('does not mutate its input', () => {
    const input = [
      { start: 0, end: 5 },
      { start: 3, end: 8 },
    ];
    mergeRanges(input);
    expect(input[0]).toEqual({ start: 0, end: 5 });
  });
});

describe('splitByRanges', () => {
  it('splits text into plain and marked pieces', () => {
    const text = 'a habit tracker app';
    expect(splitByRanges(text, [{ start: 2, end: 15 }])).toEqual([
      { text: 'a ', marked: false },
      { text: 'habit tracker', marked: true },
      { text: ' app', marked: false },
    ]);
    expect(splitByRanges('habit', [{ start: 0, end: 5 }])).toEqual([{ text: 'habit', marked: true }]);
    expect(splitByRanges('plain', [])).toEqual([{ text: 'plain', marked: false }]);
  });
});
