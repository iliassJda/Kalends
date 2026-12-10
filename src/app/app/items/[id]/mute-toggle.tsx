'use client';

import { useState, useTransition } from 'react';
import { setMuted } from '../actions';

/** Lets one household member stop reminders for a shared item. */
export function MuteToggle({
  itemId,
  muted,
}: {
  itemId: string;
  muted: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  return (
    <span>
      <button
        type="button"
        disabled={pending}
        className="st-focus font-semibold text-(--st-white) underline underline-offset-4"
        onClick={() =>
          startTransition(async () => {
            setError('');
            const result = await setMuted(itemId, !muted);
            if (!result.ok) setError(' That didn’t work. Please try again.');
          })
        }
      >
        {muted ? 'Turn my reminders back on' : 'Mute my reminders'}
      </button>
      <span aria-live="polite" className="text-(--st-amber)">
        {error}
      </span>
    </span>
  );
}
