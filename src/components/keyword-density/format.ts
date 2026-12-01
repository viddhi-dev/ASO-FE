// Number formats and status-to-Badge mappings shared by the keyword density components.
import type { ComponentProps } from 'react';
import type { FieldStatus, TargetStatus, WarningSeverity } from '@/types/keywordDensity';
import type { Badge } from '../ui';

export type BadgeTone = NonNullable<ComponentProps<typeof Badge>['tone']>;

export const formatNumber = (n: number) => n.toLocaleString('en-US');

/** Densities arrive as percents rounded to 2 decimals. */
export const formatPercent = (n: number) => `${n.toFixed(2)}%`;

export const FIELD_STATUS: Readonly<Record<FieldStatus, { label: string; tone: BadgeTone }>> = {
  empty: { label: 'Empty', tone: 'gray' },
  ok: { label: 'Good', tone: 'green' },
  near: { label: 'Near limit', tone: 'amber' },
  over: { label: 'Over limit', tone: 'red' },
};

export const TARGET_STATUS: Readonly<Record<TargetStatus, { label: string; tone: BadgeTone }>> = {
  missing: { label: 'Missing', tone: 'red' },
  low: { label: 'Under-used', tone: 'amber' },
  ok: { label: 'Good', tone: 'green' },
  high: { label: 'High', tone: 'amber' },
  stuffing: { label: 'Stuffing', tone: 'red' },
};

/** A target that is present in a text too short for density checks: found, but not judged "good". */
export const TARGET_FOUND: Readonly<{ label: string; tone: BadgeTone }> = { label: 'Found', tone: 'gray' };

export const SEVERITY:Readonly<Record<WarningSeverity, { label: string; tone: BadgeTone }>> = {
  high: { label: 'High priority', tone: 'red' },
  medium: { label: 'Medium priority', tone: 'amber' },
  low: { label: 'Low priority', tone: 'blue' },
};

export const SEVERITY_ORDER: readonly WarningSeverity[] = ['high', 'medium', 'low'];
