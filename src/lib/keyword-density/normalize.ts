// Text normalization shared by highlighting, chip keys and selection matching.
// Mirrors backend/app/engine/normalize.py: trademark signs become spaces before NFKC (it would spell the trade
// mark sign as "TM", glued to the word), NFKC, keycap emoji lose their digit, emoji glue, invisible joiners and
// the Arabic tatweel disappear, a zero width space separates words, typographic apostrophes and U+2010 become
// ' and -, then lower case with Turkish dotted/dotless i rules. Arabic harakat are dropped too: the engine
// ignores them in its matching keys (fold()), so a word with and without short vowels is one keyword.

// Trade mark, service mark, registered and copyright signs.
const BEFORE_NFKC = /[\u{2122}\u{2120}\u{AE}\u{A9}]/gu;
// Digit, optional VS16, combining enclosing keycap.
const KEYCAP = /[0-9#*]\u{FE0F}?\u{20E3}/gu;
// ZWNJ, ZWJ, word joiner, BOM, keycap mark, Arabic tatweel, variation selectors, tag characters.
const REMOVED = /[\u{200C}\u{200D}\u{2060}\u{FEFF}\u{20E3}\u{640}\u{FE00}-\u{FE0F}\u{E0020}-\u{E007F}\u{E0100}-\u{E01EF}]/gu;
// Zero width space -> space; U+2010 hyphen -> "-"; curly and modifier apostrophes -> "'".
const REPLACED: Readonly<Record<string, string>> = { '\u{200B}': ' ', '\u{2010}': '-', '\u{2018}': "'", '\u{2019}': "'", '\u{2BC}': "'" };
const REPLACED_RE = /[\u{200B}\u{2010}\u{2018}\u{2019}\u{2BC}]/gu;
// Arabic harakat (short vowels, tanwin, shadda, sukun, ...) and the superscript alef.
const ARABIC_DIACRITICS = /[\u{64B}-\u{65F}\u{670}]/gu;
const DOTTED_CAPITAL_I = /\u{130}/gu;
const DOTLESS_SMALL_I = '\u{131}';
const TURKIC_LANGUAGES: ReadonlySet<string> = new Set(['tr', 'az']);

/** NFKC and clean-up, case kept (the engine's prepare_text): a capital after "." ends a sentence. */
export const prepareText = (text: string): string =>
  text
    .replace(BEFORE_NFKC, ' ')
    .normalize('NFKC')
    .replace(KEYCAP, ' ')
    .replace(REMOVED, '')
    .replace(REPLACED_RE, (char) => REPLACED[char] ?? char);

/** Lower case with the language's rules for "I" (U+0130 -> "i"; Turkish "I" -> dotless i), harakat dropped. */
export function lowerText(text: string, language: string = 'en'): string {
  const dotted = text.replace(DOTTED_CAPITAL_I, 'i');
  const turkic = TURKIC_LANGUAGES.has(language) ? dotted.replace(/I/gu, DOTLESS_SMALL_I) : dotted;
  return turkic.toLowerCase().replace(ARABIC_DIACRITICS, '');
}

/** prepareText + lowerText: the form keywords are compared in. */
export const normalizeText = (text: string, language: string = 'en'): string => lowerText(prepareText(text), language);
