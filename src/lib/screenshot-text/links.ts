// Recognizes what the user typed in the "Find app" box: a store link or an app ID (resolved directly), a link we
// do not accept, or a search query. Mirrors backend/app/fetchers/links.py; the API re-checks everything.
import type { StoreName } from '@/types/apps';

export type AppInput =
  | { kind: 'query'; query: string }
  /** A store link or an app ID: resolve it with POST /apps/resolve. A link names its store and maybe a country. */
  | { kind: 'app'; input: string; store: StoreName; country: string | null; isLink: boolean }
  | { kind: 'unsupportedLink' };

const APPLE_HOSTS = new Set(['apps.apple.com', 'itunes.apple.com']);
const PLAY_HOST = 'play.google.com';
const PLAY_DETAILS_PATH = '/store/apps/details';
const MAX_APP_ID_DIGITS = 12;
const MAX_PACKAGE_CHARS = 255;
/** App Store IDs are 9-10 digits today; shorter numbers ("2048") are more likely a search. */
const MIN_APP_ID_DIGITS = 6;

const APPLE_PATH = new RegExp(`^/(?:([a-z]{2})/)?app/(?:[^/]+/)?id(\\d{1,${MAX_APP_ID_DIGITS}})/?$`, 'i');
const NUMERIC_ID = new RegExp(`^(?:id)?(\\d{${MIN_APP_ID_DIGITS},${MAX_APP_ID_DIGITS}})$`, 'i');
// Android package: dot-separated Java identifiers, at least two parts.
const PACKAGE = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/;
// iOS bundle ID: reverse-DNS, letters, digits and hyphens, at least two parts.
const BUNDLE_ID = /^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
// "com.example", "io.app.tracker": a lower-case first part, so a query like "Dr.Habit" stays a search.
const REVERSE_DNS_START = /^[a-z][a-z0-9]*\./;
const COUNTRY = /^[a-z]{2}$/;

/** Same rule as the backend: anything with a path, a query or a scheme is a link; "com.example.app" is an ID. */
export const looksLikeUrl = (text: string) => ['/', '?', '://', '#'].some((marker) => text.includes(marker));

const isPackage = (value: string) => value.length <= MAX_PACKAGE_CHARS && PACKAGE.test(value);

const country = (value: string | null | undefined): string | null => {
  const code = (value ?? '').trim().toLowerCase();
  return COUNTRY.test(code) ? code : null;
};

function parseUrl(text: string): AppInput {
  let url: URL;
  try {
    url = new URL(text.includes('://') ? text : `https://${text}`);
  } catch {
    return { kind: 'unsupportedLink' };
  }
  // Userinfo or an explicit port never appear in a real store link.
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return { kind: 'unsupportedLink' };
  const host = url.hostname.toLowerCase();

  if (APPLE_HOSTS.has(host)) {
    const match = APPLE_PATH.exec(url.pathname);
    if (!match) return { kind: 'unsupportedLink' };
    return { kind: 'app', input: text, store: 'appStore', country: country(match[1]), isLink: true };
  }
  if (host === PLAY_HOST) {
    if (url.pathname.replace(/\/+$/, '') !== PLAY_DETAILS_PATH) return { kind: 'unsupportedLink' };
    const id = (url.searchParams.get('id') ?? '').trim();
    if (!isPackage(id)) return { kind: 'unsupportedLink' };
    return { kind: 'app', input: text, store: 'play', country: country(url.searchParams.get('gl')), isLink: true };
  }
  return { kind: 'unsupportedLink' };
}

/**
 * Classifies the "Find app" input for the selected store. Links win over the store toggle (they name their own
 * store); an App Store ID or bundle ID needs the App Store selected, a package name Google Play.
 */
export function parseAppInput(raw: string, store: StoreName): AppInput {
  const text = raw.trim();
  if (!text) return { kind: 'query', query: '' };
  if (looksLikeUrl(text)) return parseUrl(text);
  if (/\s/.test(text)) return { kind: 'query', query: text };
  if (store === 'appStore') {
    if (NUMERIC_ID.test(text)) return { kind: 'app', input: text, store, country: null, isLink: false };
    if (REVERSE_DNS_START.test(text) && text.length <= MAX_PACKAGE_CHARS && BUNDLE_ID.test(text)) {
      return { kind: 'app', input: text, store, country: null, isLink: false };
    }
  } else if (REVERSE_DNS_START.test(text) && isPackage(text)) {
    return { kind: 'app', input: text, store, country: null, isLink: false };
  }
  return { kind: 'query', query: text };
}
