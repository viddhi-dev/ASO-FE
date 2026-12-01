// PDF exports built in the browser (decision 22): pdfmake with its bundled Roboto font (Latin, Turkish, Cyrillic),
// loaded only when the user exports. Arabic and Hindi need text shaping pdfmake does not do: those reports use the
// browser's print view ("Save as PDF") instead.
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { AppSummary } from '@/types/apps';
import type { KeywordDensityAnalyzeResponse } from '@/types/keywordDensity';
import type { ScreenshotReport } from '@/types/screenshotText';

/** Languages whose scripts need shaping: exported with the browser's print view. */
const PRINT_VIEW_LANGUAGES = new Set(['ar', 'hi']);
const TOP_KEYWORDS = 20;

export const needsPrintView = (language: string) => PRINT_VIEW_LANGUAGES.has(language);

const table = (headers: string[], rows: (string | number)[][], widths?: (string | number)[]): Content => ({
  table: {
    headerRows: 1,
    widths: widths ?? headers.map((_, i) => (i === 0 ? '*' : 'auto')),
    body: [headers.map((h) => ({ text: h, bold: true })), ...rows.map((r) => r.map((cell) => String(cell)))],
  },
  layout: 'lightHorizontalLines',
  margin: [0, 4, 0, 12],
});

const heading = (text: string): Content => ({ text, style: 'h2' });

function header(title: string, subtitle: string): Content[] {
  return [
    { text: title, style: 'h1' },
    { text: subtitle, color: '#555555', margin: [0, 0, 0, 12] },
  ];
}

const BASE: Pick<TDocumentDefinitions, 'styles' | 'defaultStyle' | 'pageMargins' | 'footer'> = {
  pageMargins: [40, 40, 40, 50],
  defaultStyle: { fontSize: 9 },
  styles: { h1: { fontSize: 18, bold: true, margin: [0, 0, 0, 4] }, h2: { fontSize: 12, bold: true, margin: [0, 8, 0, 2] } },
  footer: (page, pages) => ({ text: `ASO Toolkit · page ${page} of ${pages}`, alignment: 'center', fontSize: 8, color: '#888888' }),
};

export function keywordDensityPdf(data: KeywordDensityAnalyzeResponse, app?: AppSummary | null, now = new Date()): TDocumentDefinitions {
  const content: Content[] = header(
    app ? `ASO report: ${app.title}` : 'ASO keyword density report',
    [app?.developer, data.store === 'appStore' ? 'App Store' : data.store === 'play' ? 'Google Play' : 'Pasted text', data.language.toUpperCase(), now.toISOString().slice(0, 10)]
      .filter(Boolean)
      .join(' · '),
  );
  if (data.score) {
    content.push(heading(`ASO Text Score: ${data.score.total} / 100`));
    content.push({ text: `Based on the ${data.score.checkedMax} of ${data.score.maxPoints} points that could be checked.`, margin: [0, 0, 0, 4] });
    content.push(table(['Check', 'Points', 'Status'], data.score.items.map((i) => [i.label, `${i.points} / ${i.max}`, i.status])));
    if (data.score.fixes.length) {
      content.push(heading('How to improve'));
      content.push({ ol: data.score.fixes.map((f) => `${f.priority.toUpperCase()} (+${f.pointsLost}): ${f.message}`), margin: [0, 0, 0, 12] });
    }
  }
  if (data.targets.length) {
    content.push(heading('Target keywords'));
    content.push(table(['Keyword', 'Status', 'Count', 'Density'], data.targets.map((t) => [t.keyword, t.status, t.count, `${t.density}%`])));
  }
  content.push(heading(`Top keywords (${data.stats.totalWords} words)`));
  content.push(
    table(
      ['1-word keyword', 'Count', 'Density'],
      data.keywords['1'].slice(0, TOP_KEYWORDS).map((k) => [k.phrase, k.count, `${k.density}%`]),
    ),
  );
  content.push(
    table(
      ['2-word keyword', 'Count', 'Density'],
      data.keywords['2'].slice(0, TOP_KEYWORDS).map((k) => [k.phrase, k.count, `${k.density}%`]),
    ),
  );
  return { ...BASE, info: { title: 'ASO keyword density report' }, content };
}

export function screenshotPdf(report: ScreenshotReport, now = new Date()): TDocumentDefinitions {
  const content: Content[] = header(
    report.app ? `Screenshot text: ${report.app.title}` : 'Screenshot text report',
    [report.app?.developer, report.country?.toUpperCase(), report.language.toUpperCase(), now.toISOString().slice(0, 10)].filter(Boolean).join(' · '),
  );
  content.push(heading('Screenshots'));
  content.push(
    table(
      ['#', 'Headline', 'Subheadline', 'Caption score'],
      report.screenshots.map((s) => [s.index, s.status === 'failed' ? '(could not be read)' : s.headline || '(no caption)', s.subheadline, s.captionScore?.total ?? '–']),
      ['auto', '*', '*', 'auto'],
    ),
  );
  if (report.targets.length) {
    content.push(heading('Target keywords'));
    content.push(table(['Keyword', 'Status', 'Screenshots'], report.targets.map((t) => [t.keyword, t.status, t.screenshots.join(', ') || '–'])));
  }
  content.push(heading('Caption keywords'));
  content.push(table(['Keyword', 'Count'], report.keywords['1'].slice(0, TOP_KEYWORDS).map((k) => [k.phrase, k.count])));
  return { ...BASE, info: { title: 'Screenshot text report' }, content };
}

type Vfs = Record<string, string>;
const FONT_FILE = 'Roboto-Regular.ttf';

/**
 * The font virtual file system from pdfmake's vfs_fonts module. Its shape depends on the bundler and the pdfmake
 * version: the module itself, its default export, or a `pdfMake.vfs` / `vfs` property on either.
 */
export function findVfs(fonts: unknown): Vfs | null {
  const seen = new Set<unknown>();
  const queue: unknown[] = [fonts];
  while (queue.length) {
    const item = queue.shift();
    if (!item || typeof item !== 'object' || seen.has(item)) continue;
    seen.add(item);
    if (FONT_FILE in item) return item as Vfs;
    const record = item as { default?: unknown; vfs?: unknown; pdfMake?: { vfs?: unknown } };
    queue.push(record.default, record.vfs, record.pdfMake?.vfs);
  }
  return null;
}

/** Builds and downloads the PDF. pdfmake (about 2 MB with its font) loads only here. */
export async function downloadPdf(definition: TDocumentDefinitions, filename: string): Promise<void> {
  const [{ default: pdfMake }, fonts] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
  const vfs = findVfs(fonts);
  // Checked here: pdfmake reports a missing font only as an unhandled promise rejection, after this returns.
  if (!vfs) throw new Error(`pdfmake font ${FONT_FILE} not found`);
  pdfMake.createPdf(definition, undefined, undefined, vfs).download(filename);
}
