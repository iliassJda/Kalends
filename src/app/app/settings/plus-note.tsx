import Link from 'next/link';
import type { ReactNode } from 'react';
import { PLUS } from '@/lib/core/plan';

/** A short note that a feature needs Plus, with the way to get it. */
export function PlusNote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-4 border-l-2 border-(--st-yellow) pl-3 text-[15px] leading-relaxed">
      {children}{' '}
      <Link
        href="/app/settings#plan"
        className="st-focus font-semibold whitespace-nowrap underline decoration-(--st-yellow) decoration-2 underline-offset-4 hover:text-(--st-yellow)"
      >
        Get {PLUS.name} from {PLUS.monthly} a month
      </Link>
    </p>
  );
}
