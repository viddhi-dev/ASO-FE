import type { WasteCheck } from '@/types/keywordDensity';
import { WarningGroups } from './WarningGroups';

const chars = (n: number) => `${n} ${n === 1 ? 'char' : 'chars'}`;

/** App Store waste check: characters spent on words Apple already indexes, grouped by severity. */
export function WasteCheckList({ waste }: { waste: WasteCheck }) {
  if (!waste.issues.length) {
    return (
      <p className="text-sm text-fg-2" data-testid="waste-none">
        No wasted characters: no repeated words across the app name, subtitle and keyword field.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-fg-2" data-testid="waste-summary">
        <span className="font-medium text-fg">
          {waste.wastedChars} {waste.wastedChars === 1 ? 'character' : 'characters'}
        </span>{' '}
        could hold new keywords instead.
      </p>
      <WarningGroups
        warnings={waste.issues}
        idPrefix="waste"
        itemKey={(issue, i) => `${issue.code}-${issue.word ?? i}`}
        tags={(issue) => [...(issue.word ? [issue.word] : []), chars(issue.wastedChars)]}
      />
    </div>
  );
}
