// State of Tool 1's "App search" tab: store, country, the search box (an app name, a store link or an app ID) and
// the app to audit. Unlike Tool 2's picker it never resolves the listing itself: POST /keyword-density/app does.
import { useState } from 'react';
import type { AppSummary, StoreName } from '@/types/apps';
import { useAppSearch } from '@/lib/screenshot-text/api';
import { DEFAULT_COUNTRY } from '@/lib/screenshot-text/constants';
import { parseAppInput } from '@/lib/screenshot-text/links';

/** What the audit request needs to find the app. */
export interface AppTarget {
  input: string;
  store: StoreName;
  /** Shown in the box: the picked app's name or the pasted link. */
  label: string;
  iconUrl?: string;
}

export function useAppPicker() {
  const [store, setStoreState] = useState<StoreName>('appStore');
  const [country, setCountryState] = useState(DEFAULT_COUNTRY);
  const [query, setQueryState] = useState('');
  /** Set by picking a suggestion or pressing Enter on an app ID; a pasted link is a target by itself. */
  const [picked, setPicked] = useState<AppTarget | null>(null);

  const parsed = parseAppInput(query, store);
  const linkTarget: AppTarget | null = parsed.kind === 'app' && parsed.isLink ? { input: parsed.input, store: parsed.store, label: query.trim() } : null;
  const target = picked ?? linkTarget;
  const search = useAppSearch(target === null && parsed.kind === 'query' ? parsed.query : '', store, country);

  const setQuery = (next: string) => {
    setQueryState(next);
    setPicked(null);
    // A link names its store and maybe its country: the toggles follow it.
    const link = parseAppInput(next, store);
    if (link.kind === 'app' && link.isLink) {
      setStoreState(link.store);
      if (link.country) setCountryState(link.country);
    }
  };

  const selectApp = (summary: AppSummary) => {
    setQueryState(summary.title);
    setPicked({ input: summary.appId, store: summary.store, label: summary.title, iconUrl: summary.iconUrl || undefined });
  };

  /** Enter in the box: take an app ID as the target (links already are). */
  const submitQuery = () => {
    if (parsed.kind === 'app' && !parsed.isLink) setPicked({ input: parsed.input, store: parsed.store, label: parsed.input });
  };

  const setStore = (next: StoreName) => {
    setStoreState(next);
    setPicked(null);
  };

  const clear = () => {
    setQueryState('');
    setPicked(null);
  };

  return { store, setStore, country, setCountry: setCountryState, query, setQuery, parsed, search, selectApp, submitQuery, clear, target };
}

export type AppPickerState = ReturnType<typeof useAppPicker>;
