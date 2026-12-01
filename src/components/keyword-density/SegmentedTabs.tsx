'use client';

import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

export const tabId = (prefix: string, value: string) => `${prefix}-tab-${value}`;
export const tabPanelId = (prefix: string, value: string) => `${prefix}-panel-${value}`;

/**
 * Segmented WAI-ARIA tablist with automatic activation: arrow keys, Home and End move focus and select,
 * skipping disabled tabs. Only the selected tab is in the tab order. Render the panel with `tabPanelId`.
 */
export function SegmentedTabs<T extends string>({
  label,
  idPrefix,
  items,
  value,
  onChange,
  className = '',
}: {
  label: string;
  idPrefix: string;
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const buttons = useRef(new Map<T, HTMLButtonElement>());
  const enabled = items.filter((item) => !item.disabled);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const current = enabled.findIndex((item) => item.value === value);
    const moves: Record<string, number> = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: enabled.length - 1 };
    if (!(e.key in moves) || !enabled.length) return;
    e.preventDefault();
    const next = enabled[(moves[e.key] + enabled.length) % enabled.length];
    onChange(next.value);
    buttons.current.get(next.value)?.focus();
  };

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className={`flex flex-wrap gap-1 rounded-[10px] bg-surface-subtle p-1 ${className}`}>
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              if (el) buttons.current.set(item.value, el);
              else buttons.current.delete(item.value);
            }}
            type="button"
            role="tab"
            id={tabId(idPrefix, item.value)}
            aria-selected={selected}
            // Only the selected tab's panel is rendered, so only it is referenced.
            aria-controls={selected ? tabPanelId(idPrefix, item.value) : undefined}
            tabIndex={selected ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onChange(item.value)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:text-caption ${
              selected ? 'bg-white text-fg shadow-sm' : 'text-fg-3 hover:text-fg disabled:hover:text-caption'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
