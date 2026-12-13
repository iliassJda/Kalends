import type { Metadata } from 'next';
import Link from 'next/link';
import { articlePath, BLOG_PATH, formatDay } from '@/lib/core/blog';
import { CANCEL_PATH } from '@/lib/core/cancel-pages';
import { site } from '@/lib/core/site';
import { getArticles } from '@/lib/server/blog';

const title = 'Life admin, explained';
const description =
  'Plain guides to the dates that catch people out in Belgium and the rest of Europe: ID cards and passports, contracts and notice periods, insurance, subscriptions and free trials.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: BLOG_PATH },
  openGraph: { title, description, url: BLOG_PATH },
  twitter: { title, description },
};

export default function BlogIndexPage() {
  const articles = getArticles();

  return (
    <div className="pt-6">
      <h1 className="st-heading text-[44px] sm:text-[64px]">{title}</h1>
      <p className="mt-4 max-w-[60ch] text-[18px] leading-relaxed">
        The renewals, expiry dates and notice periods that come round once a
        year or once a decade, written up plainly so you know what to do and
        when.
      </p>

      {articles.length === 0 ? (
        <p className="mt-14 border-t border-(--st-rule) pt-6 text-[17px] text-(--st-dim)">
          The first guides are on their way. Until then, the{' '}
          <Link
            href={CANCEL_PATH}
            className="text-(--st-white) underline decoration-(--st-yellow) decoration-2 underline-offset-4"
          >
            cancel guides
          </Link>{' '}
          cover the subscriptions people forget most.
        </p>
      ) : (
        <ul className="mt-14 max-w-[760px]">
          {articles.map((article) => (
            <li key={article.slug} className="border-t border-(--st-rule)">
              <Link href={articlePath(article)} className="group block py-6">
                <time dateTime={article.date} className="st-label">
                  {formatDay(article.date)}
                </time>
                <h2 className="st-heading mt-2 text-[28px] group-hover:text-(--st-yellow) sm:text-[32px]">
                  {article.title}
                </h2>
                <p className="mt-2 text-[16px] leading-relaxed text-(--st-dim)">
                  {article.description}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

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
