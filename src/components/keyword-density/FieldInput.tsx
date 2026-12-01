import type { UseFormRegisterReturn } from 'react-hook-form';
import { NOT_INDEXED_LABEL } from '@/lib/keyword-density/content';
import { charLength } from '@/lib/keyword-density/stores';
import { Badge, inputClass } from '../ui';
import { CharCounter } from './CharCounter';

/** One labelled store field (or the paste box) with a live character counter against its limit. */
export function FieldInput({
  id,
  label,
  limit,
  value,
  registration,
  indexed = true,
  hint,
  error,
  rows,
  placeholder,
  className = '',
}: {
  id: string;
  label: string;
  limit: number;
  value: string;
  registration: UseFormRegisterReturn;
  indexed?: boolean;
  hint?: string;
  error?: string;
  /** Renders a textarea with this many rows; a single-line input when omitted. */
  rows?: number;
  placeholder?: string;
  className?: string;
}) {
  const counterId = `${id}-count`;
  const messageId = `${id}-message`;
  const describedBy = [counterId, error || hint ? messageId : null].filter(Boolean).join(' ');
  const common = {
    id,
    ...registration,
    placeholder,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
    spellCheck: true,
  };

  return (
    <div className={`min-w-0 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={id} className="text-sm font-medium text-fg">
            {label}
          </label>
          {!indexed && <Badge tone="gray">{NOT_INDEXED_LABEL}</Badge>}
        </div>
        <CharCounter id={counterId} length={charLength(value)} limit={limit} />
      </div>
      {rows ? (
        <textarea rows={rows} {...common} className={`${inputClass} mt-1.5 resize-y leading-relaxed`} />
      ) : (
        <input type="text" autoComplete="off" {...common} className={`${inputClass} mt-1.5`} />
      )}
      {(error || hint) && (
        <p id={messageId} className={`mt-1 text-xs ${error ? 'font-medium text-red-700' : 'text-caption'}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
