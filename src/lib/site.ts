// Site-wide constants. NEXT_PUBLIC_SITE_URL is inlined at build time.
import type { Metadata } from 'next';

export const SITE_NAME = 'ASO Toolkit';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3100').replace(/\/+$/, '');

/** Absolute URL for a site path, e.g. absoluteUrl('/tools') -> https://…/tools. */
export const absoluteUrl = (path = '/') => `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;

/**
 * Open Graph fields every page shares. Next.js merges `openGraph` shallowly: a page that sets its own
 * `openGraph` replaces the layout's whole object, so spread this in or og:type and og:site_name disappear.
 */
export const OPEN_GRAPH_BASE = { type: 'website', siteName: SITE_NAME } as const satisfies Metadata['openGraph'];
