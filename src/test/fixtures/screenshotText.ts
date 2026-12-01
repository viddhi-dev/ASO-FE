// Mock responses for the screenshot text extractor API (/api/v1/apps/*, /api/v1/screenshots/*), shared by the
// Vitest and Playwright specs. Shaped exactly like the API contract; the text matches the example screenshots.
// Type-only imports, so Playwright can load this file without the "@/" path alias.
import type { AppDetails, AppSummary } from '@/types/apps';
import type {
  ScreenshotJobCreatedResponse,
  ScreenshotJobResponse,
  ScreenshotLine,
  ScreenshotReport,
  ScreenshotResult,
  ScreenshotUploadResponse,
} from '@/types/screenshotText';

export const IMAGE_WIDTH = 1290;
export const IMAGE_HEIGHT = 2796;

/** Store image URLs in the mocks; e2e specs answer them with a local sample image. */
export const STORE_IMAGE_HOST = 'https://is1-ssl.mzstatic.com';
const storeImage = (name: string) => `${STORE_IMAGE_HOST}/image/thumb/example/${name}/1290x2796bb.jpg`;

export const APP_STORE_APP: AppSummary = {
  store: 'appStore',
  appId: '1234567890',
  title: 'Habit Garden: Daily Tracker',
  developer: 'Example Apps Ltd',
  iconUrl: `${STORE_IMAGE_HOST}/image/thumb/example/icon/100x100bb.jpg`,
  rating: 4.7,
  ratingCount: 12840,
  url: 'https://apps.apple.com/us/app/habit-garden-daily-tracker/id1234567890',
};

export const PLAY_APP: AppSummary = {
  store: 'play',
  appId: 'com.example.habitgarden',
  title: 'Habit Garden',
  developer: 'Example Apps Ltd',
  iconUrl: 'https://play-lh.googleusercontent.com/example-icon=w100-h100',
  rating: 4.5,
  ratingCount: 3021,
  url: 'https://play.google.com/store/apps/details?id=com.example.habitgarden',
};

export const SEARCH_RESPONSE = { results: [APP_STORE_APP, { ...APP_STORE_APP, appId: '1234567891', title: 'Streak Notes', url: 'https://apps.apple.com/us/app/streak-notes/id1234567891' }] };

export const APP_DETAILS: AppDetails = {
  ...APP_STORE_APP,
  country: 'us',
  screenshots: {
    iphone: [storeImage('1'), storeImage('2'), storeImage('3')],
    ipad: [storeImage('ipad-1')],
    android: [],
  },
  shortDescription: null,
  description: 'Build better habits with a simple habit tracker.',
  genre: 'Health & Fitness',
};

export const PLAY_DETAILS: AppDetails = {
  ...PLAY_APP,
  country: 'us',
  screenshots: { iphone: [], ipad: [], android: [storeImage('a1'), storeImage('a2')] },
  shortDescription: 'Habit tracker for your daily routine',
  description: 'Build better habits.',
  genre: 'Productivity',
};

export const UPLOAD_RESPONSE = (index: number): ScreenshotUploadResponse => ({
  uploadId: `00000000-0000-4000-8000-00000000000${index}`,
  width: IMAGE_WIDTH,
  height: IMAGE_HEIGHT,
  bytes: 92_000,
  contentType: 'image/jpeg',
});

export const JOB_ID = '11111111-1111-4111-8111-111111111111';

export const JOB_CREATED: ScreenshotJobCreatedResponse = { jobId: JOB_ID, status: 'queued', total: 3 };

const line = (text: string, role: ScreenshotLine['role'], box: ScreenshotLine['box'], confidence = 0.97): ScreenshotLine => ({ text, confidence, box, role });

const result = (index: number, headline: string, subheadline: string, ui: string[], extra: Partial<ScreenshotResult> = {}): ScreenshotResult => ({
  index,
  status: 'done',
  sourceUrl: storeImage(String(index)),
  uploadId: null,
  width: IMAGE_WIDTH,
  height: IMAGE_HEIGHT,
  headline,
  subheadline,
  caption: `${headline} ${subheadline}`.trim(),
  uiText: ui,
  lines: [
    line(headline, 'headline', [150, 220, 990, 110], 0.98),
    line(subheadline, 'subheadline', [180, 370, 930, 75], 0.95),
    ...ui.map((text, i) => line(text, 'ui', [290, 760 + i * 150, 500, 50], 0.9)),
  ],
  confidence: 0.965,
  ...extra,
});

export const REPORT: ScreenshotReport = {
  source: 'app',
  app: APP_STORE_APP,
  device: 'iphone',
  country: 'us',
  language: 'en',
  screenshots: [
    result(1, 'Build better habits', 'Track your daily routine in one tap', ['Today', 'Drink water']),
    result(2, 'See your streaks grow', 'Weekly charts show your progress', ['This week', '12 days'], { confidence: 0.74 }),
    {
      ...result(3, '', '', []),
      status: 'failed',
      error: { code: 'IMAGE_DOWNLOAD_FAILED', message: 'The store image could not be downloaded.' },
      lines: [],
      caption: '',
      confidence: null,
    },
  ],
  stats: { screenshots: 3, processed: 2, failed: 1, withCaption: 2, captionWords: 22, averageConfidence: 0.86 },
  keywords: {
    '1': [
      { phrase: 'habit', count: 1, density: 4.55, fields: { screenshot1: 1 } },
      { phrase: 'streak', count: 1, density: 4.55, fields: { screenshot2: 1 } },
      { phrase: 'daily', count: 1, density: 4.55, fields: { screenshot1: 1 } },
      { phrase: 'progress', count: 1, density: 4.55, fields: { screenshot2: 1 } },
    ],
    '2': [{ phrase: 'daily routine', count: 1, density: 4.55, fields: { screenshot1: 1 } }],
    '3': [],
  },
  targets: [
    { keyword: 'daily routine', count: 1, screenshots: [1], status: 'found' },
    { keyword: 'sleep sounds', count: 0, screenshots: [], status: 'missing' },
  ],
  warnings: [
    { code: 'SCREENSHOT_FAILED', severity: 'high', message: 'Screenshot 3 could not be read.', screenshot: 3 },
    { code: 'TARGET_MISSING', severity: 'high', message: '"sleep sounds" is on no screenshot caption.', keyword: 'sleep sounds' },
    { code: 'LOW_CONFIDENCE', severity: 'low', message: 'Low OCR confidence: check the text by eye.', screenshot: 2 },
  ],
};

/** The same report for an upload job (no app, local images). */
export const UPLOAD_REPORT: ScreenshotReport = {
  ...REPORT,
  source: 'upload',
  app: null,
  device: null,
  country: null,
  screenshots: REPORT.screenshots.map((s) => ({ ...s, sourceUrl: null, uploadId: UPLOAD_RESPONSE(s.index).uploadId })),
};

const CREATED_AT = '2026-11-18T10:00:00Z';

export const jobStatus = (
  status: ScreenshotJobResponse['status'],
  done = 0,
  extra: Partial<ScreenshotJobResponse> = {},
): ScreenshotJobResponse => ({
  jobId: JOB_ID,
  status,
  progress: { done, total: 3 },
  result: null,
  error: null,
  createdAt: CREATED_AT,
  finishedAt: null,
  ...extra,
});

export const JOB_DONE = jobStatus('done', 3, { result: REPORT, finishedAt: '2026-11-18T10:00:09Z' });
export const JOB_DONE_UPLOAD = jobStatus('done', 3, { result: UPLOAD_REPORT, finishedAt: '2026-11-18T10:00:09Z' });
export const JOB_FAILED = jobStatus('failed', 1, { error: { code: 'OCR_FAILED', message: 'The OCR worker stopped unexpectedly.' }, finishedAt: '2026-11-18T10:00:05Z' });

export const STORE_UNAVAILABLE_BODY = { error: { code: 'STORE_UNAVAILABLE', message: 'The store did not answer. Upload the screenshots instead.' } };
export const APP_NOT_FOUND_BODY = { error: { code: 'APP_NOT_FOUND', message: 'App not found' } };
export const NO_SCREENSHOTS_BODY = { error: { code: 'NO_SCREENSHOTS', message: 'This app has no iPhone screenshots in this country' } };
export const RATE_LIMITED_BODY ={ error: { code: 'RATE_LIMITED', message: 'Too many requests' } };
export const PAYLOAD_TOO_LARGE_BODY = { error: { code: 'PAYLOAD_TOO_LARGE', message: 'The image is larger than 10 MB' } };
export const UNSUPPORTED_MEDIA_TYPE_BODY = { error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Not a PNG, JPEG or WebP image' } };
