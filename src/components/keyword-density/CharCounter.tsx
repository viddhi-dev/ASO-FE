import type { FieldStatus } from '@/types/keywordDensity';
import { fieldStatus } from '@/lib/keyword-density/stores';
import { formatNumber } from './format';

// Same tones as the green / amber / red Badge in ui.tsx (AA contrast on white).
const STATUS_CLASS: Readonly<Record<FieldStatus, string>> = {
  empty: 'text-caption',
  ok: 'text-emerald-700',
  near: 'text-amber-800',
  over: 'font-medium text-red-700',
};

const STATUS_TEXT: Readonly<Record<FieldStatus, string>> = {
  empty: '',
  ok: '',
  near: ', near the limit',
  over: ', over the limit',
};

/** "28 / 30" character counter; colour and screen-reader text follow the store limit status. */
export function CharCounter({ id, length, limit }: { id?: string; length: number; limit: number }) {
  const status = fieldStatus(length, limit);
  return (
    <span id={id} data-status={status} className={`shrink-0 text-xs tabular-nums ${STATUS_CLASS[status]}`}>
      {formatNumber(length)} / {formatNumber(limit)}
      {status === 'over' && <span aria-hidden> · {formatNumber(length - limit)} over</span>}
      <span className="sr-only">
        {' characters'}
        {STATUS_TEXT[status]}
        {status === 'over' ? ` by ${formatNumber(length - limit)}` : ''}
      </span>
    </span>
  );
}
