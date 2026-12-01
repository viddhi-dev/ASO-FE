import { describe, expect, it } from 'vitest';
import { REPORT } from '@/test/fixtures/screenshotText';
import { allCaptionsText, captionText, confidenceLevel, formatConfidence, screenshotColumns, screenshotFieldKey } from './report';

describe('report helpers', () => {
  it('names one keyword column per screenshot (S1..), keyed like the API fields', () => {
    expect(screenshotFieldKey(10)).toBe('screenshot10');
    expect(screenshotColumns(REPORT)).toEqual([
      { field: 'screenshot1', label: 'S1', title: 'Screenshot 1' },
      { field: 'screenshot2', label: 'S2', title: 'Screenshot 2' },
      { field: 'screenshot3', label: 'S3', title: 'Screenshot 3' },
    ]);
  });

  it('copies a caption as headline and subheadline lines, skipping empty parts', () => {
    expect(captionText({ headline: 'Build better habits', subheadline: 'Track it' })).toBe('Build better habits\nTrack it');
    expect(captionText({ headline: 'Only a headline', subheadline: ' ' })).toBe('Only a headline');
  });

  it('"Copy all captions" numbers each screenshot with a caption and skips failed ones', () => {
    expect(allCaptionsText(REPORT)).toBe(
      'Screenshot 1\nBuild better habits\nTrack your daily routine in one tap\n\nScreenshot 2\nSee your streaks grow\nWeekly charts show your progress',
    );
  });

  it('grades confidence at the API thresholds and formats it as a percent', () => {
    expect(confidenceLevel(0.95)).toBe('high');
    expect(confidenceLevel(0.9)).toBe('high');
    expect(confidenceLevel(0.85)).toBe('medium');
    expect(confidenceLevel(0.79)).toBe('low');
    expect(formatConfidence(0.923)).toBe('92%');
  });
});
