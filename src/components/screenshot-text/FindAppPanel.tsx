'use client';

import { useId, useMemo } from 'react';
import { ExternalLink, LoaderCircle, RotateCcw, Upload, X } from 'lucide-react';
import type { Device } from '@/types/apps';
import { ApiError } from '@/lib/api';
import { screenshotErrorMessage } from '@/lib/screenshot-text/api';
import { DEVICE_LABELS, SCREENSHOT_LIMITS, STORE_DEVICES, STORE_LABELS, STORES } from '@/lib/screenshot-text/constants';
import { COPY } from '@/lib/screenshot-text/content';
import type { FindAppState } from '@/lib/screenshot-text/useFindApp';
import { countryLabel, storeCountryOptions } from '@/lib/countries';
import { AppSearch } from '../AppSearch';
import { Select } from '../Select';
import { Alert, AppAvatar, Button } from '../ui';
import { StoreToggle } from '../keyword-density/StoreToggle';

const UNSUPPORTED_LINK = 'Paste an App Store link (apps.apple.com) or a Google Play link (play.google.com).';

/** An API failure, with "Upload screenshots instead" when the store is down (or rate limited). */
function StoreError({ error, onRetry, onUseUpload, testId }: { error: unknown; onRetry?: () => void; onUseUpload: () => void; testId: string }) {
  const storeDown = error instanceof ApiError && (error.code === 'STORE_UNAVAILABLE' || error.status >= 500);
  return (
    <Alert tone="error" testId={testId}>
      <p className="text-sm">{screenshotErrorMessage(error)}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {storeDown && (
          <Button variant="secondary" size="sm" icon={<Upload className="size-4" aria-hidden />} onClick={onUseUpload}>
            Upload screenshots instead
          </Button>
        )}
        {onRetry && (
          <Button variant="ghost" size="sm" icon={<RotateCcw className="size-4" aria-hidden />} onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </Alert>
  );
}

function DeviceChoice({ state }: { state: FindAppState }) {
  const id = useId();
  const { app, device } = state;
  if (!app || !device) return null;
  const devices = STORE_DEVICES[app.store];
  if (devices.length === 1) {
    return <p className="text-sm text-fg-2">{DEVICE_LABELS[devices[0]]} screenshots</p>;
  }
  return (
    <fieldset>
      <legend id={`${id}-legend`} className="text-sm font-medium text-fg">
        Device
      </legend>
      <div className="mt-1.5 flex w-fit gap-1 rounded-[10px] bg-surface-subtle p-1">
        {devices.map((d: Device) => {
          const count = app.screenshots[d].length;
          return (
            <label key={d} className="relative cursor-pointer">
              <input
                type="radio"
                name={`${id}-device`}
                value={d}
                checked={device === d}
                disabled={count === 0}
                onChange={() => state.setDevice(d)}
                className="peer absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
              />
              <span className="pointer-events-none flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-fg-3 transition-colors peer-checked:bg-white peer-checked:text-fg peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent peer-disabled:text-caption">
                {DEVICE_LABELS[d]}
                <span className="text-xs tabular-nums">({count})</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The picked app: icon, title, developer, store link, device choice and a strip of the screenshots to read. */
function PickedApp({ state, onClear }: { state: FindAppState; onClear: () => void }) {
  const { app, device, screenshots, readScreenshots } = state;
  if (!app) return null;
  return (
    <section aria-label="Selected app" className="space-y-4 rounded-xl border border-stroke-subtle bg-page-alt p-3 sm:p-4" data-testid="picked-app">
      <div className="flex items-start gap-3">
        <AppAvatar name={app.title} iconUrl={app.iconUrl || undefined} size={48} />
        <div className="min-w-0 flex-1">
          {/* One app, with room to wrap: two lines, so similar titles can be told apart. */}
          <p className="line-clamp-2 font-medium break-words text-fg" title={app.title}>
            {app.title}
          </p>
          <p className="line-clamp-2 text-sm break-words text-fg-3" title={app.developer}>
            {app.developer}
          </p>
          <p className="mt-0.5 text-xs text-caption">
            {STORE_LABELS[app.store]} · {countryLabel(app.country)}
            {app.genre ? ` · ${app.genre}` : ''}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <a
            href={app.url}
            target="_blank"
            rel="noopener noreferrer"
            className="grid size-8 place-items-center rounded-[10px] text-fg-3 hover:bg-surface-subtle hover:text-fg"
            aria-label={`Open ${app.title} in the ${STORE_LABELS[app.store]} (new tab)`}
            title="Open in store"
          >
            <ExternalLink className="size-4" aria-hidden />
          </a>
          <Button variant="ghost" size="sm" className="w-8 px-0!" aria-label="Choose another app" title="Choose another app" icon={<X className="size-4" aria-hidden />} onClick={onClear} />
        </div>
      </div>

      <DeviceChoice state={state} />

      {readScreenshots.length ? (
        <div className="space-y-2">
          <p className="text-xs text-fg-3" data-testid="screenshot-count">
            {screenshots.length > SCREENSHOT_LIMITS.maxFiles
              ? `The first ${SCREENSHOT_LIMITS.maxFiles} of ${screenshots.length} screenshots will be read.`
              : `${readScreenshots.length} ${readScreenshots.length === 1 ? 'screenshot' : 'screenshots'} will be read.`}
          </p>
          <ol className="flex gap-2 overflow-x-auto pb-1" aria-label="Screenshots that will be read">
            {readScreenshots.map((url, i) => (
              <li key={url} className="shrink-0">
                {/* Store CDN images (mzstatic, play-lh); next/image would need every host allow-listed. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`Screenshot ${i + 1}`} loading="lazy" referrerPolicy="no-referrer" className="h-40 w-auto rounded-lg border border-stroke-subtle bg-white object-contain" />
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <Alert tone="warn" testId="no-screenshots">
          This app has no {device ? DEVICE_LABELS[device] : ''} screenshots in this country. Pick another device or country, or upload screenshots.
        </Alert>
      )}
    </section>
  );
}

/** "Find app" tab: store, country, an app name search that also takes a pasted store link or an app ID. */
export function FindAppPanel({ state, idPrefix, onUseUpload }: { state: FindAppState; idPrefix: string; onUseUpload: () => void }) {
  const countries = useMemo(() => storeCountryOptions(), []);
  const searchId = `${idPrefix}-app-search`;
  const hintId = `${searchId}-hint`;
  const { parsed, search } = state;
  const unsupported = parsed.kind === 'unsupportedLink';
  const idWaiting = parsed.kind === 'app' && !parsed.isLink && !state.app && !state.resolving && !state.resolveError;

  let hint: string = COPY.searchHint;
  if (unsupported) hint = UNSUPPORTED_LINK;
  else if (idWaiting) hint = 'Looks like an app ID. Press Enter to load it.';
  else if (parsed.kind === 'app' && parsed.isLink && !state.app && !state.resolveError) hint = 'Store link found. Loading the app…';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <StoreToggle value={state.store} onChange={state.setStore} stores={STORES} labels={STORE_LABELS} />
        <Select label="Country" labelClassName="text-sm font-medium text-fg" className="w-full sm:w-64" value={state.country} options={countries} onChange={state.setCountry} />
      </div>

      <div>
        <label htmlFor={searchId} className="text-sm font-medium text-fg">
          {COPY.searchLabel}
        </label>
        <div className="mt-1.5">
          <AppSearch
            id={searchId}
            query={state.query}
            onQueryChange={state.setQuery}
            results={search.results}
            loading={search.loading || state.resolving}
            onSelect={state.selectApp}
            onEnter={state.submitQuery}
            placeholder={COPY.searchPlaceholder}
            invalid={unsupported}
            describedBy={hintId}
            emptyText={`No ${STORE_LABELS[state.store]} apps found`}
          />
        </div>
        <p id={hintId} aria-live="polite" className={`mt-1 text-xs ${unsupported ? 'font-medium text-red-700' : 'text-caption'}`}>
          {hint}
        </p>
        {idWaiting && (
          <Button variant="secondary" size="sm" className="mt-2" onClick={state.submitQuery}>
            Load app
          </Button>
        )}
      </div>

      {search.error && <StoreError error={search.error} onRetry={() => void search.refetch()} onUseUpload={onUseUpload} testId="search-error" />}
      {state.resolveError && <StoreError error={state.resolveError} onRetry={() => void state.resolve.refetch()} onUseUpload={onUseUpload} testId="resolve-error" />}
      {state.resolving && !state.app && (
        <p className="flex items-center gap-2 text-sm text-fg-3" role="status">
          <LoaderCircle className="size-4 animate-spin" aria-hidden /> Loading the app listing…
        </p>
      )}
      <PickedApp
        state={state}
        onClear={() => {
          // The X button unmounts with the picked app: send focus back to the search box.
          state.clear();
          document.getElementById(searchId)?.focus();
        }}
      />
    </div>
  );
}
