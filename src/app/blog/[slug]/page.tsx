import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  articlePath,
  articleStructuredData,
  BLOG_PATH,
  formatDay,
  readingMinutes,
  renderArticle,
} from '@/lib/core/blog';
import { site } from '@/lib/core/site';
import { jsonLd } from '@/lib/core/structured-data';
import { getArticle, getArticles } from '@/lib/server/blog';

export const dynamicParams = false;

export function generateStaticParams() {
  return getArticles().map((article) => ({ slug: article.slug }));
}

export async function generateMetadata(
  props: PageProps<'/blog/[slug]'>,
): Promise<Metadata> {
  const article = getArticle((await props.params).slug);
  if (!article) return {};
  const { title, description } = article;
  return {
    title,
    description,
    alternates: { canonical: articlePath(article) },
    openGraph: {
      title,
      description,
      url: articlePath(article),
      type: 'article',
      publishedTime: article.date,
      modifiedTime: article.updated ?? article.date,
    },
    twitter: { title, description },
  };
}

export default async function ArticlePage(props: PageProps<'/blog/[slug]'>) {
  const article = getArticle((await props.params).slug);
  if (!article) notFound();
  const others = getArticles()
    .filter((other) => other.slug !== article.slug)
    .slice(0, 5);

  return (
    <article className="grid gap-14 pt-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(articleStructuredData(article)),
        }}
      />

      <div className="max-w-[680px]">
        <nav aria-label="Breadcrumb" className="text-[14px] text-(--st-dim)">
          <Link href={BLOG_PATH} className="hover:text-(--st-white)">
            Blog
          </Link>
        </nav>

        <h1 className="st-heading mt-6 text-[40px] sm:text-[56px]">
          {article.title}
        </h1>
        <p className="mt-4 text-[14px] text-(--st-dim)">
          <time dateTime={article.date}>{formatDay(article.date)}</time>
          {article.updated && (
            <>
              {' · Updated '}
              <time dateTime={article.updated}>
                {formatDay(article.updated)}
              </time>
            </>
          )}
          {` · ${readingMinutes(article.body)} min read`}
        </p>

        <div
          className="st-prose mt-10"
          dangerouslySetInnerHTML={{ __html: renderArticle(article.body) }}
        />
      </div>

      <aside className="flex flex-col gap-10 lg:pt-24">
        <section
          aria-labelledby="remind-heading"
          className="rounded-[3px] border border-(--st-yellow) p-6"
        >
          <h2 id="remind-heading" className="st-heading text-[26px]">
            Let {site.name} remember it
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-(--st-dim)">
            Add the date once and get a calm reminder before anything renews,
            charges you or expires. Free, with no limit on what you track.
          </p>
          <Link href="/register" className="st-btn mt-5 w-full">
            Create a free account
          </Link>
        </section>

        {others.length > 0 && (
          <nav aria-labelledby="more-heading">
            <h2 id="more-heading" className="st-label mb-3">
              More from the blog
            </h2>
            <ul className="flex flex-col">
              {others.map((other) => (
                <li key={other.slug} className="border-t border-(--st-rule)">
                  <Link
                    href={articlePath(other)}
                    className="block py-3 text-[15px] hover:text-(--st-yellow)"
                  >
                    {other.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </aside>
    </article>
  );
}
