'use client';

import { useCallback, useState, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { ToastContext, type ToastMessage } from '@/hooks/useToast';

type Toast = ToastMessage & { id: number };

const STYLES = {
  success: { icon: CircleCheck, cls: 'text-positive' },
  info: { icon: Info, cls: 'text-sky-600' },
  warn: { icon: TriangleAlert, cls: 'text-amber-600' },
  error: { icon: CircleAlert, cls: 'text-red-600' },
} as const;

let nextId = 1;
const LIFETIME_MS = 4500;

/** Bottom-right toast stack; `useToast()` returns the notify function. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));

  const notify = useCallback((msg: ToastMessage) => {
    const id = nextId++;
    setToasts((t) => [...t, { ...msg, id }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), LIFETIME_MS);
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6" aria-live="polite">
        {toasts.map((t) => {
          const { icon: Icon, cls } = STYLES[t.severity];
          return (
            <div
              key={t.id}
              role={t.severity === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-stroke-subtle bg-white p-3 shadow-panel"
            >
              <Icon className={`mt-0.5 size-5 shrink-0 ${cls}`} aria-hidden />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium text-fg">{t.summary}</p>
                {t.detail && <p className="mt-0.5 text-fg-3">{t.detail}</p>}
              </div>
              <button type="button" onClick={() => dismiss(t.id)} className="rounded p-0.5 text-fg-3 hover:bg-surface-subtle" aria-label="Dismiss notification">
                <X className="size-4" aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
