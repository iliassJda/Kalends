import { createHash } from 'node:crypto';
import type { Metadata } from 'next';
import Link from 'next/link';
import { isInviteToken } from '@/lib/core/household';
import { site } from '@/lib/core/site';
import { getCurrentUser } from '@/lib/server/auth';
import { supabaseAdmin } from '@/lib/server/supabase';
import { AuthCard } from '../../auth/auth-card';
import { JoinButton } from './join-button';

export const metadata: Metadata = {
  title: `Join a household — ${site.name}`,
  robots: { index: false },
};

/** Looks the invite up by the hash of the link's secret. */
async function findInvite(token: string) {
  if (!isInviteToken(token)) return null;
  const { data } = await supabaseAdmin
    .from('household_invites')
    .select('email, expires_at, accepted_at, invited_by, households(name)')
    .eq('token_hash', createHash('sha256').update(token).digest('hex'))
    .maybeSingle();
  if (!data) return null;
  const { data: inviter } = data.invited_by
    ? await supabaseAdmin
        .from('household_members')
        .select('email')
        .eq('user_id', data.invited_by)
        .maybeSingle()
    : { data: null };
  return {
    email: data.email,
    householdName: data.households?.name ?? 'a household',
    inviter: inviter?.email ?? null,
    usable: !data.accepted_at && Date.parse(data.expires_at) > Date.now(),
  };
}

export default async function InvitePage(props: PageProps<'/invite/[token]'>) {
  const { token } = await props.params;
  const [invite, user] = await Promise.all([
    findInvite(token),
    getCurrentUser(),
  ]);

  if (!invite || !invite.usable) {
    return (
      <AuthCard
        title="Invite not valid"
        intro="This invite has expired, was already used, or was withdrawn. Ask the person who invited you to send a new one."
      >
        <Link href={user ? '/app' : '/'} className="st-btn">
          {user ? 'Go to your items' : `Go to ${site.name}`}
        </Link>
      </AuthCard>
    );
  }

  const here = `/invite/${token}`;
  const intro = (
    <>
      {invite.inviter ?? 'Someone'} invited you to share renewals, bills and
      other dates in{' '}
      <span className="font-semibold text-(--st-white)">
        {invite.householdName}
      </span>
      . Your own items stay private unless you choose to share them.
    </>
  );

  if (!user) {
    return (
      <AuthCard title="Join a household" intro={intro}>
        <p className="text-[15px] leading-relaxed">
          Sign in or create an account with{' '}
          <span className="font-semibold">{invite.email}</span> to join.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={`/register?next=${encodeURIComponent(here)}`}
            className="st-btn"
          >
            Create an account
          </Link>
          <Link
            href={`/login?next=${encodeURIComponent(here)}`}
            className="st-btn-outline"
          >
            Sign in
          </Link>
        </div>
      </AuthCard>
    );
  }

  if ((user.email ?? '').toLowerCase() !== invite.email) {
    return (
      <AuthCard title="Join a household" intro={intro}>
        <p className="text-[15px] leading-relaxed">
          This invite is for{' '}
          <span className="font-semibold">{invite.email}</span>, but you’re
          signed in as <span className="font-semibold">{user.email}</span>. Sign
          out and sign in with the invited address to join.
        </p>
        <form action="/auth/signout" method="post" className="mt-6">
          <input
            type="hidden"
            name="next"
            value={`/login?next=${encodeURIComponent(here)}`}
          />
          <button type="submit" className="st-btn">
            Sign out and switch account
          </button>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Join a household" intro={intro}>
      <JoinButton token={token} householdName={invite.householdName} />
    </AuthCard>
  );
}
