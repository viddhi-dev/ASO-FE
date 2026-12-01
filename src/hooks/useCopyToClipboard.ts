'use client';

import { useCallback } from 'react';
import { useToast } from './useToast';

export const COPY_FAILED_DETAIL = 'Your browser blocked the clipboard. Select the text and copy it by hand.';

/**
 * Copies text to the clipboard and confirms with a toast ("{what} copied", or "Could not copy" with a hint). One
 * copy path for every copy button, so the feedback is the same everywhere.
 */
export function useCopyToClipboard(what = 'Text') {
  const notify = useToast();
  return useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        notify({ severity: 'success', summary: `${what} copied` });
      } catch {
        notify({ severity: 'error', summary: 'Could not copy', detail: COPY_FAILED_DETAIL });
      }
    },
    [notify, what],
  );
}
