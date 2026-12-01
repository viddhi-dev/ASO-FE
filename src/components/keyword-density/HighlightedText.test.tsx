import { useState } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SelectedPhrase } from './DensityTable';
import { HighlightedText } from './HighlightedText';

const SEGMENTS = [
  { key: 'title', label: 'App name', text: 'Habit Tracker: Daily Goals' },
  { key: 'keywordField', label: 'Keyword field', text: 'habit,tracker,habit tracker', commaIsBoundary: true },
];

function Harness({ initial }: { initial: SelectedPhrase | null }) {
  const [selected, setSelected] = useState(initial);
  return <HighlightedText segments={SEGMENTS} language="en" selected={selected} onClear={() => setSelected(null)} />;
}

describe('HighlightedText', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows the text without marks and a hint when nothing is selected', () => {
    render(<HighlightedText segments={SEGMENTS} language="en" selected={null} onClear={() => {}} />);

    expect(screen.getByTestId('highlight-summary')).toHaveTextContent('Select a keyword in a table to highlight it here.');
    expect(screen.getByTestId('highlight-title')).toHaveTextContent('Habit Tracker: Daily Goals');
    expect(document.querySelectorAll('mark')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Clear highlight' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('marks every exact occurrence per field, keeping keyword-field commas as boundaries', () => {
    render(<HighlightedText segments={SEGMENTS} language="en" selected={{ phrase: 'habit tracker', count: 2 }} onClear={() => {}} />);

    expect([...document.querySelectorAll('mark')].map((m) => m.textContent)).toEqual(['Habit Tracker', 'habit tracker']);
    expect(screen.getByTestId('highlight-summary')).toHaveTextContent('“habit tracker”: 2 matches in your text');
    expect(screen.queryByText(/other forms of the words/)).not.toBeInTheDocument();
  });

  it('explains when the engine count includes other word forms', () => {
    render(<HighlightedText segments={SEGMENTS} language="en" selected={{ phrase: 'goal', count: 3 }} onClear={() => {}} />);

    expect(screen.getByTestId('highlight-summary')).toHaveTextContent('0 matches');
    expect(screen.getByText(/The count of 3 also includes other forms of the words/)).toBeInTheDocument();
  });

  it('clears the highlight with the keyboard and keeps focus on the button', async () => {
    const user = userEvent.setup();
    render(<Harness initial={{ phrase: 'habit', count: 3 }} />);
    const clear = screen.getByRole('button', { name: 'Clear highlight' });

    clear.focus();
    await user.keyboard('{Enter}');

    expect(document.querySelectorAll('mark')).toHaveLength(0);
    expect(clear).toHaveAttribute('aria-disabled', 'true');
    expect(document.activeElement).toBe(clear);
    expect(document.activeElement).not.toBe(document.body);
  });

  it('makes only a box that scrolls a focusable region', async () => {
    // jsdom has no layout: report every box as scrolling (a short field would not).
    const observers: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        callback: () => void;
        constructor(callback: () => void) {
          this.callback = callback;
        }
        observe() {
          observers.push(this.callback);
        }
        disconnect() {}
      },
    );
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.testid === 'highlight-keywordField' ? 400 : 20;
    });
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(20);

    render(<HighlightedText segments={SEGMENTS} language="en" selected={null} onClear={() => {}} />);
    expect(screen.queryAllByRole('region')).toHaveLength(0);
    act(() => observers.forEach((notify) => notify()));

    const region = await screen.findByRole('region', { name: 'Analyzed text: Keyword field' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(screen.getByTestId('highlight-title')).not.toHaveAttribute('tabindex');
    expect(screen.getAllByRole('region')).toHaveLength(1);
  });
});
