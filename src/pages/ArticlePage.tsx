import { useState } from 'react';
import { Check, Link2, Mail, Share2 } from 'lucide-react';
import { ArticleCard, formatDisplayDate } from '../components/ArticleCard';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { NewsletterBox } from '../components/NewsletterBox';
import { ResponsiveImage } from '../components/ResponsiveImage';
import { AppLink, useRouter } from '../lib/router';
import { sanitizeEditorialHtml } from '../lib/sanitize';
import { getRelatedArticles } from '../lib/search';
import { isArticlePubliclyVisible } from '../lib/seo';
import type { PublishingCatalog } from '../types/publishing';
import { NotFoundPage } from './InstitutionalPages';

export function ArticlePage({
  slug,
  catalog,
}: {
  slug: string;
  catalog: PublishingCatalog;
}) {
  const { baseUrl } = useRouter();
  const [copied, setCopied] = useState(false);

  const article = catalog.articles.find((a) => a.slug === slug && isArticlePubliclyVisible(a));
  if (!article) {
    return <NotFoundPage requestedPath={`/articles/${slug}`} catalog={catalog} />;
  }

  const author = catalog.authors.find((au) => au.id === article.authorId || au.slug === article.authorSlug);
  const related = getRelatedArticles(article, catalog.articles, 3);
  const safeHtml = sanitizeEditorialHtml(article.contentHtml);
  const publishedDisplay = formatDisplayDate(article.publishedAt || article.createdAt);
  const updatedDisplay = formatDisplayDate(article.updatedAt);

  const shareUrl = `${baseUrl}/articles/${article.slug}`;
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(article.title);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <main className="min-h-screen">
      <article className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: article.categoryName, path: `/category/${article.categorySlug}` },
            { name: article.title, path: `/articles/${article.slug}` },
          ]}
        />

        {/* Article Header */}
        <header className="mb-8 pb-8 border-b border-[#E5E0D8]">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-3">
            <AppLink
              href={`/category/${article.categorySlug}`}
              className="font-semibold uppercase tracking-wider text-[#9A3412] hover:underline"
            >
              {article.categoryName}
            </AppLink>
            <span aria-hidden="true">·</span>
            <span>{article.readingTimeMinutes} min read</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.75rem] font-bold leading-[1.15] text-[#141413] mb-4">
            {article.title}
          </h1>

          <p className="text-lg sm:text-xl text-[#44403C] leading-relaxed mb-6">
            {article.excerpt}
          </p>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#EBE6DF]">
            <div className="flex items-center gap-3">
              {author?.avatarUrl ? (
                <div className="w-11 h-11 overflow-hidden border border-[#D6CEBE] bg-[#EBE6DF] shrink-0">
                  <img
                    src={author.avatarUrl}
                    alt={author.avatarAlt || author.name}
                    width={44}
                    height={44}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : null}
              <div className="text-xs">
                <p className="text-[#141413] font-semibold">
                  <AppLink href={`/author/${article.authorSlug}`} className="hover:text-[#9A3412] hover:underline">
                    {article.authorName}
                  </AppLink>
                  {author?.role ? <span className="font-normal text-[#57534E]"> · {author.role}</span> : null}
                </p>
                <p className="text-[#57534E] mt-0.5">
                  Published <time dateTime={article.publishedAt || article.createdAt}>{publishedDisplay}</time>
                  {updatedDisplay !== publishedDisplay ? (
                    <>
                      <span aria-hidden="true"> · </span>
                      Updated <time dateTime={article.updatedAt}>{updatedDisplay}</time>
                    </>
                  ) : null}
                </p>
              </div>
            </div>

            {/* Social Sharing Links */}
            <div className="flex items-center gap-2" aria-label="Share this article">
              <a
                href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D6CEBE] bg-white text-[#141413] hover:border-[#141413]"
                aria-label="Share on X"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                X
              </a>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-3 py-1.5 text-xs font-medium border border-[#D6CEBE] bg-white text-[#141413] hover:border-[#141413]"
                aria-label="Share on LinkedIn"
              >
                LinkedIn
              </a>
              <a
                href={`mailto:?subject=${encodedTitle}&body=${encodedUrl}`}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#D6CEBE] bg-white text-[#141413] hover:border-[#141413]"
                aria-label="Share via Email"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                Email
              </a>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#D6CEBE] bg-white text-[#141413] hover:border-[#141413] cursor-pointer"
                aria-label="Copy article URL"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#14532D]" aria-hidden="true" /> : <Link2 className="w-3.5 h-3.5" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </header>

        {/* Featured Visual */}
        <figure className="mb-10">
          <ResponsiveImage
            src={article.featuredImageUrl}
            webpSrc={article.featuredImageWebpUrl}
            avifSrc={article.featuredImageAvifUrl}
            alt={article.featuredImageAlt || article.title}
            aspect="16/9"
            width={1280}
            height={720}
            priority
            sizes="(max-width: 896px) 100vw, 896px"
          />
          {article.featuredImageCaption ? (
            <figcaption className="mt-2.5 text-xs italic text-[#57534E]">
              {article.featuredImageCaption}
            </figcaption>
          ) : null}
        </figure>

        {/* Article Prose */}
        <div
          className="editorial-prose max-w-2xl mx-auto"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />

        {/* Topic Tags (clean unboxed links, zero pills) */}
        {article.tagSlugs.length > 0 ? (
          <div className="max-w-2xl mx-auto mt-10 pt-6 border-t border-[#E5E0D8] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#57534E]">
            <span className="uppercase tracking-widest font-medium text-[#78716C]">Topics:</span>
            {article.tagSlugs.map((tag) => (
              <AppLink
                key={tag}
                href={`/search?q=${encodeURIComponent(tag)}`}
                className="text-[#141413] hover:text-[#9A3412] underline underline-offset-4 decoration-[#D6CEBE]"
              >
                #{tag}
              </AppLink>
            ))}
          </div>
        ) : null}

        {/* Author Bio Box */}
        {author ? (
          <section aria-label="About the author" className="max-w-2xl mx-auto mt-10 p-6 bg-white border border-[#E5E0D8] flex flex-col sm:flex-row gap-5 items-start">
            <div className="w-16 h-16 shrink-0 overflow-hidden bg-[#EBE6DF]">
              <img
                src={author.avatarUrl}
                alt={author.avatarAlt || author.name}
                width={64}
                height={64}
                className="w-full h-full object-cover"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-1">
                About the Author
              </p>
              <h2 className="font-serif text-lg font-semibold text-[#141413]">
                <AppLink href={`/author/${author.slug}`} className="hover:underline">
                  {author.name}
                </AppLink>
              </h2>
              <p className="text-xs text-[#57534E] mb-2">{author.role}</p>
              <p className="text-sm text-[#44403C] leading-relaxed">{author.bio}</p>
            </div>
          </section>
        ) : null}
      </article>

      {/* Related Articles */}
      {related.length > 0 ? (
        <section aria-labelledby="related-heading" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-[#E5E0D8]">
          <h2 id="related-heading" className="font-serif text-2xl font-semibold text-[#141413] mb-8">
            Related Dispatches
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {related.map((rel) => (
              <ArticleCard key={rel.id} article={rel} />
            ))}
          </div>
        </section>
      ) : null}

      <NewsletterBox />
    </main>
  );
}
