import type { FieldKey, DensityWarning } from '@/types/keywordDensity';
import { LIMITS } from '@/lib/keyword-density/stores';
import { Alert } from '../ui';
import { formatNumber } from './format';
import { WarningGroups } from './WarningGroups';

const words = (n: number) => `${formatNumber(n)} ${n === 1 ? 'word' : 'words'}`;

/**
 * Warnings grouped High / Medium / Low, each item with the keyword or field it is about. Below the engine's
 * minimum word count density is not judged, so the list says so instead of "no warnings".
 */
export function WarningsList({
  warnings,
  fieldLabels,
  totalWords,
  densityChecked,
}: {
  warnings: readonly DensityWarning[];
  fieldLabels: Partial<Record<FieldKey, string>>;
  totalWords: number;
  densityChecked: boolean;
}) {
  const shortTextNote = densityChecked ? null : (
    <Alert tone="info" testId="density-not-checked">
      Density checks need at least {words(LIMITS.minWordsForDensityCheck)} (this text has {formatNumber(totalWords)}), so keyword stuffing is not
      flagged yet. Add more text, such as your description, to check it.
    </Alert>
  );
  if (!warnings.length) return shortTextNote ?? <Alert tone="info">No warnings. Keyword use and field lengths look fine.</Alert>;

  return (
    <div className="space-y-4">
      {shortTextNote}
      <WarningGroups
        warnings={warnings}
        itemKey={(w, i) => `${w.code}-${w.keyword ?? ''}-${w.field ?? ''}-${i}`}
        tags={(w) => [...(w.keyword ? [`“${w.keyword}”`] : []), ...(w.field ? [fieldLabels[w.field] ?? w.field] : [])]}
      />
    </div>
  );
}
