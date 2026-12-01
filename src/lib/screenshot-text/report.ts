// Small pure helpers over a ScreenshotReport: copy text, per-screenshot keyword columns, confidence levels.
import type { ScreenshotFieldKey, ScreenshotReport, ScreenshotResult } from '@/types/screenshotText';
import { HIGH_CONFIDENCE, LOW_CONFIDENCE } from './constants';

/** Key of a screenshot's count in a KeywordStat's `fields` map ("screenshot1".."screenshot10"). */
export const screenshotFieldKey = (index: number): ScreenshotFieldKey => `screenshot${index}`;

/** Short column label for a screenshot ("S1"), with the full name for screen readers and tooltips. */
export const screenshotColumns = (report: Pick<ScreenshotReport, 'screenshots'>) =>
  report.screenshots.map((s) => ({ field: screenshotFieldKey(s.index), label: `S${s.index}`, title: `Screenshot ${s.index}` }));

/** Caption copy text of one screenshot: headline and subheadline on their own lines. */
export const captionText = (s: Pick<ScreenshotResult, 'headline' | 'subheadline'>) => [s.headline, s.subheadline].filter((t) => t.trim()).join('\n');

/** "Copy all captions": one block per screenshot that has a caption, numbered. */
export function allCaptionsText(report: Pick<ScreenshotReport, 'screenshots'>): string {
  return report.screenshots
    .filter((s) => s.status === 'done' && s.caption.trim())
    .map((s) => `Screenshot ${s.index}\n${captionText(s)}`)
    .join('\n\n');
}

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export function confidenceLevel(confidence: number): ConfidenceLevel {
  if (confidence >= HIGH_CONFIDENCE) return 'high';
  if (confidence >= LOW_CONFIDENCE) return 'medium';
  return 'low';
}

/** 0.923 -> "92%". */
export const formatConfidence = (confidence: number) => `${Math.round(confidence * 100)}%`;
