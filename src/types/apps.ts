// Request and response shapes of the store app endpoints (/api/v1/apps/*).
// Must match the backend Pydantic models in backend/app/schemas/apps.py exactly (JSON keys are camelCase);
// each type has the same name as its model. StoreName and Device mirror backend/app/fetchers/base.py.

export type StoreName = 'appStore' | 'play';

/** Screenshot sets a store listing has: iPhone and iPad on the App Store, Android phone on Google Play. */
export type Device = 'iphone' | 'ipad' | 'android';

/** GET /api/v1/apps/search query string. */
export interface AppSearchQuery {
  /** 2..100 characters after trim. */
  q: string;
  store: StoreName;
  /** ISO 3166-1 alpha-2, any case; default "us". */
  country?: string;
  /** One of the supported listing languages (en, es, pt, fr, de, it, nl, ru, tr, id, hi, ar); default "en". */
  lang?: string;
  /** 1..10, default 8. */
  limit?: number;
}

/** One app as a search result shows it. */
export interface AppSummary {
  store: StoreName;
  /** App Store: numeric trackId as a string; Google Play: package name. */
  appId: string;
  title: string;
  developer: string;
  iconUrl: string;
  rating: number | null;
  ratingCount: number | null;
  /** Canonical store URL. */
  url: string;
}

/** GET /api/v1/apps/search response. */
export interface AppSearchResponse {
  results: AppSummary[];
}

/** POST /api/v1/apps/resolve body. */
export interface AppResolveRequest {
  /** 1..500 characters: a store link, a numeric App Store ID, an iOS bundle ID or an Android package name. */
  input: string;
  /** Required when `input` is not a link; a link names its own store. */
  store?: StoreName;
  /** Default "us". A country in the link wins; the response echoes the country used. */
  country?: string;
  /** Listing language, as for search. Google Play localises screenshots by it; the App Store ignores it. */
  lang?: string;
}

/** Screenshot URLs per device, in store order. */
export interface AppScreenshots {
  iphone: string[];
  ipad: string[];
  android: string[];
}

/** POST /api/v1/apps/resolve response: one app's listing in one country. */
export interface AppDetails extends AppSummary {
  country: string;
  screenshots: AppScreenshots;
  shortDescription: string | null;
  description: string | null;
  genre: string | null;
}
