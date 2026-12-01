// Tool catalog for the home page, the /tools hub, the sitemap and cross-links.
// Copy follows docs/implementation-plan.md (sections 4 and 5).
import { ScanText, TextSearch, type LucideIcon } from 'lucide-react';

export const KEYWORD_DENSITY_PATH = '/tools/aso-keyword-density-checker';
export const SCREENSHOT_TEXT_PATH = '/tools/app-screenshot-text-extractor';
export const TOOLS_PATH = '/tools';

export interface Tool {
  id: 'keyword-density' | 'screenshot-text';
  href: string;
  icon: LucideIcon;
  title: string;
  /** One-line summary used on cards. */
  text: string;
  /** Page meta description (also used as the intro on the tool page). */
  description: string;
  details: readonly [string, string, string];
}

export const TOOLS: readonly Tool[] = [
  {
    id: 'keyword-density',
    href: KEYWORD_DENSITY_PATH,
    icon: TextSearch,
    title: 'ASO Keyword Density Checker',
    text: 'Check keyword density in App Store and Play Store titles, subtitles and descriptions.',
    description:
      'Free ASO keyword density checker for the App Store and Google Play. See 1, 2 and 3-word keyword density, character limits per field and keyword stuffing warnings.',
    details: ['1, 2 & 3-word keyword density table', 'Character counters with store limits', 'Keyword stuffing & under-use warnings'],
  },
  {
    id: 'screenshot-text',
    href: SCREENSHOT_TEXT_PATH,
    icon: ScanText,
    title: 'App Screenshot Text Extractor',
    text: 'Extract the caption text from app screenshots and see which keywords they cover.',
    description:
      'Free screenshot text extractor for the App Store and Google Play. Find an app or upload screenshots, read each caption with OCR and see which keywords they cover.',
    details: ['Find an app or upload up to 10 screenshots', 'Headline, subheadline & UI text split', 'Keyword coverage per screenshot'],
  },
];

export const getTool = (id: Tool['id']): Tool => {
  const tool = TOOLS.find((t) => t.id === id);
  if (!tool) throw new Error(`Unknown tool: ${id}`);
  return tool;
};
