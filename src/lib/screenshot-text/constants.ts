// Input rules of the screenshot text extractor: OCR languages, upload limits and devices per store.
// Mirrors GET /api/v1/screenshots/config; an @live e2e test (e2e/screenshot-text.spec.ts) checks they match.
// Type-only imports keep this file loadable from the Playwright specs (no runtime path alias needed).
import type { Device, StoreName } from '@/types/apps';
import type { ScreenshotConfigResponse, ScreenshotLanguageOption, ScreenshotLimits } from '@/types/screenshotText';

/** Languages the OCR reads (backend app/ocr/languages.py), in the order the config lists them. */
export const OCR_LANGUAGES: readonly ScreenshotLanguageOption[] = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'nl', name: 'Dutch' },
  { code: 'tr', name: 'Turkish' },
  { code: 'id', name: 'Indonesian' },
  { code: 'ru', name: 'Russian' },
  { code: 'hi', name: 'Hindi' },
  { code: 'ar', name: 'Arabic' },
];

export const DEFAULT_OCR_LANGUAGE = 'en';

const MIB = 1024 * 1024;

/** Upload caps the API enforces: up to 10 files, 10 MiB each, each side 200..8000 px. */
export const SCREENSHOT_LIMITS: Readonly<ScreenshotLimits> = { maxFiles: 10, maxFileBytes: 10 * MIB, minSidePx: 200, maxSidePx: 8000 };

/** Screenshot sets per store, in the order the UI lists them. */
export const STORE_DEVICES: Readonly<Record<StoreName, readonly Device[]>> = { appStore: ['iphone', 'ipad'], play: ['android'] };

/** The whole GET /screenshots/config body, for the @live equality check. */
export const SCREENSHOT_CONFIG: ScreenshotConfigResponse = {
  languages: [...OCR_LANGUAGES],
  limits: { ...SCREENSHOT_LIMITS },
  devices: { appStore: [...STORE_DEVICES.appStore], play: [...STORE_DEVICES.play] },
};

/** The decompression-bomb guard of the API: images above this many pixels are refused. */
export const MAX_IMAGE_PIXELS = 40_000_000;

/** Image types the API accepts (checked there by magic bytes). */
export const ACCEPTED_IMAGE_TYPES: Readonly<Record<string, readonly string[]>> = {
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
};

export const STORE_LABELS: Readonly<Record<StoreName, string>> = { appStore: 'App Store', play: 'Google Play' };

/** App Store first: most screenshot-text questions are about Apple's reported caption indexing. */
export const STORES: readonly StoreName[] = ['appStore', 'play'];

export const DEVICE_LABELS: Readonly<Record<Device, string>> = { iphone: 'iPhone', ipad: 'iPad', android: 'Android phone' };

export const DEFAULT_COUNTRY = 'us';
export const DEFAULT_STORE_LANG = 'en';

/** Search starts at this many characters (the API's minimum). */
export const MIN_SEARCH_CHARS = 2;
export const MAX_SEARCH_CHARS = 100;
export const SEARCH_DEBOUNCE_MS = 300;
export const SEARCH_LIMIT = 8;

/** Uploads that run at the same time; the rest wait in the queue. */
export const MAX_PARALLEL_UPLOADS = 3;

/** Job polling: one status call per second while queued or running, and a hard stop after two minutes. */
export const JOB_POLL_INTERVAL_MS = 1000;
export const JOB_POLL_TIMEOUT_MS = 120_000;

/** Line confidence below this reads as "check by eye" (the API's LOW_CONFIDENCE threshold). */
export const LOW_CONFIDENCE = 0.8;
/** At or above this a line reads as clearly recognized. */
export const HIGH_CONFIDENCE = 0.9;
