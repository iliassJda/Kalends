'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { acceptInvite } from '../../app/settings/household-actions';

export function JoinButton({
  token,
  householdName,
}: {
  token: string;
  householdName: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  return (
    <div>
      <button
        type="button"
        className="st-btn"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError('');
            const result = await acceptInvite(token);
            if (result.ok) router.push('/app/settings#household');
            else setError(result.message ?? 'That didn’t work.');
          })
        }
      >
        {pending ? 'Joining…' : `Join ${householdName}`}
      </button>
      <p role="alert" className="mt-4 min-h-5 text-[14px] text-(--st-amber)">
        {error}
      </p>
      <Link href="/app" className="st-link text-[15px]">
        Not now
      </Link>
    </div>
  );
}
