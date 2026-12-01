'use client';

import { useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { cleanKeyword, keywordKey } from '@/lib/keyword-density/schema';
import { codePointLength, LIMITS, MAX_TARGET_KEYWORD_CHARS } from '@/lib/keyword-density/stores';

const DEFAULT_HINT = 'Press Enter or type a comma to add a keyword.';

/**
 * Chip input for target keywords: Enter or comma adds, Backspace in the empty box removes the last chip,
 * duplicates (case-insensitive) and keywords over the length or count limit are refused with a message.
 */
export function TargetKeywordsInput({
  id,
  value,
  onChange,
  error,
  max = LIMITS.maxTargets,
  maxLength = MAX_TARGET_KEYWORD_CHARS,
}: {
  id: string;
  value: readonly string[];
  onChange: (keywords: string[]) => void;
  error?: string;
  max?: number;
  maxLength?: number;
}) {
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const hintId = `${id}-hint`;
  const full = value.length >= max;

  /** Adds the given parts; returns the parts that were refused for length, so the user can fix them. */
  const add = (parts: readonly string[]): string[] => {
    const next = [...value];
    const tooLong: string[] = [];
    const added: string[] = [];
    let message: string | null = null;
    for (const part of parts) {
      const keyword = cleanKeyword(part);
      if (!keyword) continue;
      if (codePointLength(keyword) > maxLength) {
        tooLong.push(keyword);
        message = `Keywords can be at most ${maxLength} characters.`;
      } else if (next.some((k) => keywordKey(k) === keywordKey(keyword))) {
        message = `“${keyword}” is already added.`;
      } else if (next.length >= max) {
        message = `You can add up to ${max} keywords.`;
      } else {
        next.push(keyword);
        added.push(keyword);
      }
    }
    if (next.length !== value.length) onChange(next);
    // Screen readers hear every outcome: the box just clears on success, so say what was added.
    setNotice(message ?? (added.length ? `Added “${added.join('”, “')}”. ${next.length} of ${max}.` : null));
    return tooLong;
  };

  const commitDraft = () => {
    if (!draft.trim()) return;
    setDraft(add(draft.split(',')).join(', '));
  };

  const remove = (index: number) => {
    const removed = value[index];
    onChange(value.filter((_, i) => i !== index));
    setNotice(`Removed “${removed}”.`);
    input.current?.focus();
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    if (!text.includes(',')) {
      setDraft(text);
      return;
    }
    // A typed or pasted comma completes every keyword before it; the text after the last comma stays.
    const parts = text.split(',');
    const rest = parts.pop() ?? '';
    const tooLong = add(parts);
    setDraft(tooLong.length ? `${tooLong.join(', ')}, ${rest.trimStart()}` : rest.trimStart());
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      // Ctrl/Cmd+Enter adds the pending keyword and then lets the form submit (handled on the form).
      if (!e.ctrlKey && !e.metaKey) e.preventDefault();
      commitDraft();
    } else if (e.key === 'Backspace' && draft === '' && value.length) {
      e.preventDefault();
      remove(value.length - 1);
    }
  };

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-fg">
          Target keywords <span className="font-normal text-caption">(optional)</span>
        </label>
        <span className="text-xs text-caption tabular-nums">
          {value.length} / {max}
          <span className="sr-only"> keywords</span>
        </span>
      </div>
      {/* Clicking the frame focuses the text box, like a single input. */}
      <div
        onClick={() => input.current?.focus()}
        className={`mt-1.5 flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-[10px] border bg-white px-2 py-1.5 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent-soft ${
          error ? 'border-red-400' : 'border-stroke'
        }`}
      >
        {value.length > 0 && (
          <ul aria-label="Target keywords" className="flex flex-wrap gap-1.5">
            {value.map((keyword, i) => (
              <li key={keywordKey(keyword)} className="inline-flex max-w-full items-center gap-1 rounded-full bg-accent-soft py-0.5 pr-1 pl-2.5 text-xs font-medium text-accent-text">
                <span className="break-all">{keyword}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(i);
                  }}
                  aria-label={`Remove ${keyword}`}
                  // 24 x 24 px hit area (WCAG 2.5.8) around the 12 px icon; -my-1 keeps the chip height.
                  className="-my-1 grid size-6 place-items-center rounded-full hover:bg-white/70"
                >
                  <X className="size-3" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          ref={input}
          id={id}
          type="text"
          autoComplete="off"
          enterKeyHint="enter"
          value={draft}
          onChange={onInputChange}
          onKeyDown={onKeyDown}
          onBlur={commitDraft}
          placeholder={full ? 'Limit reached' : value.length ? 'Add another' : 'e.g. habit tracker, daily planner'}
          aria-invalid={error ? true : undefined}
          aria-describedby={hintId}
          className="h-7 min-w-32 flex-1 border-0 bg-transparent px-1 text-sm text-fg outline-none placeholder:text-caption"
        />
      </div>
      <p id={hintId} aria-live="polite" className={`mt-1 text-xs ${error ? 'font-medium text-red-700' : 'text-caption'}`}>
        {error ?? notice ?? `${DEFAULT_HINT} Up to ${max}.`}
      </p>
    </div>
  );
}
