'use client';

import { useId } from 'react';
import type { Store } from '@/types/keywordDensity';
import { STORE_LABELS, STORES } from '@/lib/keyword-density/stores';

/**
 * Store segmented control: native radios in a radiogroup (arrow keys move the choice). Tool 1 shows
 * Play Store | App Store; Tool 2 passes its own order and labels.
 */
export function StoreToggle({
  value,
  onChange,
  stores = STORES,
  labels = STORE_LABELS,
  label = 'Store',
}: {
  value: Store;
  onChange: (store: Store) => void;
  stores?: readonly Store[];
  labels?: Readonly<Record<Store, string>>;
  label?: string;
}) {
  const id = useId();
  return (
    <div>
      <span id={`${id}-label`} className="text-sm font-medium text-fg">
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={`${id}-label`} className="mt-1.5 flex gap-1 rounded-[10px] bg-surface-subtle p-1">
        {stores.map((store) => (
          <label key={store} className="relative flex-1 cursor-pointer sm:flex-none">
            <input
              type="radio"
              name={`${id}-store`}
              value={store}
              checked={value === store}
              onChange={() => onChange(store)}
              // Invisible but full-size over the segment, so a click or tap lands on the radio itself.
              className="peer absolute inset-0 m-0 size-full cursor-pointer appearance-none opacity-0"
            />
            <span className="pointer-events-none flex h-8 items-center justify-center rounded-lg px-3 text-sm font-medium whitespace-nowrap text-fg-3 transition-colors peer-checked:bg-white peer-checked:text-fg peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent hover:text-fg">
              {labels[store]}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
