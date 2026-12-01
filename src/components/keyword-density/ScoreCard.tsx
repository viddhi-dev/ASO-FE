import { CircleCheck, CircleDashed, CircleMinus, CircleX, type LucideIcon } from 'lucide-react';
import type { AsoScore, ScoreStatus } from '@/types/keywordDensity';
import { Badge } from '../ui';
import { SEVERITY, SEVERITY_ORDER } from './format';

const STATUS: Readonly<Record<ScoreStatus, { icon: LucideIcon; cls: string; label: string }>> = {
  pass: { icon: CircleCheck, cls: 'text-emerald-600', label: 'Passed' },
  partial: { icon: CircleMinus, cls: 'text-amber-600', label: 'Partly passed' },
  fail: { icon: CircleX, cls: 'text-red-600', label: 'Failed' },
  notChecked: { icon: CircleDashed, cls: 'text-caption', label: 'Not checked' },
};

/** Score bands: 80+ good, 50-79 fair, below 50 poor. */
export function scoreBand(total: number): { label: string; ring: string; text: string } {
  if (total >= 80) return { label: 'Good', ring: 'stroke-emerald-500', text: 'text-emerald-700' };
  if (total >= 50) return { label: 'Fair', ring: 'stroke-amber-500', text: 'text-amber-700' };
  return { label: 'Poor', ring: 'stroke-red-500', text: 'text-red-700' };
}

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
export const formatPoints = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function ScoreGauge({ total, size = 'lg' }: { total: number; size?: 'sm' | 'lg' }) {
  const band = scoreBand(total);
  const box = size === 'lg' ? 'size-32' : 'size-12';
  return (
    <div className={`relative shrink-0 ${box}`} role="img" aria-label={`ASO Text Score ${total} out of 100, ${band.label.toLowerCase()}`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="10" className="stroke-surface-subtle" />
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - total / 100)}
          className={band.ring}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
        <span className={`font-semibold tabular-nums text-fg ${size === 'lg' ? 'text-3xl' : 'text-sm'}`}>{total}</span>
        {size === 'lg' && <span className={`text-xs font-medium ${band.text}`}>{band.label}</span>}
      </div>
    </div>
  );
}

/** ASO Text Score: the gauge, every item with its points, and the fix list (high priority first). */
export function ScoreCard({ score }: { score: AsoScore }) {
  const partial = score.checkedMax < score.maxPoints;
  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start" data-testid="score-total">
        <ScoreGauge total={score.total} />
        <div className="min-w-0 flex-1 space-y-1 text-sm text-fg-2">
          <p>
            {score.primaryKeyword ? (
              <>
                Main keyword: <span className="font-medium text-fg">“{score.primaryKeyword}”</span>
              </>
            ) : (
              'Add target keywords for the full score.'
            )}
          </p>
          <p className="text-caption" data-testid="score-basis">
            {partial
              ? `${formatPoints(score.earned)} of ${score.checkedMax} points earned. Based on the ${score.checkedMax} of ${score.maxPoints} points we could check.`
              : `${formatPoints(score.earned)} of ${score.maxPoints} points earned.`}
          </p>
        </div>
      </div>

      <ul className="divide-y divide-stroke-subtle rounded-xl border border-stroke-subtle" aria-label="Score items">
        {score.items.map((item) => {
          const { icon: Icon, cls, label } = STATUS[item.status];
          return (
            <li key={item.id} className="flex items-start gap-3 px-3 py-2.5 text-sm" data-testid={`score-item-${item.id}`}>
              <Icon className={`mt-0.5 size-4 shrink-0 ${cls}`} aria-label={label} role="img" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-fg">{item.label}</p>
                <p className="break-words text-fg-3">{item.message}</p>
              </div>
              <span className="shrink-0 text-right text-xs tabular-nums text-fg-2">
                {item.status === 'notChecked' ? '–' : formatPoints(item.points)} / {item.max}
              </span>
            </li>
          );
        })}
      </ul>

      {score.fixes.length > 0 && (
        <section aria-labelledby="score-fixes-heading">
          <h4 id="score-fixes-heading" className="text-sm font-medium text-fg">
            How to improve
          </h4>
          <ol className="mt-2 space-y-2" data-testid="score-fixes">
            {SEVERITY_ORDER.flatMap((priority) =>
              score.fixes
                .filter((fix) => fix.priority === priority)
                .map((fix) => (
                  <li key={`${fix.item}-${fix.message}`} className="flex items-start gap-2 rounded-lg border border-stroke-subtle bg-white px-3 py-2 text-sm">
                    <Badge tone={SEVERITY[priority].tone}>{SEVERITY[priority].label}</Badge>
                    <p className="min-w-0 flex-1 break-words text-fg-2">{fix.message}</p>
                    {fix.pointsLost > 0 && <span className="shrink-0 text-xs tabular-nums text-caption">+{formatPoints(fix.pointsLost)} pts</span>}
                  </li>
                )),
            )}
          </ol>
        </section>
      )}
    </div>
  );
}
