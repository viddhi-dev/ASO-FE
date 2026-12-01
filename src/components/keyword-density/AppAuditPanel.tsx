'use client';

import { useMemo } from 'react';
import { CircleCheck } from 'lucide-react';
import type { AppPickerState } from '@/lib/keyword-density/useAppPicker';
import { STORE_LABELS, STORES } from '@/lib/screenshot-text/constants';
import { storeCountryOptions } from '@/lib/countries';
import { AppSearch } from '../AppSearch';
import { Select } from '../Select';
import { Button } from '../ui';
import { StoreToggle } from './StoreToggle';

const UNSUPPORTED_LINK = 'Paste an App Store link (apps.apple.com) or a Google Play link (play.google.com).';
const SEARCH_HINT = 'Type an app name and pick it, or paste a store link or app ID.';

/** "App search" tab inputs: store, country and an app name search that also takes a store link or an app ID. */
export function AppAuditPanel({ state, idPrefix }: { state: AppPickerState; idPrefix: string }) {
  const countries = useMemo(() => storeCountryOptions(), []);
  const searchId = `${idPrefix}-app-search`;
  const hintId = `${searchId}-hint`;
  const { parsed, search, target } = state;
  const unsupported = parsed.kind === 'unsupportedLink';
  const idWaiting = parsed.kind === 'app' && !parsed.isLink && target === null;

  let hint = SEARCH_HINT;
  if (unsupported) hint = UNSUPPORTED_LINK;
  else if (idWaiting) hint = 'Looks like an app ID. Press Enter to use it.';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <StoreToggle value={state.store} onChange={state.setStore} stores={STORES} labels={STORE_LABELS} />
        <Select label="Country" labelClassName="text-sm font-medium text-fg" className="w-full sm:w-64" value={state.country} options={countries} onChange={state.setCountry} />
      </div>
      <div>
        <label htmlFor={searchId} className="text-sm font-medium text-fg">
          App
        </label>
        <div className="mt-1.5">
          <AppSearch
            id={searchId}
            query={state.query}
            onQueryChange={state.setQuery}
            results={search.results}
            loading={search.loading}
            onSelect={state.selectApp}
            onEnter={state.submitQuery}
            placeholder="App name, store link or app ID"
            invalid={unsupported}
            describedBy={hintId}
            emptyText={`No ${STORE_LABELS[state.store]} apps found`}
          />
        </div>
        {target ? (
          <p id={hintId} className="mt-1 flex items-center gap-1 text-xs text-emerald-700" data-testid="app-target">
            <CircleCheck className="size-3.5" aria-hidden /> Ready to audit: {target.label}
          </p>
        ) : (
          <p id={hintId} aria-live="polite" className={`mt-1 text-xs ${unsupported ? 'font-medium text-red-700' : 'text-caption'}`}>
            {hint}
          </p>
        )}
        {idWaiting && (
          <Button variant="secondary" size="sm" className="mt-2" onClick={state.submitQuery}>
            Use this ID
          </Button>
        )}
        {search.error && <p className="mt-1 text-xs font-medium text-red-700">App search failed. Try again, or paste the store link.</p>}
      </div>
    </div>
  );
}
