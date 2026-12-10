'use client';

import { useState, useTransition } from 'react';
import { createCalendarLink, removeCalendarLink } from './calendar-actions';

export function CalendarSection({ feedUrl }: { feedUrl: string | null }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState('');

  function run(action: () => Promise<{ ok: boolean }>, done: string) {
    setMessage('');
    startTransition(async () => {
      const result = await action();
      setMessage(
        result.ok ? done : 'That didn’t work. Please try again in a moment.',
      );
    });
  }

  async function copy() {
    if (!feedUrl) return;
    try {
      await navigator.clipboard.writeText(feedUrl);
      setMessage('Link copied.');
    } catch {
      setMessage('Select the link and copy it yourself.');
    }
  }

  const webcalUrl = feedUrl?.replace(/^https?:\/\//, 'webcal://') ?? '';
  const googleUrl = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}`;
  const outlookUrl = `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(feedUrl ?? '')}&name=Kalends`;

  return (
    <div className="rounded-[3px] border border-(--st-rule) p-5">
      <p className="text-[15px] leading-relaxed text-(--st-dim)">
        See renewals and expiry dates alongside everything else in Google, Apple
        or Outlook Calendar. Your calendar keeps itself up to date as you add
        and change items.
      </p>

      {!feedUrl ? (
        <button
          type="button"
          className="st-btn mt-4"
          disabled={pending}
          onClick={() =>
            run(createCalendarLink, 'Your calendar link is ready.')
          }
        >
          {pending ? 'Creating…' : 'Create a calendar link'}
        </button>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-3">
            <a
              className="st-btn"
              href={googleUrl}
              target="_blank"
              rel="noreferrer"
            >
              Add to Google Calendar
            </a>
            <a className="st-btn-outline" href={webcalUrl}>
              Add to Apple Calendar
            </a>
            <a
              className="st-btn-outline"
              href={outlookUrl}
              target="_blank"
              rel="noreferrer"
            >
              Add to Outlook
            </a>
          </div>

          <label
            htmlFor="calendar-link"
            className="mt-6 block text-[14px] font-semibold"
          >
            Or copy the link into another calendar app
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="calendar-link"
              readOnly
              value={feedUrl}
              className="st-input min-w-0 flex-1 font-mono text-[13px]"
              onFocus={(e) => e.currentTarget.select()}
            />
            <button type="button" className="st-btn-outline" onClick={copy}>
              Copy
            </button>
          </div>

          <p className="mt-5 text-[14px] leading-relaxed text-(--st-dim)">
            Anyone with this link can see the names, dates and amounts of your
            items, so keep it to yourself. Calendar apps check for changes every
            few hours; Google can take up to a day.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4">
            <button
              type="button"
              className="st-focus py-2 text-[15px] font-semibold text-(--st-dim) underline-offset-4 hover:text-(--st-white) hover:underline"
              disabled={pending}
              onClick={() =>
                run(
                  createCalendarLink,
                  'New link created. The old one no longer works, so add the new one to your calendar.',
                )
              }
            >
              Get a new link
            </button>
            <button
              type="button"
              className="st-focus py-2 text-[15px] font-semibold text-(--st-dim) underline-offset-4 hover:text-(--st-white) hover:underline"
              disabled={pending}
              onClick={() =>
                run(
                  removeCalendarLink,
                  'Calendar link turned off. Remove the Kalends calendar from your calendar app too.',
                )
              }
            >
              Turn off
            </button>
          </div>
        </>
      )}
      <p
        aria-live="polite"
        className="mt-3 min-h-5 text-[14px] text-(--st-amber)"
      >
        {message}
      </p>
    </div>
  );
}
