import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Select, type SelectOption } from './Select';

const OPTIONS: SelectOption<string>[] = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Spanish' },
  { value: 'de', label: 'German' },
  { value: 'hi', label: 'Hindi' },
];

function Harness({ onChange }: { onChange?: (value: string) => void }) {
  const [value, setValue] = useState('es');
  return (
    <>
      <Select
        label="Language"
        value={value}
        options={OPTIONS}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
      <button type="button">Outside</button>
    </>
  );
}

const combobox = () => screen.getByRole('combobox', { name: 'Language' });
const activeOption = () => document.getElementById(combobox().getAttribute('aria-activedescendant') ?? '');

describe('Select', () => {
  it('shows the selected option and is closed at first', () => {
    render(<Harness />);

    expect(combobox()).toHaveTextContent('Spanish');
    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
    expect(combobox()).not.toHaveAttribute('aria-activedescendant');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it.each(['{ArrowDown}', '{ArrowUp}', '{Enter}', ' '])('opens with %s on the selected option', async (key) => {
    const user = userEvent.setup();
    render(<Harness />);

    combobox().focus();
    await user.keyboard(key);

    expect(combobox()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox', { name: 'Language' })).toBeInTheDocument();
    expect(activeOption()).toHaveTextContent('Spanish');
    expect(screen.getByRole('option', { name: 'Spanish' })).toHaveAttribute('aria-selected', 'true');
  });

  it('moves the active option with the arrow keys, Home and End, within the list', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    combobox().focus();
    await user.keyboard('{ArrowDown}');

    await user.keyboard('{ArrowDown}');
    expect(activeOption()).toHaveTextContent('German');
    await user.keyboard('{End}');
    expect(activeOption()).toHaveTextContent('Hindi');
    await user.keyboard('{ArrowDown}');
    expect(activeOption()).toHaveTextContent('Hindi'); // stays on the last option
    await user.keyboard('{Home}');
    expect(activeOption()).toHaveTextContent('English');
    await user.keyboard('{ArrowUp}');
    expect(activeOption()).toHaveTextContent('English');
  });

  it('picks the active option with Enter and with Space', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    combobox().focus();

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('de');
    expect(combobox()).toHaveTextContent('German');
    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
    expect(combobox()).toHaveFocus();

    await user.keyboard('{ArrowDown}{End} ');
    expect(onChange).toHaveBeenLastCalledWith('hi');
  });

  it('closes without a change on Escape and on Tab', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    combobox().focus();

    await user.keyboard('{ArrowDown}{ArrowDown}{Escape}');
    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
    expect(combobox()).toHaveTextContent('Spanish');

    await user.keyboard('{ArrowDown}{ArrowDown}');
    await user.tab();
    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('picks an option with the mouse and closes on a mousedown outside', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await user.click(combobox());
    await user.click(screen.getByRole('option', { name: 'Hindi' }));
    expect(onChange).toHaveBeenCalledWith('hi');
    expect(combobox()).toHaveFocus(); // the option's mousedown keeps focus on the button

    await user.click(combobox());
    expect(combobox()).toHaveAttribute('aria-expanded', 'true');
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Outside' }));
    expect(combobox()).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps a visible focus style (border and ring) for keyboard focus', () => {
    render(<Harness />);

    expect(combobox().className).toContain('focus-visible:border-accent');
    expect(combobox().className).not.toContain('outline-none');
  });

  it('type-ahead opens the list on the first option starting with the typed letters', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    combobox().focus();

    await user.keyboard('h');
    expect(combobox()).toHaveAttribute('aria-expanded', 'true');
    expect(activeOption()).toHaveTextContent('Hindi');
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('hi');

    await user.keyboard('{ArrowDown}');
    await user.keyboard('ge');
    expect(activeOption()).toHaveTextContent('German');
  });
});
