import type { Metadata } from 'next';
import Link from 'next/link';
import { safeNextPath } from '@/lib/core/redirect';
import { site } from '@/lib/core/site';
import { AuthCard } from '../auth/auth-card';
import { GoogleSignIn } from '../auth/ui';
import { RegisterForm } from './register-form';

export const metadata: Metadata = {
  title: 'Create a free account',
  description: `Start tracking your subscriptions, documents and contracts with ${site.name}. Free, with reminders before anything renews or expires.`,
  alternates: { canonical: '/register' },
};

export default async function RegisterPage(props: PageProps<'/register'>) {
  const query = await props.searchParams;
  const next = safeNextPath(query.next);
  const loginHref =
    next === '/app' ? '/login' : `/login?next=${encodeURIComponent(next)}`;

  return (
    <AuthCard
      title="Create your account"
      intro="Add what renews or expires, and we’ll remind you in time."
      footer={
        <>
          Already have an account?{' '}
          <Link href={loginHref} className="st-link">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm next={next} />
      <GoogleSignIn next={next} />
      <p className="mt-6 text-[13px] leading-relaxed text-(--st-dim)">
        By creating an account you agree to the{' '}
        <Link href="/legal#terms" className="st-link">
          terms
        </Link>
        . The{' '}
        <Link href="/legal#privacy" className="st-link">
          privacy notice
        </Link>{' '}
        explains how your data is handled.
      </p>
    </AuthCard>
  );
}
