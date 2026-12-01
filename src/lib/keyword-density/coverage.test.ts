import { describe, expect, it } from 'vitest';
import { APP_STORE_RESPONSE } from '@/test/fixtures/keywordDensity';
import { REPORT } from '@/test/fixtures/screenshotText';
import { coverageMap, MAX_CAPTION_CHARS, screenshotCaptions } from './coverage';

describe('coverageMap', () => {
  it('adds the read screenshots as columns and fills them from the caption tables', () => {
    const map = coverageMap(APP_STORE_RESPONSE, REPORT);

    expect(map.screenshots).toEqual([1, 2]); // screenshot 3 failed
    expect(map.fields.map((f) => f.field)).toEqual(['title', 'subtitle', 'keywordField', 'promotionalText', 'fullDescription']);
    const shots = Object.fromEntries(map.rows.map((r) => [r.keyword, r.shots]));
    expect(shots.streak).toEqual({ 2: 1 });
    expect(shots.habit).toEqual({ 1: 1 });
    expect(shots.routine).toEqual({});
    expect(shots['habit tracker']).toEqual({});
  });

  it('uses the lemma-matched screenshot list of target keywords', () => {
    const data = { ...APP_STORE_RESPONSE, targets: [{ keyword: 'Daily Routine', count: 0, density: 0, fields: {}, status: 'missing' as const }] };
    const [row] = coverageMap(data, REPORT).rows;
    expect(row).toMatchObject({ keyword: 'Daily Routine', target: true, shots: { 1: 1 } });
  });
});

describe('screenshotCaptions', () => {
  it('keeps store order and leaves a failed screenshot empty', () => {
    expect(screenshotCaptions(REPORT)).toEqual(['Build better habits Track your daily routine in one tap', 'See your streaks grow Weekly charts show your progress', '']);
  });

  it('cuts captions to the server limit', () => {
    const long = { ...REPORT, screenshots: [{ ...REPORT.screenshots[0], caption: 'x'.repeat(MAX_CAPTION_CHARS + 20) }] };
    expect(screenshotCaptions(long)[0]).toHaveLength(MAX_CAPTION_CHARS);
  });
});
