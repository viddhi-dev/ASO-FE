import { describe, expect, it } from 'vitest';
import { parseCsv } from '@/lib/csv';
import { APP_STORE_RESPONSE, PASTE_RESPONSE } from '@/test/fixtures/keywordDensity';
import { REPORT } from '@/test/fixtures/screenshotText';
import { exportFilename, keywordDensityCsv, screenshotCsv } from './csv';
import { findVfs, keywordDensityPdf, needsPrintView, screenshotPdf } from './pdf';

describe('CSV exports', () => {
  it('writes the keyword density sections with the score', () => {
    const rows = parseCsv(keywordDensityCsv(APP_STORE_RESPONSE)).map((r) => r[0]);
    expect(rows).toEqual(expect.arrayContaining(['Summary', 'Score items', 'Fixes', 'Target keywords', '1-word keywords', '2-word keywords', '3-word keywords']));
    expect(keywordDensityCsv(APP_STORE_RESPONSE)).toContain(`${APP_STORE_RESPONSE.score?.total} / 100`);
  });

  it('leaves out the score sections in paste mode', () => {
    const rows = parseCsv(keywordDensityCsv(PASTE_RESPONSE)).map((r) => r[0]);
    expect(rows).not.toContain('Score items');
  });

  it('writes one row per screenshot', () => {
    const rows = parseCsv(screenshotCsv(REPORT));
    const header = rows.findIndex((r) => r[0] === 'Screenshot');
    expect(rows.slice(header + 1, header + 4).map((r) => [r[0], r[1], r[2]])).toEqual([
      ['1', 'done', 'Build better habits'],
      ['2', 'done', 'See your streaks grow'],
      ['3', 'failed', ''],
    ]);
  });

  it('names files from the app name in ASCII', () => {
    expect(exportFilename('aso-keyword-density', 'Calm: Sleep & Méditation!', 'csv', new Date('2026-12-01T10:00:00Z'))).toBe(
      'aso-keyword-density-calm-sleep-meditation-2026-12-01.csv',
    );
    expect(exportFilename('app-screenshot-text', null, 'pdf', new Date('2026-12-01T10:00:00Z'))).toBe('app-screenshot-text-2026-12-01.pdf');
  });
});

describe('PDF definitions', () => {
  it('describe the reports without loading pdfmake', () => {
    expect(JSON.stringify(keywordDensityPdf(APP_STORE_RESPONSE).content)).toContain('ASO Text Score');
    expect(JSON.stringify(screenshotPdf(REPORT).content)).toContain('Build better habits');
  });

  it('send Arabic and Hindi to the print view', () => {
    expect(['ar', 'hi', 'en', 'ru'].map(needsPrintView)).toEqual([true, true, false, false]);
  });

  it('find the font file system in every export shape', () => {
    const vfs = { 'Roboto-Regular.ttf': 'AAA' };
    expect(findVfs(vfs)).toBe(vfs);
    expect(findVfs({ default: vfs })).toBe(vfs);
    expect(findVfs({ pdfMake: { vfs } })).toBe(vfs);
    expect(findVfs({ default: { pdfMake: { vfs } } })).toBe(vfs);
    expect(findVfs({ vfs })).toBe(vfs);
    expect(findVfs({ default: {} })).toBeNull();
  });
});
