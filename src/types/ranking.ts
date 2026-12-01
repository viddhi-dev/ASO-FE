// Store/app domain types shared by components (ported from the theme project). Store apps: types/apps.ts.

export interface Storefront {
  code: string;
  name: string;
  region: string;
}

/** One keyword x country result row, rendered by ResultsTable. */
export interface JobItem {
  keyword: string;
  country: string;
  status: 'pending' | 'done' | 'failed';
  position: number | null;
  source: string | null;
  error: string | null;
}
