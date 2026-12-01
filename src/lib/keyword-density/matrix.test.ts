import { describe, expect, it } from 'vitest';
import { APP_STORE_RESPONSE, PLAY_RESPONSE } from '@/test/fixtures/keywordDensity';
import { placementMatrix } from './matrix';

describe('placementMatrix', () => {
  it('puts indexed fields first and lists targets before top phrases, without repeats', () => {
    const { columns, rows } = placementMatrix(APP_STORE_RESPONSE);

    expect(columns.map((c) => c.field)).toEqual(['title', 'subtitle', 'keywordField', 'promotionalText', 'fullDescription']);
    expect(rows.slice(0, 3).map((r) => [r.keyword, r.target])).toEqual([
      ['habit tracker', true],
      ['routine', true],
      ['streak', true],
    ]);
    // "habit tracker" (2-word) and "routine" / "streak" (1-word) are targets already: listed once.
    expect(rows.filter((r) => r.keyword === 'habit tracker')).toHaveLength(1);
    expect(rows.map((r) => r.keyword)).toEqual(['habit tracker', 'routine', 'streak', 'habit', 'goal']);
  });

  it('marks a keyword found only in non-indexed fields', () => {
    const data = {
      ...APP_STORE_RESPONSE,
      targets: [{ keyword: 'calm', count: 1, density: 1, fields: { fullDescription: 1 }, status: 'low' as const }],
      keywords: { '1': [], '2': [], '3': [] },
    };
    const [row] = placementMatrix(data).rows;

    expect(row).toMatchObject({ keyword: 'calm', target: true, indexed: false });
  });

  it('caps the rows and leaves out empty fields', () => {
    const data = { ...PLAY_RESPONSE, fields: PLAY_RESPONSE.fields.map((f) => (f.field === 'shortDescription' ? { ...f, length: 0 } : f)) };
    const { columns, rows } = placementMatrix(data, 4);

    expect(columns.map((c) => c.field)).toEqual(['title', 'fullDescription']);
    expect(rows).toHaveLength(4);
  });
});
