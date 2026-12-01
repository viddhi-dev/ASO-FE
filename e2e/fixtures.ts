// Shared Playwright fixtures and site data for the e2e specs.
import { test as base, expect, type Locator, type Page } from '@playwright/test';

/** Matches the footer badge's liveness call through the Next.js /api rewrite. */
export const HEALTH_ROUTE = '**/api/v1/health';
// A version the real backend never returns: if a mock is missing or broken, a spec that runs against the live
// API (local `pnpm dev` with Docker up) fails instead of passing on the real response.
export const HEALTH_OK = { status: 'ok', version: '0.0.0-e2e' } as const;

export const TOOLS_PATH = '/tools';
export const SITE_NAME = 'ASO Toolkit';
/** A path no route serves; it renders app/not-found.tsx with a 404 status. */
export const NOT_FOUND_PATH = '/this-page-does-not-exist';

export interface PublicPage {
  path: string;
  /** Full document title, including the " | ASO Toolkit" suffix from the layout template. */
  title: string;
}

export interface ToolPage extends PublicPage {
  /** Card heading, header link text and the page <h1>. */
  name: string;
  /** The page still shows the ToolComingSoon placeholder instead of the interactive tool. */
  comingSoon: boolean;
  /** Name of the tool's main button (only for tools that are live). */
  primaryAction: string;
}

export const TOOL_PAGES: readonly ToolPage[] = [
  {
    path: '/tools/aso-keyword-density-checker',
    name: 'ASO Keyword Density Checker',
    comingSoon: false,
    primaryAction: 'Audit app',
    title: `Free ASO Keyword Density Checker for App Store & Play Store | ${SITE_NAME}`,
  },
  {
    path: '/tools/app-screenshot-text-extractor',
    name: 'App Screenshot Text Extractor',
    comingSoon: false,
    primaryAction: 'Extract text',
    title: `Free App Screenshot Text Extractor for App Store & Play Store | ${SITE_NAME}`,
  },
];

/** Every public, indexable page with its exact title (the sitemap must list exactly these paths). */
export const PUBLIC_PAGES: readonly PublicPage[] = [
  // The home page has no title of its own: it gets the layout's default title.
  { path: '/', title: `Free ASO Tools for App Store & Google Play | ${SITE_NAME}` },
  { path: TOOLS_PATH, title: `All ASO tools | ${SITE_NAME}` },
  ...TOOL_PAGES,
];

export const PUBLIC_PATHS: readonly string[] = PUBLIC_PAGES.map((p) => p.path);

/** Tailwind `lg`: below this width the header hides the per-tool links (SiteHeader). */
export const LG_BREAKPOINT_PX = 1024;

/** The footer "API connected / API offline / Checking API…" badge (ApiStatus). */
export const apiStatusBadge = (page: Page): Locator => page.getByRole('contentinfo').getByRole('status');

/** Escapes a literal string for use inside a RegExp (URL paths contain "." and "/"). */
export const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A URL whose path is exactly `path` (any origin, optional query or hash). */
export const urlWithPath = (path: string): RegExp => new RegExp(`^https?://[^/]+${escapeRegExp(path)}(?:[?#].*)?$`);

interface E2EOptions {
  /**
   * Answer GET /api/v1/health with HEALTH_OK so specs do not depend on the backend (CI runs without it).
   * Turn off with `test.use({ mockHealthApi: false })` for tests that need the real API.
   */
  mockHealthApi: boolean;
}

export const test = base.extend<E2EOptions>({
  mockHealthApi: [true, { option: true }],
  page: async ({ page, mockHealthApi }, provide) => {
    if (mockHealthApi) {
      await page.route(HEALTH_ROUTE, (route) => route.fulfill({ json: HEALTH_OK }));
    }
    await provide(page);
  },
});

export { expect };
