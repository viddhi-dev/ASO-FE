'use client';

import { Copy } from 'lucide-react';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import { Button } from '../ui';

/** Copies `text` to the clipboard and confirms with a toast. `label` is the accessible name ("Copy headline"). */
export function CopyButton({
  text,
  label,
  children,
  what = 'Text',
  size = 'sm',
  variant = 'ghost',
}: {
  text: string;
  label: string;
  /** Visible text; without it the button shows only the icon. */
  children?: string;
  /** Toast wording: "{what} copied". */
  what?: string;
  size?: 'sm' | 'md';
  variant?: 'secondary' | 'ghost';
}) {
  const copy = useCopyToClipboard(what);
  return (
    <Button
      variant={variant}
      size={size}
      aria-label={children ? undefined : label}
      title={children ? undefined : label}
      icon={<Copy className="size-4" aria-hidden />}
      onClick={() => void copy(text)}
      disabled={!text.trim()}
      className={children ? '' : 'w-8 px-0!'}
    >
      {children}
    </Button>
  );
}
