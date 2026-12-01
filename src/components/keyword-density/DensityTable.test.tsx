import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { KeywordStat } from '@/types/keywordDensity';
import { DensityTable, type SelectedPhrase } from './DensityTable';

const ROWS: KeywordStat[] = [
  { phrase: 'habit', count: 9, density: 6.82, fields: { title: 1, fullDescription: 8 } },
  { phrase: 'daily', count: 4, density: 3.03, fields: { title: 1, shortDescription: 3 } },
  { phrase: 'tracker', count: 4, density: 3.03, fields: { title: 1, fullDescription: 3 } },
  { phrase: 'app', count: 2, density: 1.52, fields: { fullDescription: 2 } },
];

const COLUMNS = [
  { field: 'title', label: 'Title' },
  { field: 'shortDescription', label: 'Short description' },
  { field: 'fullDescription', label: 'Full description' },
] as const;

function Harness({ rows = ROWS, onSelect, initial = null }: { rows?: KeywordStat[]; onSelect?: (s: SelectedPhrase | null) => void; initial?: SelectedPhrase | null }) {
  const [selected, setSelected] = useState<SelectedPhrase | null>(initial);
  return (
    <DensityTable
      rows={rows}
      caption="1-word keywords"
      fieldColumns={COLUMNS}
      selected={selected?.phrase ?? null}
      language="en"
      onSelect={(s) => {
        setSelected(s);
        onSelect?.(s);
      }}
      emptyTitle="No 1-word phrases found"
    />
  );
}

const table = () => screen.getByRole('table', { name: '1-word keywords' });
const phrases = () =>
  within(table())
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).queryAllByRole('rowheader')[0]?.textContent ?? row.textContent);
const header = (name: string) => within(table()).getByRole('columnheader', { name: new RegExp(`^${name}`) });

describe('DensityTable', () => {
  it('starts sorted by count (highest first, ties A-Z) and shows per-field counts', () => {
    render(<Harness />);

    expect(phrases()).toEqual(['habit', 'daily', 'tracker', 'app']);
    expect(header('Count')).toHaveAttribute('aria-sort', 'descending');
    expect(header('Keyword')).toHaveAttribute('aria-sort', 'none');

    const habitRow = within(table()).getByRole('row', { name: /habit/ });
    expect(within(habitRow).getAllByRole('cell').map((c) => c.textContent)).toEqual(['9', '6.82%', '1', '0', '8']);
    expect(within(table()).getByRole('columnheader', { name: 'Short description' })).toBeInTheDocument();
  });

  it('sorts by keyword, count and density, toggling the direction', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(within(header('Keyword')).getByRole('button'));
    expect(phrases()).toEqual(['app', 'daily', 'habit', 'tracker']);
    expect(header('Keyword')).toHaveAttribute('aria-sort', 'ascending');
    expect(header('Count')).toHaveAttribute('aria-sort', 'none');

    await user.click(within(header('Keyword')).getByRole('button'));
    expect(phrases()).toEqual(['tracker', 'habit', 'daily', 'app']);
    expect(header('Keyword')).toHaveAttribute('aria-sort', 'descending');

    await user.click(within(header('Count')).getByRole('button'));
    expect(phrases()).toEqual(['habit', 'daily', 'tracker', 'app']);
    await user.click(within(header('Count')).getByRole('button'));
    expect(phrases()).toEqual(['app', 'daily', 'tracker', 'habit']);
    expect(header('Count')).toHaveAttribute('aria-sort', 'ascending');

    await user.click(within(header('Density')).getByRole('button'));
    expect(header('Density')).toHaveAttribute('aria-sort', 'descending');
    expect(phrases()[0]).toBe('habit');
  });

  it('filters by a case-insensitive search and says when nothing matches', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(screen.getByRole('searchbox', { name: 'Filter keywords' }), 'RA');
    expect(phrases()).toEqual(['tracker']);
    expect(screen.getByText('1 of 4 keywords')).toBeInTheDocument();

    await user.clear(screen.getByRole('searchbox', { name: 'Filter keywords' }));
    await user.type(screen.getByRole('searchbox', { name: 'Filter keywords' }), 'zzz');
    expect(screen.getByText('No keywords match “zzz”.')).toBeInTheDocument();
  });

  it('selects a row on click (row or keyword button) and deselects on a second click', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);
    const button = within(table()).getByRole('button', { name: 'tracker' });

    await user.click(button);
    expect(onSelect).toHaveBeenLastCalledWith({ phrase: 'tracker', count: 4 });
    expect(button).toHaveAttribute('aria-pressed', 'true');

    // Clicking a number cell of the same row toggles it off again.
    await user.click(within(within(table()).getByRole('row', { name: /tracker/ })).getAllByRole('cell')[0]);
    expect(onSelect).toHaveBeenLastCalledWith(null);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('marks the row of a target selected with other casing (targets keep the typed spelling)', () => {
    render(<Harness initial={{ phrase: 'TRACKER', count: 4 }} />);

    expect(within(table()).getByRole('button', { name: 'tracker' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(table()).getByRole('button', { name: 'habit' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('selects with the keyboard', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);

    within(table()).getByRole('button', { name: 'daily' }).focus();
    await user.keyboard('{Enter}');

    expect(onSelect).toHaveBeenCalledWith({ phrase: 'daily', count: 4 });
  });

  it('shows an empty state when there are no phrases', () => {
    render(<Harness rows={[]} />);

    expect(screen.getByRole('status')).toHaveTextContent('No 1-word phrases found');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
