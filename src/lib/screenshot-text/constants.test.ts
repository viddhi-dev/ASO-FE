import { describe, expect, it } from 'vitest';
import { DEFAULT_OCR_LANGUAGE, OCR_LANGUAGES, SCREENSHOT_CONFIG, SCREENSHOT_LIMITS, STORE_DEVICES } from './constants';

// The @live e2e test compares SCREENSHOT_CONFIG with GET /api/v1/screenshots/config; these tests pin the shape.
describe('screenshot text constants', () => {
  it('lists the 12 OCR languages of the API, in its order (no CJK yet)', () => {
    expect(OCR_LANGUAGES.map((l) => l.code)).toEqual(['en', 'es', 'pt', 'fr', 'de', 'it', 'nl', 'tr', 'id', 'ru', 'hi', 'ar']);
    expect(OCR_LANGUAGES.find((l) => l.code === 'hi')?.name).toBe('Hindi');
    expect(OCR_LANGUAGES.map((l) => l.code)).not.toContain('ja');
    expect(OCR_LANGUAGES.map((l) => l.code)).toContain(DEFAULT_OCR_LANGUAGE);
  });

  it('mirrors the upload limits and devices per store', () => {
    expect(SCREENSHOT_LIMITS).toEqual({ maxFiles: 10, maxFileBytes: 10_485_760, minSidePx: 200, maxSidePx: 8000 });
    expect(STORE_DEVICES).toEqual({ appStore: ['iphone', 'ipad'], play: ['android'] });
  });

  it('builds the whole config body from the same constants', () => {
    expect(SCREENSHOT_CONFIG).toEqual({
      languages: [...OCR_LANGUAGES],
      limits: { ...SCREENSHOT_LIMITS },
      devices: { appStore: ['iphone', 'ipad'], play: ['android'] },
    });
  });
});
