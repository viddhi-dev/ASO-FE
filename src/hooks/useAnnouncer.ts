'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** Pause between clearing a live region and writing the new message, so a repeat of the same text is read again. */
export const ANNOUNCE_DELAY_MS = 100;

/**
 * Text for an always-mounted `role="status"` live region. `announce()` empties the region first and writes the
 * message a moment later: screen readers announce a change, so the same message twice ("Added 3 files.") would
 * otherwise be read only once.
 */
export function useAnnouncer(delayMs = ANNOUNCE_DELAY_MS) {
  const [text, setText] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const announce = useCallback(
    (message: string) => {
      if (timer.current) clearTimeout(timer.current);
      setText('');
      timer.current = setTimeout(() => setText(message), delayMs);
    },
    [delayMs],
  );
  return [text, announce] as const;
}
