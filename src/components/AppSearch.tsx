'use client';

import { useId, useState, type KeyboardEvent } from 'react';
import { LoaderCircle, Search } from 'lucide-react';
import type { AppSummary } from '@/types/apps';
import { AppAvatar, inputClass } from './ui';

/**
 * Accessible combobox for store apps (WAI-ARIA combobox + listbox pattern). Controlled: the caller owns the text
 * (`query`), runs the search (debounced, see `useAppSearch`) and passes `results` (null = no search yet), so the
 * same box can also take a pasted store link. Arrow keys move, Enter picks, Escape closes.
 */
export function AppSearch({
  id,
  query,
  onQueryChange,
  results,
  loading,
  onSelect,
  onEnter,
  placeholder,
  disabled,
  invalid,
  describedBy,
  emptyText = 'No apps found',
}: {
  id: string;
  query: string;
  onQueryChange: (query: string) => void;
  results: readonly AppSummary[] | null;
  loading?: boolean;
  onSelect: (app: AppSummary) => void;
  /** Enter while no suggestion is open (for example to load a pasted link). */
  onEnter?: () => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  emptyText?: string;
}) {
  const listId = useId();
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(-1);

  // New results reopen the list on their first option, and screen readers hear how many there are.
  const [shownResults, setShownResults] = useState(results);
  const [status, setStatus] = useState('');
  if (results !== shownResults) {
    setShownResults(results);
    setDismissed(false);
    setActive(results?.length ? 0 : -1);
    setStatus(
      results === null
        ? ''
        : results.length
          ? `${results.length} ${results.length === 1 ? 'app' : 'apps'} found. Use the up and down arrow keys to choose.`
          : emptyText,
    );
  }

  const open = focused && !dismissed && results !== null;
  const count = results?.length ?? 0;

  const select = (app: AppSummary) => {
    setDismissed(true);
    onSelect(app);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && count) {
      e.preventDefault();
      setDismissed(false);
      setActive((a) => (a + 1) % count);
    } else if (e.key === 'ArrowUp' && count) {
      e.preventDefault();
      setDismissed(false);
      setActive((a) => (a - 1 + count) % count);
    } else if (e.key === 'Enter') {
      if (open && results?.[active]) {
        e.preventDefault();
        select(results[active]);
      } else if (onEnter) {
        e.preventDefault();
        onEnter();
      }
    } else if (e.key === 'Escape') {
      setDismissed(true);
    }
  };

  const optionId = (i: number) => `${listId}-opt-${i}`;

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        aria-autocomplete="list"
        aria-expanded={open && count > 0}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 && active < count ? optionId(active) : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={query}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => {
          setDismissed(false);
          onQueryChange(e.target.value);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={`${inputClass} h-11 pr-9 pl-9`}
      />
      {loading && <LoaderCircle className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-fg-3" aria-label="Searching" />}

      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
      {/* The empty state sits outside the listbox: a listbox may hold only options. */}
      {open && count === 0 && (
        <p className="absolute z-30 mt-1 w-full rounded-xl border border-stroke-subtle bg-white px-4 py-3 text-sm text-fg-3 shadow-panel" data-testid="app-search-empty">
          {emptyText}
        </p>
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label="App suggestions"
        hidden={!open || count === 0}
        className="absolute z-30 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-stroke-subtle bg-white p-1 shadow-panel"
      >
        {results?.map((app, i) => (
          <li
            key={`${app.store}-${app.appId}`}
            id={optionId(i)}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()} // keep focus so blur doesn't close before click
            onClick={() => select(app)}
            onMouseEnter={() => setActive(i)}
            className={`flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 ${i === active ? 'bg-accent-soft' : ''}`}
          >
            <AppAvatar name={app.title} iconUrl={app.iconUrl || undefined} size={32} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-fg" title={app.title} data-testid="app-option-name">
                {app.title}
              </p>
              <p className="truncate text-xs text-fg-3" title={app.developer}>
                {app.developer}
                {app.rating !== null ? ` · ★ ${app.rating.toFixed(1)}` : ''}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
