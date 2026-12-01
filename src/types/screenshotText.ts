// Request and response shapes of the screenshot text API (/api/v1/screenshots/*).
// Must match the backend Pydantic models in backend/app/schemas/screenshots.py exactly (JSON keys are camelCase);
// each type has the same name as its model. The store app types live in types/apps.ts (schemas/apps.py) and are
// re-exported here, because a report embeds them.
import type { AppDetails, AppSummary, Device, StoreName } from './apps';
import type { KeywordTables, WarningSeverity } from './keywordDensity';

export type { AppDetails, AppSummary, Device, StoreName };

/** A language the OCR can read (backend/app/ocr/languages.py; the Phase 2 OCR spike fixes the list). */
export type OcrLanguageCode = string;

export type JobStatus = 'queued' | 'running' | 'done' | 'failed';
export type ScreenshotStatus = 'done' | 'failed';
/** Key of a screenshot's count in a caption KeywordStat's `fields` map. */
export type ScreenshotFieldKey = `screenshot${number}`;
/** Layout role of one OCR line: the biggest text is the headline, the next the subheadline, small text is UI. */
export type LineRole = 'headline' | 'subheadline' | 'ui';
export type ScreenshotWarningCode = 'SCREENSHOT_FAILED' | 'SCREENSHOT_NO_TEXT' | 'LOW_CONFIDENCE' | 'TARGET_MISSING' | 'TARGET_NOT_IN_FIRST_THREE';

/** POST /api/v1/screenshots/uploads response (201). */
export interface ScreenshotUploadResponse {
  uploadId: string;
  width: number;
  height: number;
  /** Size of the stored (re-encoded) image. */
  bytes: number;
  contentType: 'image/png' | 'image/jpeg';
}

interface JobOptions {
  /** OCR language, default "en". */
  language?: OcrLanguageCode;
  /** 0..10 items, each 1..50 characters; repeats (case-insensitive) are dropped by the server. */
  targetKeywords?: string[];
}

/** Job over uploaded screenshots (1..10 unique upload IDs). */
export interface UploadJobRequest extends JobOptions {
  source: 'upload';
  uploadIds: string[];
}

/** Job over an app's store screenshots: the first 10 of `device`, in store order. */
export interface AppJobRequest extends JobOptions {
  source: 'app';
  store: StoreName;
  appId: string;
  country?: string;
  /** iphone / ipad need store appStore; android needs play. */
  device: Device;
}

/** POST /api/v1/screenshots/jobs body. */
export type ScreenshotJobRequest = UploadJobRequest | AppJobRequest;

/** POST /api/v1/screenshots/jobs response (202). */
export interface ScreenshotJobCreatedResponse {
  jobId: string;
  status: 'queued';
  total: number;
}

export interface JobError {
  code: string;
  message: string;
}

export interface JobProgress {
  done: number;
  total: number;
}

/** One OCR line of a screenshot. */
export interface ScreenshotLine {
  text: string;
  /** 0..1, 3 decimals. */
  confidence: number;
  /** x, y, width, height in pixels of the stored image. */
  box: [number, number, number, number];
  role: LineRole;
}

export interface ScreenshotResult {
  /** 1-based, in store or upload order. */
  index: number;
  status: ScreenshotStatus;
  /** Only on a failed screenshot. */
  error?: JobError;
  /** Store image URL (app source), else null. */
  sourceUrl: string | null;
  uploadId: string | null;
  width: number;
  height: number;
  headline: string;
  subheadline: string;
  /** headline + " " + subheadline, trimmed. */
  caption: string;
  uiText: string[];
  lines: ScreenshotLine[];
  /** Mean confidence of the caption lines (0..1), null without caption lines or when the AI read the caption. */
  confidence: number | null;
  /** "ai": OCR found no caption or read it poorly, and the AI re-read the image (plan section 22.3). */
  textSource?: 'ocr' | 'ai';
  /** Plan section 22.4. Null for failed screenshots; missing on reports saved before Phase 4. */
  captionScore?: CaptionScore | null;
}

export type CaptionScoreStatus = 'pass' | 'partial' | 'fail' | 'notChecked';

export interface CaptionScoreItem {
  id: 'hasCaption' | 'shortHeadline' | 'readableSize' | 'keyword';
  label: string;
  points: number;
  max: number;
  status: CaptionScoreStatus;
  message: string;
}

export interface CaptionScore {
  /** 0-100 over the items that could be checked. */
  total: number;
  earned: number;
  checkedMax: number;
  items: CaptionScoreItem[];
}

export interface ScreenshotStats {
  screenshots: number;
  processed: number;
  failed: number;
  withCaption: number;
  captionWords: number;
  /** 0..1, 2 decimals; null when no line was read. */
  averageConfidence: number | null;
  /** Mean caption score of the read screenshots; missing on reports saved before Phase 4. */
  averageCaptionScore?: number | null;
}

export interface ScreenshotTarget {
  keyword: string;
  count: number;
  /** 1-based indexes of the screenshots whose caption holds the keyword. */
  screenshots: number[];
  status: 'found' | 'missing';
}

export interface ScreenshotWarning {
  code: ScreenshotWarningCode;
  severity: WarningSeverity;
  message: string;
  screenshot?: number;
  keyword?: string;
}

export interface ScreenshotReport {
  source: 'upload' | 'app';
  app: AppSummary | null;
  device: Device | null;
  country: string | null;
  language: OcrLanguageCode;
  screenshots: ScreenshotResult[];
  stats: ScreenshotStats;
  /** Caption text only (headline + subheadline); per-screenshot counts in `fields`, keyed "screenshot1".."screenshot10". */
  keywords: KeywordTables<ScreenshotFieldKey>;
  targets: ScreenshotTarget[];
  warnings: ScreenshotWarning[];
}

/** GET /api/v1/screenshots/jobs/{jobId} response. */
/** POST /api/v1/screenshots/competitor-jobs body (plan section 22.6). */
export interface CompetitorJobRequest {
  store: StoreName;
  country?: string;
  language?: OcrLanguageCode;
  keyword: string;
  device: Device;
  /** Your own app, left out of the top 5. */
  excludeAppId?: string;
}

export interface CompetitorScreenshots {
  /** Position in the store search (your own app's position is skipped). */
  rank: number;
  app: AppSummary;
  /** The first 3 screenshots, with caption scores. */
  screenshots: ScreenshotResult[];
}

/** The result of a competitor screenshot job. */
export interface CompetitorScreenshotReport {
  source: 'competitors';
  keyword: string;
  store: StoreName;
  device: Device;
  country: string;
  language: OcrLanguageCode;
  competitors: CompetitorScreenshots[];
  /** Top apps left out: no listing, or no screenshots for the device. */
  skipped: number;
  /** Caption phrases over all apps; counts keyed "app1".."app5" in list order. */
  keywords: KeywordTables<`app${number}`>;
}

/** GET /api/v1/screenshots/jobs/{jobId} response. `R` is the report type the job makes. */
export interface ScreenshotJobResponse<R = ScreenshotReport> {
  jobId: string;
  status: JobStatus;
  progress: JobProgress;
  result: R | null;
  error: JobError | null;
  /** ISO 8601. */
  createdAt: string;
  finishedAt: string | null;
}

export interface ScreenshotLanguageOption {
  code: OcrLanguageCode;
  name: string;
}

export interface ScreenshotLimits {
  maxFiles: number;
  maxFileBytes: number;
  minSidePx: number;
  maxSidePx: number;
}

/** GET /api/v1/screenshots/config response. */
export interface ScreenshotConfigResponse {
  languages: ScreenshotLanguageOption[];
  limits: ScreenshotLimits;
  devices: Record<StoreName, Device[]>;
}

// Names used by the Phase 2 contract summary (plan section 20) for the same shapes.
export type ScreenshotJobCreateRequest = ScreenshotJobRequest;
export type ScreenshotJobCreated = ScreenshotJobCreatedResponse;
export type ScreenshotJobStatus = ScreenshotJobResponse;
export type OcrLine = ScreenshotLine;
export type ScreenshotToolConfig = ScreenshotConfigResponse;
