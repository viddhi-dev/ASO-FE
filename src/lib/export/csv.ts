// CSV exports (plan section 22.7): one file per report, sections separated by a blank line.
import type { AppSummary } from '@/types/apps';
import type { KeywordDensityAnalyzeResponse } from '@/types/keywordDensity';
import type { ScreenshotReport } from '@/types/screenshotText';
import { toCsv, type CsvValue } from '@/lib/csv';

const SECTION_GAP = '\r\n\r\n';

function section(title: string, headers: string[], rows: CsvValue[][]): string {
  return `${toCsv([title], [])}\r\n${toCsv(headers, rows)}`;
}

/** Keyword density report: summary, ASO Text Score items and fixes, targets, and the 1/2/3-word tables. */
export function keywordDensityCsv(data: KeywordDensityAnalyzeResponse, app?: AppSummary | null): string {
  const parts: string[] = [];
  parts.push(
    section(
      'Summary',
      ['Item', 'Value'],
      [
        ['App', app ? `${app.title} (${app.url})` : ''],
        ['Store', data.store ?? 'pasted text'],
        ['Language', data.language],
        ['Total words', data.stats.totalWords],
        ['Unique words', data.stats.uniqueWords],
        ['ASO Text Score', data.score ? `${data.score.total} / 100 (based on ${data.score.checkedMax} of ${data.score.maxPoints} points)` : ''],
      ],
    ),
  );
  if (data.score) {
    parts.push(
      section(
        'Score items',
        ['Check', 'Points', 'Max', 'Status', 'Message'],
        data.score.items.map((i) => [i.label, i.points, i.max, i.status, i.message]),
      ),
    );
    parts.push(section('Fixes', ['Priority', 'Points lost', 'Fix'], data.score.fixes.map((f) => [f.priority, f.pointsLost, f.message])));
  }
  if (data.targets.length) {
    parts.push(
      section(
        'Target keywords',
        ['Keyword', 'Status', 'Count', 'Density %'],
        data.targets.map((t) => [t.keyword, t.status, t.count, t.density]),
      ),
    );
  }
  for (const size of ['1', '2', '3'] as const) {
    parts.push(section(`${size}-word keywords`, ['Keyword', 'Count', 'Density %'], data.keywords[size].map((k) => [k.phrase, k.count, k.density])));
  }
  return parts.join(SECTION_GAP);
}

/** Screenshot report: each screenshot's caption, confidence and caption score, then the target keywords. */
export function screenshotCsv(report: ScreenshotReport): string {
  const parts = [
    section(
      'Screenshots',
      ['Screenshot', 'Status', 'Headline', 'Subheadline', 'Confidence', 'Read by', 'Caption score'],
      report.screenshots.map((s) => [
        s.index,
        s.status,
        s.headline,
        s.subheadline,
        s.confidence === null ? '' : Math.round(s.confidence * 100) / 100,
        s.textSource === 'ai' ? 'AI' : 'OCR',
        s.captionScore?.total ?? '',
      ]),
    ),
  ];
  if (report.targets.length) {
    parts.push(
      section(
        'Target keywords',
        ['Keyword', 'Status', 'Count', 'Screenshots'],
        report.targets.map((t) => [t.keyword, t.status, t.count, t.screenshots.join(' ')]),
      ),
    );
  }
  parts.push(section('Caption keywords', ['Keyword', 'Count'], report.keywords['1'].map((k) => [k.phrase, k.count])));
  return parts.join(SECTION_GAP);
}

/** "aso-keyword-density-calm-2026-12-01.csv" style names: ASCII, no spaces. */
export function exportFilename(base: string, name: string | null | undefined, extension: 'csv' | 'pdf', now = new Date()): string {
  const slug = (name ?? '')
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '-')
    .slice(0, 40);
  const date = now.toISOString().slice(0, 10);
  return `${[base, slug, date].filter(Boolean).join('-')}.${extension}`;
}
