import { ClipboardPaste, LayoutList, Search } from 'lucide-react';
import type { AnalyzeMode } from '@/types/keywordDensity';
import { SegmentedTabs, type TabItem } from './SegmentedTabs';

/** The tool's input tabs: the two /analyze modes plus the app audit (plan section 21). */
export type InputTab = 'app' | AnalyzeMode;

const ITEMS: readonly TabItem<InputTab>[] = [
  {
    value: 'app',
    label: (
      <>
        <Search className="size-4" aria-hidden /> App search
      </>
    ),
  },
  {
    value: 'fields',
    label: (
      <>
        <LayoutList className="size-4" aria-hidden /> Fields
      </>
    ),
  },
  {
    value: 'paste',
    label: (
      <>
        <ClipboardPaste className="size-4" aria-hidden /> Paste text
      </>
    ),
  },
];

/** Input mode switch: App search | Fields | Paste text. */
export function ModeTabs({ idPrefix, value, onChange }: { idPrefix: string; value: InputTab; onChange: (tab: InputTab) => void }) {
  return <SegmentedTabs<InputTab> label="Input mode" idPrefix={idPrefix} items={ITEMS} value={value} onChange={onChange} />;
}
