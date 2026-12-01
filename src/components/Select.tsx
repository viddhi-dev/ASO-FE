'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption<T extends string | number> {
  value: T;
  label: string;
  icon?: ReactNode;
}

/** Typed characters further apart than this start a new type-ahead prefix. */
const TYPE_AHEAD_RESET_MS = 700;

/**
 * Themed single select (WAI-ARIA select-only combobox): click or arrow keys, type-ahead by label, Enter/Space
 * picks, Escape closes.
 */
export function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
  className = '',
  labelClassName = 'text-xs text-fg-3',
}: {
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (v: T) => void;
  className?: string;
  labelClassName?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));
  const selected = options[selectedIndex];

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const show = () => {
    setActive(selectedIndex);
    setOpen(true);
  };
  const pick = (i: number) => {
    onChange(options[i].value);
    setOpen(false);
    // A pick ends the typed prefix: the next letter starts a new search, however soon it comes.
    typed.current = { text: '', at: 0 };
  };

  // Keep the active option visible in a long list (countries) while arrow keys or type-ahead move it.
  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active, id]);

  /**
   * Type-ahead (WAI-ARIA select-only combobox): typed characters within TYPE_AHEAD_RESET_MS form a prefix, and
   * the list opens on the first option, after the active one, whose label starts with it.
   */
  const typeAhead = (char: string) => {
    const now = Date.now();
    const prefix = (now - typed.current.at > TYPE_AHEAD_RESET_MS ? '' : typed.current.text) + char.toLowerCase();
    typed.current = { text: prefix, at: now };
    const start = open ? active : selectedIndex;
    // A repeated first letter cycles through the options with that letter.
    const from = prefix.length === 1 ? start + 1 : start;
    for (let step = 0; step < options.length; step++) {
      const i = (from + step) % options.length;
      if (options[i].label.toLowerCase().startsWith(prefix)) {
        setActive(i);
        setOpen(true);
        return true;
      }
    }
    return false;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const last = options.length - 1;
    const moves: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: last };
    const isPrintable = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
    // Space picks or opens, unless it continues a typed prefix ("United States").
    const continuesPrefix = e.key === ' ' && Date.now() - typed.current.at <= TYPE_AHEAD_RESET_MS && typed.current.text !== '';
    if (isPrintable && (e.key !== ' ' || continuesPrefix)) {
      e.preventDefault();
      typeAhead(e.key);
      return;
    }
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key in moves) {
      e.preventDefault();
      setActive(Math.min(last, Math.max(0, moves[e.key])));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(active);
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={root} className={`relative ${className}`}>
      <span id={`${id}-label`} className={labelClassName}>
        {label}
      </span>
      <button
        type="button"
        role="combobox"
        aria-labelledby={`${id}-label`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        className={`mt-1.5 flex h-10 w-full items-center gap-2 rounded-[10px] border bg-white px-3 text-left text-sm text-fg transition-colors focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent-soft ${
          open ? 'border-accent ring-3 ring-accent-soft' : 'border-stroke hover:border-stroke-strong'
        }`}
      >
        {selected?.icon}
        <span className="min-w-0 flex-1 truncate">{selected?.label}</span>
        <ChevronDown className={`size-4 shrink-0 text-caption transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-labelledby={`${id}-label`}
          className="absolute inset-x-0 z-30 mt-1 max-h-64 min-w-max overflow-auto rounded-xl border border-stroke-subtle bg-white p-1 shadow-panel"
        >
          {options.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <li
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()} // keep focus on the button
                onClick={() => pick(i)}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm ${
                  i === active ? 'bg-surface-subtle' : ''
                } ${isSelected ? 'font-medium text-accent-text' : 'text-fg-2'}`}
              >
                {o.icon}
                <span className="flex-1">{o.label}</span>
                <Check className={`size-4 shrink-0 ${isSelected ? 'text-accent' : 'invisible'}`} aria-hidden />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
