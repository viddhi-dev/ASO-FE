import { describe, expect, it } from 'vitest';
import { charLength, codePointLength, fieldStatus, LANGUAGE_CODES, STORE_FIELDS } from './stores';

describe('fieldStatus', () => {
  it.each([
    [0, 30, 'empty'],
    [1, 30, 'ok'],
    [26, 30, 'ok'],
    [27, 30, 'near'], // 90% of 30
    [30, 30, 'near'],
    [31, 30, 'over'],
    [3600, 4000, 'near'],
    [3599, 4000, 'ok'],
  ] as const)('%i of %i characters is %s', (length, limit, status) => {
    expect(fieldStatus(length, limit)).toBe(status);
  });
});

describe('charLength', () => {
  it('counts code points after NFC, like the stores', () => {
    expect(charLength('habit')).toBe(5);
    expect(charLength('🔥🔥')).toBe(2); // 4 UTF-16 units
    expect(charLength('Música')).toBe(6); // decomposed "ú" composes to one character
    expect(codePointLength('Música')).toBe(7);
  });
});

describe('charLength trimming', () => {
  it('ignores leading and trailing spaces, which the stores trim', () => {
    expect(charLength('  Calm  ')).toBe(4);
    expect(charLength('   ')).toBe(0);
    expect(charLength('Sleep app')).toBe(9);
  });
});

describe('store constants', () => {
  it('lists the contract fields in store order', () => {
    expect(STORE_FIELDS.play.map((f) => f.field)).toEqual(['title', 'shortDescription', 'fullDescription']);
    expect(STORE_FIELDS.appStore.map((f) => f.field)).toEqual(['title', 'subtitle', 'keywordField', 'promotionalText', 'fullDescription']);
    expect(STORE_FIELDS.appStore.filter((f) => !f.indexed).map((f) => f.field)).toEqual(['promotionalText', 'fullDescription']);
  });

  it('supports the Phase 1 languages only (no CJK yet)', () => {
    expect(LANGUAGE_CODES).toEqual(['en', 'es', 'pt', 'fr', 'de', 'it', 'nl', 'ru', 'tr', 'id', 'hi', 'ar']);
  });
});
