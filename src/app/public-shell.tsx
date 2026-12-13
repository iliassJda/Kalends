import Link from 'next/link';
import { BLOG_PATH } from '@/lib/core/blog';
import { CANCEL_PATH } from '@/lib/core/cancel-pages';
import { site } from '@/lib/core/site';
import { Wordmark } from './wordmark';

/** Header and footer of the public reading pages: /cancel and /blog. */
export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-[1100px] items-center justify-between gap-6 px-4 py-5 sm:px-8">
        <Link href="/" className="text-[28px] leading-none">
          <Wordmark />
          <span className="sr-only"> home</span>
        </Link>
        <div className="flex items-center gap-5">
          <Link
            href="/login"
            className="st-semi hidden text-[14px] font-semibold text-(--st-white) underline-offset-4 hover:underline sm:inline"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="st-semi rounded-[3px] border border-(--st-yellow) px-4 py-2.5 text-[14px] font-semibold text-(--st-yellow) transition-colors hover:bg-(--st-yellow) hover:text-(--st-ink)"
          >
            Create an account
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pb-24 sm:px-8">
        {children}
      </main>

      <footer className="border-t border-(--st-rule)">
        <div className="mx-auto flex w-full max-w-[1100px] flex-col items-start justify-between gap-3 px-4 py-8 text-[14px] text-(--st-dim) sm:flex-row sm:items-center sm:px-8">
          <Wordmark className="text-[22px] text-(--st-white)" />
          <p>{site.tagline}</p>
          <p className="flex flex-wrap gap-x-5">
            <Link href={CANCEL_PATH} className="hover:text-(--st-white)">
              Cancel guides
            </Link>
            <Link href={BLOG_PATH} className="hover:text-(--st-white)">
              Blog
            </Link>
            <Link href="/legal" className="hover:text-(--st-white)">
              Legal and privacy
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
