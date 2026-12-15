import Link from 'next/link';
import type { ReactNode } from 'react';
import { FREE_LAUNCH, PLUS } from '@/lib/core/plan';

/** A short note that a feature needs Plus, with the way to get it. */
export function PlusNote({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[3px] border border-(--st-rule) bg-(--st-housing) px-5 py-4 first:mt-0">
      <p className="max-w-[40ch] text-[15px] leading-relaxed">{children}</p>
      <Link
        href="/app/settings#plan"
        className="st-btn-outline min-h-11 border-(--st-yellow)! text-(--st-yellow) hover:bg-(--st-yellow) hover:text-(--st-ink)"
      >
        {FREE_LAUNCH
          ? `About ${PLUS.name}`
          : `Get ${PLUS.name} from ${PLUS.monthly} a month`}
      </Link>
    </div>
  );
}
