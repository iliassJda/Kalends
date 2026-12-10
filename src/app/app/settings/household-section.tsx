'use client';

import { useActionState, useState, useTransition } from 'react';
import {
  createHousehold,
  inviteToHousehold,
  removeFromHousehold,
  withdrawInvite,
  type HouseholdState,
} from './household-actions';
import { PlusNote } from './plus-note';

export type HouseholdView = {
  name: string;
  isOwner: boolean;
  myId: string;
  members: { userId: string; email: string; role: 'owner' | 'member' }[];
  invites: { id: string; email: string; expiresOn: string }[];
};

const linkButton =
  'st-focus py-1 text-[14px] font-semibold text-(--st-dim) underline-offset-4 hover:text-(--st-white) hover:underline';

function StartHousehold() {
  const [state, action, pending] = useActionState<HouseholdState, FormData>(
    createHousehold,
    {},
  );
  return (
    <form action={action} className="mt-5">
      <label
        htmlFor="household-name"
        className="block text-[14px] font-semibold"
      >
        Name your household
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="household-name"
          name="name"
          required
          maxLength={60}
          placeholder="Our flat"
          className="st-input min-w-0 flex-1"
        />
        <button type="submit" className="st-btn" disabled={pending}>
          {pending ? 'Starting…' : 'Start'}
        </button>
      </div>
      <p
        aria-live="polite"
        className="mt-3 min-h-5 text-[14px] text-(--st-amber)"
      >
        {state.message}
      </p>
    </form>
  );
}

function InviteForm() {
  const [state, action, pending] = useActionState<HouseholdState, FormData>(
    inviteToHousehold,
    {},
  );
  return (
    <form action={action} className="mt-6" key={state.ok ? state.message : ''}>
      <label htmlFor="invite-email" className="block text-[14px] font-semibold">
        Invite someone by email
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="invite-email"
          name="email"
          type="email"
          required
          autoComplete="off"
          placeholder="name@example.com"
          className="st-input min-w-0 flex-1"
        />
        <button type="submit" className="st-btn-outline" disabled={pending}>
          {pending ? 'Sending…' : 'Send invite'}
        </button>
      </div>
      <p
        aria-live="polite"
        className={`mt-3 min-h-5 text-[14px] ${state.ok ? 'text-(--st-dim)' : 'text-(--st-amber)'}`}
      >
        {state.message}
      </p>
    </form>
  );
}

export function HouseholdSection({
  household,
  plus,
}: {
  household: HouseholdView | null;
  /** Whether the person has Plus (their own, or the household manager's). */
  plus: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  function run(action: () => Promise<{ ok: boolean }>) {
    setMessage('');
    startTransition(async () => {
      const result = await action();
      setConfirming(null);
      if (!result.ok) setMessage('That didn’t work. Please try again.');
    });
  }

  if (!household) {
    return (
      <div className="rounded-[3px] border border-(--st-rule) p-5">
        <p className="text-[15px] leading-relaxed text-(--st-dim)">
          Share chosen items, like the energy contract or the internet, with a
          partner or housemates. Everyone in the household gets the reminders
          for shared items. Everything else stays private to you.
        </p>
        {plus ? (
          <StartHousehold />
        ) : (
          <PlusNote>
            Shared households are part of Plus. One subscription covers everyone
            in it.
          </PlusNote>
        )}
      </div>
    );
  }

  const others = household.members.filter((m) => m.userId !== household.myId);

  return (
    <div className="rounded-[3px] border border-(--st-rule) p-5">
      <p className="text-[17px] font-semibold">{household.name}</p>
      <p className="mt-1 text-[14px] text-(--st-dim)">
        Items stay private unless you share them. Everyone here gets reminders
        for shared items.
      </p>

      <h3 className="st-label mt-6 mb-1">Members</h3>
      <ul>
        {household.members.map((m) => (
          <li
            key={m.userId}
            className="flex flex-wrap items-center justify-between gap-x-4 border-b border-(--st-rule) py-2.5 last:border-b-0"
          >
            <span className="min-w-0 truncate text-[15px]">
              {m.email}
              {m.userId === household.myId && (
                <span className="text-(--st-dim)"> (you)</span>
              )}
              {m.role === 'owner' && (
                <span className="text-(--st-dim)"> · manages it</span>
              )}
            </span>
            {household.isOwner && m.userId !== household.myId && (
              <span className="flex gap-3">
                {confirming === m.userId ? (
                  <>
                    <button
                      type="button"
                      className={`${linkButton} text-(--st-red)!`}
                      disabled={pending}
                      onClick={() => run(() => removeFromHousehold(m.userId))}
                    >
                      Yes, remove
                    </button>
                    <button
                      type="button"
                      className={linkButton}
                      onClick={() => setConfirming(null)}
                    >
                      Keep
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className={linkButton}
                    onClick={() => setConfirming(m.userId)}
                  >
                    Remove
                  </button>
                )}
              </span>
            )}
          </li>
        ))}
      </ul>

      {household.isOwner && household.invites.length > 0 && (
        <>
          <h3 className="st-label mt-6 mb-1">Invited</h3>
          <ul>
            {household.invites.map((i) => (
              <li
                key={i.id}
                className="flex flex-wrap items-center justify-between gap-x-4 border-b border-(--st-rule) py-2.5 last:border-b-0"
              >
                <span className="min-w-0 truncate text-[15px]">
                  {i.email}
                  <span className="text-(--st-dim)">
                    {' '}
                    · link works until {i.expiresOn}
                  </span>
                </span>
                <button
                  type="button"
                  className={linkButton}
                  disabled={pending}
                  onClick={() => run(() => withdrawInvite(i.id))}
                >
                  Withdraw
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {household.isOwner &&
        (plus ? (
          <InviteForm />
        ) : (
          <PlusNote>
            Your Plus has ended. Everything already shared keeps working, but to
            invite anyone new you need Plus again.
          </PlusNote>
        ))}

      <div className="mt-6 border-t border-(--st-rule) pt-4">
        {confirming === 'leave' ? (
          <div>
            <p className="text-[14px] leading-relaxed">
              Items you shared become private to you again, and you’ll no longer
              see the others’ shared items.
              {household.isOwner && others.length > 0
                ? ` ${others[0].email} will manage the household.`
                : ''}
              {others.length === 0 ? ' The household will be removed.' : ''}
            </p>
            <div className="mt-2 flex gap-4">
              <button
                type="button"
                className={`${linkButton} text-(--st-red)!`}
                disabled={pending}
                onClick={() => run(() => removeFromHousehold(household.myId))}
              >
                Yes, leave
              </button>
              <button
                type="button"
                className={linkButton}
                onClick={() => setConfirming(null)}
              >
                Stay
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className={linkButton}
            onClick={() => setConfirming('leave')}
          >
            Leave the household…
          </button>
        )}
      </div>
      <p
        aria-live="polite"
        className="mt-3 min-h-5 text-[14px] text-(--st-amber)"
      >
        {message}
      </p>
    </div>
  );
}
