import type { LanguageCode } from '@/types/keywordDensity';
import { LANGUAGES } from '@/lib/keyword-density/stores';
import { Select } from '../Select';

const DEFAULT_OPTIONS = LANGUAGES.map((l) => ({ value: l.code, label: l.name }));

/**
 * Text language: picks the stop-word list and lemmatizer on the server (Tool 1), or the OCR language (Tool 2,
 * which passes its own `languages`).
 */
export function LanguageSelect<T extends string = LanguageCode>({
  value,
  onChange,
  languages,
  label = 'Language',
}: {
  value: T;
  onChange: (code: T) => void;
  /** Defaults to the keyword engine's languages. */
  languages?: readonly { code: T; name: string }[];
  label?: string;
}) {
  const options = languages ? languages.map((l) => ({ value: l.code, label: l.name })) : (DEFAULT_OPTIONS as { value: T; label: string }[]);
  return <Select label={label} labelClassName="text-sm font-medium text-fg" className="w-full sm:w-48" value={value} options={options} onChange={onChange} />;
}
