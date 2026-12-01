// Copy for the screenshot text extractor and its "Try an example" data. The sample app is made up.
// No runtime imports: Playwright specs load this file without the "@/" path alias.

/** Folder (under public/) with the sample screenshots made by scripts/generate-example-screenshots.mjs. */
export const EXAMPLE_SCREENSHOTS_PATH = '/examples/screenshots';

/** Sample screenshots, in order. Their exact text is in screenshots.json next to them. */
export const EXAMPLE_SCREENSHOT_FILES: readonly string[] = ['habit-tracker-1.jpg', 'habit-tracker-2.jpg', 'habit-tracker-3.jpg'];

/** Target keywords the example adds (one is on the screenshots, one is not, so both statuses show). */
export const EXAMPLE_TARGET_KEYWORDS: readonly string[] = ['habit tracker', 'daily routine', 'sleep sounds'];

/** "Try an example" in the Find app tab types this into the search box. */
export const EXAMPLE_APP_QUERY = 'habit tracker';

export const COPY = {
  findTab: 'Find app',
  uploadTab: 'Upload screenshots',
  searchLabel: 'App name or store link',
  searchPlaceholder: 'Search an app, or paste an App Store / Google Play link',
  searchHint: 'Type 2+ characters to search, or paste a store link, App Store ID or package name.',
  extract: 'Extract text',
  tryExample: 'Try an example',
  replaceUploadsPrompt: 'Replace your screenshots with the example screenshots?',
  dropzoneTitle: 'Drag and drop screenshots here',
  dropzoneHint: 'PNG, JPEG or WebP, up to 10 MB each, up to 10 files.',
  chooseFiles: 'Choose files',
  /** Under the OCR progress bar. Measured: 2-4 s per real store screenshot (10 Play screenshots took 33-35 s). */
  jobTimeHint: 'Reading takes about 2–4 seconds per screenshot.',
  indexingNote:
    'Apple is reported to read the caption text on App Store screenshots for search (not confirmed by Apple). Google Play does not index screenshot text, but captions still drive installs.',
} as const;
