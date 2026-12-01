// Renders the "Try an example" screenshots of the App Screenshot Text Extractor.
//
//   pnpm node scripts/generate-example-screenshots.mjs      (from frontend/, needs network for Google Fonts)
//
// Writes public/examples/screenshots/habit-tracker-{1,2,3}.jpg (1290 x 2796, the 6.7" iPhone size, JPEG <= 300 KB)
// and screenshots.json with the exact text on each image (the @live e2e test compares OCR headlines with it).
// The app is made up; no real brand appears. Colors are the theme tokens of src/app/globals.css.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'examples', 'screenshots');
const WIDTH_PX = 1290;
const HEIGHT_PX = 2796;
const MAX_BYTES = 300 * 1024;
const QUALITIES = [86, 80, 74, 68, 62];

/** Exact text per screenshot. Headlines fit on one line; UI text is much smaller, as on real store screenshots. */
const SCREENSHOTS = [
  {
    file: 'habit-tracker-1.jpg',
    headline: 'Build better habits',
    subheadline: 'Track your daily routine in one tap',
    uiText: ['Today', 'Drink water', 'Read 10 pages', 'Morning walk', '3 of 5 done'],
  },
  {
    file: 'habit-tracker-2.jpg',
    headline: 'See your streaks grow',
    subheadline: 'Weekly charts show your progress',
    uiText: ['This week', 'Current streak', '12 days', 'Best streak', '21 days'],
  },
  {
    file: 'habit-tracker-3.jpg',
    headline: 'Never miss a habit',
    subheadline: 'Smart reminders at the right time',
    uiText: ['Reminders', 'Morning walk', '7:30 AM', 'Read 10 pages', '9:00 PM'],
  },
];

const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function html({ headline, subheadline, uiText }) {
  const [title, ...rows] = uiText;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=block" rel="stylesheet">
<style>
  :root { --fg: #1c1d1f; --fg-3: #505967; --page: #ffffff; --surface: #edeff3; --stroke: #d3d8df;
          --accent: #4f47e3; --accent-soft: #e8e7ff; --accent-text: #4038c6; }
  * { box-sizing: border-box; margin: 0; }
  body { width: ${WIDTH_PX}px; height: ${HEIGHT_PX}px; font-family: 'Inter', sans-serif; background: var(--accent-soft);
         display: flex; flex-direction: column; align-items: center; overflow: hidden; }
  .caption { padding: 210px 80px 0; text-align: center; }
  h1 { font-size: 92px; line-height: 1.15; font-weight: 700; letter-spacing: -1px; color: var(--fg); white-space: nowrap; }
  h2 { margin-top: 44px; font-size: 56px; line-height: 1.25; font-weight: 500; color: var(--fg-3); white-space: nowrap; }
  .phone { margin-top: 170px; width: 900px; flex: 1; border-radius: 96px 96px 0 0; background: var(--page);
           border: 18px solid var(--fg); border-bottom: 0; padding: 120px 72px 0; }
  .title { font-size: 38px; font-weight: 700; color: var(--fg); }
  .row { margin-top: 40px; padding: 36px 40px; border-radius: 32px; background: var(--surface);
         font-size: 34px; font-weight: 500; color: var(--fg); }
  .row:nth-child(odd) { background: var(--page); border: 3px solid var(--stroke); }
</style></head>
<body>
  <div class="caption"><h1>${escapeHtml(headline)}</h1><h2>${escapeHtml(subheadline)}</h2></div>
  <div class="phone"><p class="title">${escapeHtml(title)}</p>${rows.map((r) => `<p class="row">${escapeHtml(r)}</p>`).join('')}</div>
</body></html>`;
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: WIDTH_PX, height: HEIGHT_PX }, deviceScaleFactor: 1 });
    for (const shot of SCREENSHOTS) {
      await page.setContent(html(shot), { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const fontLoaded = await page.evaluate(() => document.fonts.check('700 92px Inter'));
      if (!fontLoaded) throw new Error('Inter did not load (no network?)');
      const overflow = await page.evaluate(() =>
        [...document.querySelectorAll('h1, h2')].some((el) => el.scrollWidth > document.body.clientWidth - 2 * 80),
      );
      if (overflow) throw new Error(`${shot.file}: a caption line is wider than the screenshot`);

      let written = 0;
      for (const quality of QUALITIES) {
        const jpeg = await page.screenshot({ type: 'jpeg', quality, fullPage: false });
        if (jpeg.length <= MAX_BYTES) {
          await writeFile(join(OUT_DIR, shot.file), jpeg);
          written = jpeg.length;
          break;
        }
      }
      if (!written) throw new Error(`${shot.file}: over ${MAX_BYTES} bytes at every quality`);
      console.info(`${shot.file}: ${Math.round(written / 1024)} KB`);
    }
  } finally {
    await browser.close();
  }
  const json = { width: WIDTH_PX, height: HEIGHT_PX, screenshots: SCREENSHOTS };
  await writeFile(join(OUT_DIR, 'screenshots.json'), `${JSON.stringify(json, null, 2)}\n`);
}

await main();
