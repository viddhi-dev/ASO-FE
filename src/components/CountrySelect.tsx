'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { inputClass } from './ui';

export interface Option {
  label: string;
  value: string;
}

/** Multi-select with search; selected values shown as removable chips. */
export function CountrySelect({
  id,
  value,
  options,
  onChange,
  max,
  disabled,
  invalid,
  placeholder = 'Select countries',
}: {
  id: string;
  value: string[];
  options: Option[];
  onChange: (v: string[]) => void;
  max: number;
  disabled?: boolean;
  invalid?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const label = (v: string) => options.find((o) => o.value === v)?.label ?? v.toUpperCase();
  // Selected countries first, then the rest in storefront order.
  const visible = options
    .filter((o) => o.label.toLowerCase().includes(filter.trim().toLowerCase()))
    .sort((a, b) => Number(value.includes(b.value)) - Number(value.includes(a.value)));
  const atMax = value.length >= max;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  return (
    <div ref={root} className="relative" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <div
        className={`flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border bg-white px-2 py-1.5 ${invalid ? 'border-red-400' : 'border-stroke-subtle'} ${disabled ? 'bg-surface-subtle' : ''}`}
      >
        {value.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-md bg-accent-soft py-0.5 pr-1 pl-2 text-xs font-medium text-accent-text">
            {label(v)}
            <button type="button" disabled={disabled} onClick={() => toggle(v)} className="rounded p-0.5 hover:bg-accent-soft" aria-label={`Remove ${label(v)}`}>
              <X className="size-3" aria-hidden />
            </button>
          </span>
        ))}
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="true"
          onClick={() => setOpen((o) => !o)}
          className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-fg-2 hover:bg-surface-subtle"
        >
          {value.length ? 'Add' : placeholder}
          <ChevronDown className="size-4" aria-hidden />
        </button>
      </div>

      {open && (
        <div className="absolute right-0 z-30 mt-1 w-72 max-w-[calc(100vw-2.5rem)] rounded-xl border border-stroke-subtle bg-white p-2 shadow-panel">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
            <input autoFocus value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search countries" aria-label="Search countries" className={`${inputClass} pl-8`} />
          </div>
          <p className="px-1 pt-2 text-xs text-fg-3">
            {value.length} of {max} selected
          </p>
          <ul className="mt-1 max-h-60 overflow-auto" aria-label="Countries">
            {visible.map((o) => {
              const checked = value.includes(o.value);
              return (
                <li key={o.value}>
                  <label className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${!checked && atMax ? 'text-disabled' : 'cursor-pointer hover:bg-surface-subtle'}`}>
                    <input type="checkbox" className="sr-only" checked={checked} disabled={!checked && atMax} onChange={() => toggle(o.value)} />
                    <span className={`grid size-4 place-items-center rounded border ${checked ? 'border-accent bg-accent text-white' : 'border-stroke-strong'}`} aria-hidden>
                      {checked && <Check className="size-3" />}
                    </span>
                    {o.label}
                  </label>
                </li>
              );
            })}
            {!visible.length && <li className="px-2 py-1.5 text-sm text-fg-3">No matching country</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
