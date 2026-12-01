// State of the "Find app" tab: store, country, the search box (a name, a store link or an app ID), the picked
// app (resolved to its listing) and the device whose screenshots are read.
//
// Google Play localises screenshots by listing language, not by country: a Play listing is resolved in the
// screenshot language, the same lang the job API reads it in, so the preview shows what the job will read. The
// App Store ignores lang (the storefront decides), so it always asks in DEFAULT_STORE_LANG.
import { useState } from 'react';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import type { AppDetails, AppResolveRequest, AppSummary, Device, StoreName } from '@/types/apps';
import { useAppSearch, useResolveApp } from './api';
import { DEFAULT_COUNTRY, DEFAULT_STORE_LANG, SCREENSHOT_LIMITS, SEARCH_DEBOUNCE_MS, STORE_DEVICES } from './constants';
import { parseAppInput } from './links';

/** Screenshot URLs of one device, in store order. */
export const deviceScreenshots = (app: AppDetails, device: Device): readonly string[] => app.screenshots[device];

/** The device to read: the chosen one when the app has it, else the first of the store's devices with screenshots. */
export function pickDevice(app: AppDetails, chosen: Device | null): Device {
  const devices = STORE_DEVICES[app.store];
  if (chosen && devices.includes(chosen) && deviceScreenshots(app, chosen).length) return chosen;
  return devices.find((d) => deviceScreenshots(app, d).length > 0) ?? devices[0];
}

/** The listing language sent to /apps/resolve for this store (see the file comment). */
export const listingLang = (store: StoreName, language: string) => (store === 'play' ? language : DEFAULT_STORE_LANG);

type PickedRequest = Omit<AppResolveRequest, 'lang'>;

export function useFindApp(language: string) {
  const [store, setStoreState] = useState<StoreName>('appStore');
  const [country, setCountryState] = useState(DEFAULT_COUNTRY);
  const [query, setQueryState] = useState('');
  /** Set by picking a suggestion or pressing Enter on an app ID; a pasted link resolves without it. */
  const [picked, setPicked] = useState<PickedRequest | null>(null);
  const [chosenDevice, setDevice] = useState<Device | null>(null);

  const parsed = parseAppInput(query, store);
  // A link resolves once the box has been still for the debounce time, so typing one out does not send a request
  // per character (pasting is instant).
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
  const linkTarget: PickedRequest | null =
    picked === null && debouncedQuery === query && parsed.kind === 'app' && parsed.isLink
      ? { input: parsed.input, store: parsed.store, country }
      : null;
  const chosen = picked ?? linkTarget;
  // A new screenshot language re-resolves a Play listing (another query key), never an App Store one.
  const target: AppResolveRequest | null = chosen ? { ...chosen, lang: listingLang(chosen.store ?? store, language) } : null;

  const search = useAppSearch(target === null && parsed.kind === 'query' ? parsed.query : '', store, country);
  const resolve = useResolveApp(target);
  const app = target ? (resolve.data ?? null) : null;
  const device = app ? pickDevice(app, chosenDevice) : null;
  const screenshots = app && device ? deviceScreenshots(app, device) : [];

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
    setPicked({ input: summary.appId, store: summary.store, country });
    setDevice(null);
  };

  /** Enter in the box: load an app ID (links load by themselves). */
  const submitQuery = () => {
    if (parsed.kind === 'app') setPicked({ input: parsed.input, store: parsed.store, country });
  };

  const setStore = (next: StoreName) => {
    setStoreState(next);
    setPicked(null);
    setDevice(null);
  };

  const setCountry = (next: string) => {
    setCountryState(next);
    setPicked((p) => (p ? { ...p, country: next } : p));
  };

  const clear = () => {
    setQueryState('');
    setPicked(null);
    setDevice(null);
  };

  return {
    store,
    setStore,
    country,
    setCountry,
    query,
    setQuery,
    parsed,
    search,
    resolve,
    /** Whether a picked app or link is being (or was) resolved. */
    resolving: target !== null && resolve.isFetching,
    resolveError: target ? resolve.error : null,
    selectApp,
    submitQuery,
    clear,
    app,
    device,
    setDevice,
    /** Every screenshot of the device, and the ones a job reads (the first 10). */
    screenshots,
    readScreenshots: screenshots.slice(0, SCREENSHOT_LIMITS.maxFiles),
  };
}

export type FindAppState = ReturnType<typeof useFindApp>;
