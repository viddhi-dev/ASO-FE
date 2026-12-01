// Prefilled Tool 1 links (plan section 22.5): /tools/aso-keyword-density-checker?app=&country=&lang=&kw=
// Tool 2 links here after an app job; the page fills App search but never audits until the user clicks.
import type { LanguageCode } from '@/types/keywordDensity';
import { cleanKeyword } from './schema';
import { LANGUAGES, LIMITS, MAX_TARGET_KEYWORD_CHARS } from './stores';

export const KEYWORD_DENSITY_PATH = '/tools/aso-keyword-density-checker';

export interface AuditPrefill {
  /** A store link (or app ID) for the App search box. */
  app: string;
  country?: string;
  language?: LanguageCode;
  targetKeywords: string[];
}

const MAX_APP_CHARS = 500;
const COUNTRY = /^[a-z]{2}$/;

export function auditPrefillHref({ app, country, language, targetKeywords }: AuditPrefill): string {
  const params = new URLSearchParams({ app });
  if (country) params.set('country', country);
  if (language) params.set('lang', language);
  if (targetKeywords.length) params.set('kw', targetKeywords.join(','));
  return `${KEYWORD_DENSITY_PATH}?${params.toString()}`;
}

/** The prefill in a query string, or null without a usable `app`. Unknown or bad values are dropped. */
export function readAuditPrefill(search: string): AuditPrefill | null {
  const params = new URLSearchParams(search);
  const app = (params.get('app') ?? '').trim();
  if (!app || app.length > MAX_APP_CHARS) return null;
  const country = (params.get('country') ?? '').trim().toLowerCase();
  const lang = (params.get('lang') ?? '').trim().toLowerCase();
  const language = LANGUAGES.find((l) => l.code === lang)?.code;
  const targetKeywords = [
    ...new Set(
      (params.get('kw') ?? '')
        .split(',')
        .map(cleanKeyword)
        .filter((k) => k && k.length <= MAX_TARGET_KEYWORD_CHARS),
    ),
  ].slice(0, LIMITS.maxTargets);
  return { app, country: COUNTRY.test(country) ? country : undefined, language, targetKeywords };
}
