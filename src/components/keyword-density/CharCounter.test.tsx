import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CharCounter } from './CharCounter';

function renderCounter(length: number, limit: number): HTMLElement {
  const { container } = render(<CharCounter id="counter" length={length} limit={limit} />);
  const el = container.querySelector<HTMLElement>('#counter');
  if (!el) throw new Error('counter not rendered');
  return el;
}

describe('CharCounter', () => {
  it.each([
    [0, 30, 'empty', 'text-caption'],
    [12, 30, 'ok', 'text-emerald-700'],
    [28, 30, 'near', 'text-amber-800'],
    [30, 30, 'near', 'text-amber-800'],
    [35, 30, 'over', 'text-red-700'],
  ] as const)('%i / %i is %s', (length, limit, status, cls) => {
    const el = renderCounter(length, limit);
    expect(el).toHaveAttribute('data-status', status);
    expect(el).toHaveClass(cls);
  });

  it('shows length and limit, and how far over the limit it is', () => {
    const el = renderCounter(35, 30);
    expect(el).toHaveTextContent('35 / 30 · 5 over');
    expect(el).toHaveTextContent('characters, over the limit by 5');
  });

  it('tells screen readers when a field is near the limit', () => {
    const el = renderCounter(28, 30);
    expect(el).toHaveTextContent('28 / 30 characters, near the limit');
    expect(el).not.toHaveTextContent('over');
  });

  it('formats big numbers', () => {
    expect(renderCounter(3650, 4000)).toHaveTextContent('3,650 / 4,000');
  });
});
