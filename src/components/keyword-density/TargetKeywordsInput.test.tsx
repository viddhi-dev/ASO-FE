import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TargetKeywordsInput } from './TargetKeywordsInput';

/** Controlled wrapper, like the form's Controller. */
function Harness({ initial = [], max, onChange }: { initial?: string[]; max?: number; onChange?: (k: string[]) => void }) {
  const [keywords, setKeywords] = useState(initial);
  return (
    <TargetKeywordsInput
      id="targets"
      value={keywords}
      max={max}
      onChange={(next) => {
        setKeywords(next);
        onChange?.(next);
      }}
    />
  );
}

const input = () => screen.getByRole('textbox', { name: /Target keywords/ });
const chips = () => {
  const list = screen.queryByRole('list', { name: 'Target keywords' });
  return list ? within(list).getAllByRole('listitem').map((li) => li.textContent) : [];
};
const hint = () => document.getElementById('targets-hint');

describe('TargetKeywordsInput', () => {
  it('adds a keyword on Enter and on comma, trimmed and with single spaces', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(input(), '  habit   tracker {Enter}');
    await user.type(input(), 'daily planner,streak,');

    expect(chips()).toEqual(['habit tracker', 'daily planner', 'streak']);
    expect(input()).toHaveValue('');
  });

  it('announces added keywords in the polite hint', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(input(), 'habit tracker{Enter}');
    expect(hint()).toHaveTextContent('Added “habit tracker”. 1 of 10.');
    expect(hint()).toHaveAttribute('aria-live', 'polite');

    await user.click(input());
    await user.paste('streak, goals,');
    expect(hint()).toHaveTextContent('Added “streak”, “goals”. 3 of 10.');
  });

  it('gives the chip remove button a 24 px target', () => {
    render(<Harness initial={['habit']} />);

    expect(screen.getByRole('button', { name: 'Remove habit' })).toHaveClass('size-6');
  });

  it('does not submit the surrounding form on Enter', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Harness />
      </form>,
    );

    await user.type(input(), 'habit{Enter}');

    expect(onSubmit).not.toHaveBeenCalled();
    expect(chips()).toEqual(['habit']);
  });

  it('splits pasted comma-separated text and keeps the part after the last comma', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(input());
    await user.paste('habit, routine,goal, stre');

    expect(chips()).toEqual(['habit', 'routine', 'goal']);
    expect(input()).toHaveValue('stre');
  });

  it('refuses duplicates case-insensitively', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['Habit Tracker']} />);

    await user.type(input(), 'habit tracker{Enter}');

    expect(chips()).toEqual(['Habit Tracker']);
    expect(hint()).toHaveTextContent('“habit tracker” is already added.');
  });

  it('removes the last chip with Backspace in the empty box, and a chip with its button', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['habit', 'routine', 'goal']} />);

    await user.click(input());
    await user.keyboard('{Backspace}');
    expect(chips()).toEqual(['habit', 'routine']);
    expect(hint()).toHaveTextContent('Removed “goal”.');

    await user.click(screen.getByRole('button', { name: 'Remove habit' }));
    expect(chips()).toEqual(['routine']);
    expect(input()).toHaveFocus();
  });

  it('only deletes text, not chips, while the box has text', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['habit']} />);

    await user.type(input(), 'ab{Backspace}');

    expect(chips()).toEqual(['habit']);
    expect(input()).toHaveValue('a');
  });

  it('stops at the maximum number of keywords', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={['a', 'b']} max={3} onChange={onChange} />);

    await user.type(input(), 'c{Enter}d{Enter}');

    expect(chips()).toEqual(['a', 'b', 'c']);
    expect(hint()).toHaveTextContent('You can add up to 3 keywords.');
    expect(input()).toHaveAttribute('placeholder', 'Limit reached');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('keeps a keyword over 50 characters in the box with a message', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const long = 'a'.repeat(51);

    await user.type(input(), `${long}{Enter}`);

    expect(chips()).toEqual([]);
    expect(input()).toHaveValue(long);
    expect(hint()).toHaveTextContent('Keywords can be at most 50 characters.');
  });

  it('adds the pending text when the box loses focus', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Harness />
        <button type="button">elsewhere</button>
      </>,
    );

    await user.type(input(), 'streak');
    await user.click(screen.getByRole('button', { name: 'elsewhere' }));

    expect(chips()).toEqual(['streak']);
  });

  it('shows a validation error and marks the box invalid', () => {
    render(<TargetKeywordsInput id="targets" value={[]} onChange={() => {}} error="Add up to 10 target keywords." />);

    expect(input()).toHaveAttribute('aria-invalid', 'true');
    expect(input()).toHaveAccessibleDescription('Add up to 10 target keywords.');
  });
});
