'use client';

import { useState, useTransition } from 'react';
import { PlusNote } from './plus-note';
import {
  createForwardingAddress,
  removeForwardingAddress,
} from './forwarding-actions';

const linkButton =
  'st-focus py-2 text-[15px] font-semibold text-(--st-dim) underline-offset-4 hover:text-(--st-white) hover:underline';

export function ForwardingSection({
  address,
  accountEmail,
  available,
  plus,
}: {
  address: string | null;
  accountEmail: string | null;
  available: boolean;
  plus: boolean;
}) {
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
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setMessage('Address copied.');
    } catch {
      setMessage('Select the address and copy it yourself.');
    }
  }

  return (
    <div className="rounded-[3px] border border-(--st-rule) p-5">
      <p className="text-[15px] leading-relaxed text-(--st-dim)">
        Forward an order confirmation, receipt or renewal notice to your own
        Kalends address. We read the dates and amounts, and you check them
        before anything is added.
      </p>

      {!available ? (
        <p className="mt-4 text-[15px]">
          Forwarding isn’t switched on yet. Check back soon.
        </p>
      ) : !address && !plus ? (
        <PlusNote>Forwarding receipts is part of Plus.</PlusNote>
      ) : !address ? (
        <button
          type="button"
          className="st-btn mt-4"
          disabled={pending}
          onClick={() =>
            run(createForwardingAddress, 'Your forwarding address is ready.')
          }
        >
          {pending ? 'Creating…' : 'Get my forwarding address'}
        </button>
      ) : (
        <>
          <label
            htmlFor="forwarding-address"
            className="mt-5 block text-[14px] font-semibold"
          >
            Your forwarding address
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="forwarding-address"
              readOnly
              value={address}
              className="st-input min-w-0 flex-1 font-mono text-[14px]"
              onFocus={(e) => e.currentTarget.select()}
            />
            <button type="button" className="st-btn-outline" onClick={copy}>
              Copy
            </button>
          </div>
          {!plus && (
            <PlusNote>
              Forwarding is paused: emails you forward aren’t read while you’re
              not on Plus.
            </PlusNote>
          )}
          <p className="mt-5 text-[14px] leading-relaxed text-(--st-dim)">
            Forward from{' '}
            <span className="font-semibold text-(--st-white)">
              {accountEmail}
            </span>
            ; emails from any other address are ignored. We keep only the
            subject and what we read, never the email or its attachments.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4">
            <button
              type="button"
              className={linkButton}
              disabled={pending}
              onClick={() =>
                run(
                  createForwardingAddress,
                  'New address created. The old one no longer works.',
                )
              }
            >
              Get a new address
            </button>
            <button
              type="button"
              className={linkButton}
              disabled={pending}
              onClick={() =>
                run(removeForwardingAddress, 'Forwarding turned off.')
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
