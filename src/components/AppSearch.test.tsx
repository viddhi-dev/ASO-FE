import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AppSummary } from '@/types/apps';
import { AppSearch } from './AppSearch';

const app = (appId: string, title: string): AppSummary => ({
  store: 'appStore',
  appId,
  title,
  developer: 'Dev Studio',
  iconUrl: '',
  rating: 4.5,
  ratingCount: 10,
  url: `https://apps.apple.com/us/app/id${appId}`,
});

/** AppSearch with its own query state; `results` is what the caller's search answered (null = no search). */
function Harness({ results, onSelect = () => {} }: { results: readonly AppSummary[] | null; onSelect?: (app: AppSummary) => void }) {
  const [query, setQuery] = useState('');
  return (
    <>
      <label htmlFor="apps">App</label>
      <AppSearch id="apps" query={query} onQueryChange={setQuery} results={results} onSelect={onSelect} emptyText="No App Store apps found" />
    </>
  );
}

describe('AppSearch', () => {
  it('announces how many apps were found and picks one with the keyboard', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const { rerender } = render(<Harness results={null} onSelect={onSelect} />);
    await user.click(screen.getByRole('combobox', { name: 'App' }));
    expect(screen.getByRole('status')).toHaveTextContent('');

    rerender(<Harness results={[app('1', 'Calm'), app('2', 'Calm Radio')]} onSelect={onSelect} />);

    expect(screen.getByRole('status')).toHaveTextContent('2 apps found. Use the up and down arrow keys to choose.');
    const box = screen.getByRole('combobox', { name: 'App' });
    expect(box).toHaveAttribute('aria-expanded', 'true');
    expect(box).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[0].id);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ appId: '2' }));
  });

  it('announces the empty state, outside the listbox', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness results={null} />);
    await user.click(screen.getByRole('combobox', { name: 'App' }));

    rerender(<Harness results={[]} />);

    expect(screen.getByRole('status')).toHaveTextContent('No App Store apps found');
    expect(screen.getByTestId('app-search-empty')).toHaveTextContent('No App Store apps found');
    // A listbox holds only options: the empty message is not inside it, and the box is not "expanded".
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.getByRole('combobox', { name: 'App' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('combobox', { name: 'App' })).not.toHaveAttribute('aria-activedescendant');
  });

  it('shows the full name of a long app title on hover', async () => {
    const user = userEvent.setup();
    const long = 'Duolingo: Learn Languages, Math and Music for Free';
    const { rerender } = render(<Harness results={null} />);
    await user.click(screen.getByRole('combobox', { name: 'App' }));
    rerender(<Harness results={[app('1', long)]} />);

    expect(screen.getByTestId('app-option-name')).toHaveAttribute('title', long);
  });
});
