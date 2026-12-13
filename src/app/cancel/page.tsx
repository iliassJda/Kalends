import type { Metadata } from 'next';
import Link from 'next/link';
import { CANCEL_GUIDES, GUIDES_CHECKED } from '@/lib/core/cancel-guides';
import {
  CANCEL_PATH,
  guideHeadline,
  guidePath,
  isProviderGuide,
} from '@/lib/core/cancel-pages';
import { site } from '@/lib/core/site';

const title = 'How to cancel a subscription';
const description = `Short, checked steps to cancel Netflix, Spotify, Disney+, Amazon Prime, Adobe, gym memberships and more, or to switch internet and energy providers. Updated ${GUIDES_CHECKED}.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: CANCEL_PATH },
  openGraph: { title, description, url: CANCEL_PATH },
  twitter: { title, description },
};

const brands = CANCEL_GUIDES.filter((guide) => !isProviderGuide(guide));
const providers = CANCEL_GUIDES.filter(isProviderGuide);

function GuideList({ guides }: { guides: typeof CANCEL_GUIDES }) {
  return (
    <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
      {guides.map((guide) => (
        <li key={guide.id} className="border-t border-(--st-rule)">
          <Link
            href={guidePath(guide)}
            className="group flex items-baseline justify-between gap-4 py-4"
          >
            <span className="text-[17px] group-hover:text-(--st-yellow)">
              {guide.name}
            </span>
            <span
              aria-hidden="true"
              className="text-(--st-dim) group-hover:text-(--st-yellow)"
            >
              →
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function CancelIndexPage() {
  return (
    <div className="pt-6">
      <h1 className="st-heading text-[44px] sm:text-[64px]">{title}</h1>
      <p className="mt-4 max-w-[60ch] text-[18px] leading-relaxed">
        The quickest way out of the subscriptions and contracts people forget
        about most. Each guide is a few short steps and a link to the provider’s
        own help page, checked {GUIDES_CHECKED}.
      </p>

      <section aria-labelledby="subs-heading" className="mt-14">
        <h2 id="subs-heading" className="st-label mb-3">
          Subscriptions
        </h2>
        <GuideList guides={brands} />
      </section>

      <section aria-labelledby="providers-heading" className="mt-14">
        <h2 id="providers-heading" className="st-label mb-3">
          Contracts and providers
        </h2>
        <ul className="grid gap-x-10 sm:grid-cols-2">
          {providers.map((guide) => (
            <li key={guide.id} className="border-t border-(--st-rule)">
              <Link
                href={guidePath(guide)}
                className="block py-4 text-[17px] hover:text-(--st-yellow)"
              >
                {guideHeadline(guide)}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20 max-w-[60ch] border-t border-(--st-rule) pt-10">
        <h2 className="st-heading text-[30px]">Rather not have to remember?</h2>
        <p className="mt-3 text-[16px] leading-relaxed text-(--st-dim)">
          {site.description}
        </p>
        <Link href="/register" className="st-btn mt-6">
          Create a free account
        </Link>
      </section>
    </div>
  );
}
