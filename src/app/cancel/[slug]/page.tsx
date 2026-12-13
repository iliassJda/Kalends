import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CANCEL_GUIDES } from '@/lib/core/cancel-guides';
import {
  CANCEL_PATH,
  guideBySlug,
  guideDescription,
  guideHeadline,
  guidePath,
  guideSlug,
  guideStructuredData,
  isProviderGuide,
  relatedGuides,
} from '@/lib/core/cancel-pages';
import { site } from '@/lib/core/site';
import { jsonLd } from '@/lib/core/structured-data';
import { GuideSteps } from '../guide-steps';

export const dynamicParams = false;

export function generateStaticParams() {
  return CANCEL_GUIDES.map((guide) => ({ slug: guideSlug(guide) }));
}

export async function generateMetadata(
  props: PageProps<'/cancel/[slug]'>,
): Promise<Metadata> {
  const guide = guideBySlug((await props.params).slug);
  if (!guide) return {};
  const title = guideHeadline(guide);
  const description = guideDescription(guide);
  return {
    title,
    description,
    alternates: { canonical: guidePath(guide) },
    openGraph: { title, description, url: guidePath(guide), type: 'article' },
    twitter: { title, description },
  };
}

export default async function CancelGuidePage(
  props: PageProps<'/cancel/[slug]'>,
) {
  const guide = guideBySlug((await props.params).slug);
  if (!guide) notFound();
  const provider = isProviderGuide(guide);

  return (
    <article className="grid gap-14 pt-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(guideStructuredData(guide)) }}
      />

      <div className="max-w-[680px]">
        <nav aria-label="Breadcrumb" className="text-[14px] text-(--st-dim)">
          <Link href={CANCEL_PATH} className="hover:text-(--st-white)">
            Cancel guides
          </Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page">{guide.name}</span>
        </nav>

        <h1 className="st-heading mt-6 text-[40px] sm:text-[56px]">
          {guideHeadline(guide)}
        </h1>
        <p className="mt-4 text-[18px] leading-relaxed text-(--st-white)">
          {provider
            ? 'Changing provider is usually easier than cancelling: the new one does most of the work. Here is how it goes.'
            : `The short way to stop paying for ${guide.name}, and what happens to your account afterwards.`}
        </p>

        <section aria-labelledby="steps-heading" className="mt-10">
          <h2 id="steps-heading" className="st-heading text-[30px]">
            Step by step
          </h2>
          <GuideSteps guide={guide} large />
        </section>
      </div>

      <aside className="flex flex-col gap-10 lg:pt-24">
        <section
          aria-labelledby="remind-heading"
          className="rounded-[3px] border border-(--st-yellow) p-6"
        >
          <h2 id="remind-heading" className="st-heading text-[26px]">
            Not cancelling today?
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-(--st-dim)">
            Add {provider ? 'your contract' : guide.name} to {site.name} and get
            a calm reminder before it {provider ? 'rolls over' : 'renews'}, so
            you can decide in time. Free, with no limit on what you track.
          </p>
          <Link href="/register" className="st-btn mt-5 w-full">
            Create a free account
          </Link>
        </section>

        <nav aria-labelledby="more-heading">
          <h2 id="more-heading" className="st-label mb-3">
            More cancel guides
          </h2>
          <ul className="flex flex-col">
            {relatedGuides(guide).map((other) => (
              <li key={other.id} className="border-t border-(--st-rule)">
                <Link
                  href={guidePath(other)}
                  className="block py-3 text-[15px] hover:text-(--st-yellow)"
                >
                  {guideHeadline(other)}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href={CANCEL_PATH}
            className="mt-3 inline-block text-[14px] font-semibold underline decoration-(--st-yellow) decoration-2 underline-offset-4"
          >
            All guides
          </Link>
        </nav>
      </aside>
    </article>
  );
}
