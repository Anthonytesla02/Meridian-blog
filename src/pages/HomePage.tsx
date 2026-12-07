import { ArrowRight } from 'lucide-react';
import { ArticleCard, formatDisplayDate } from '../components/ArticleCard';
import { NewsletterBox } from '../components/NewsletterBox';
import { ResponsiveImage } from '../components/ResponsiveImage';
import { AppLink } from '../lib/router';
import { getPublicArticles } from '../lib/search';
import type { PublishingCatalog } from '../types/publishing';

export function HomePage({ catalog }: { catalog: PublishingCatalog }) {
  const publicArticles = getPublicArticles(catalog.articles);
  const featured = publicArticles.filter((a) => a.featured);
  const leadStory = featured[0] || publicArticles[0];
  const secondaryFeatured = featured.filter((a) => a.id !== leadStory?.id).slice(0, 3);
  const latestSidebar = publicArticles.filter((a) => a.id !== leadStory?.id).slice(0, 4);
  const remainingLatest = publicArticles.filter(
    (a) => a.id !== leadStory?.id && !secondaryFeatured.some((f) => f.id === a.id)
  );

  return (
    <main className="min-h-screen">
      {/* Masthead Editorial Intro + Tier 1 Lead Feature */}
      <section aria-labelledby="lead-story-heading" className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 border-b border-[#E5E0D8]">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-6 mb-8 border-b border-[#E5E0D8]">
          <p className="text-xs uppercase tracking-widest text-[#57534E]">
            Independent Journalism · Technology, Policy &amp; Civic Systems
          </p>
          <p className="text-xs font-mono tabular-nums text-[#78716C]">
            {publicArticles.length} Published Dispatches
          </p>
        </div>

        {leadStory ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Primary Lead Story (8 cols) */}
            <article className="lg:col-span-8">
              <AppLink href={`/articles/${leadStory.slug}`} className="block mb-5">
                <ResponsiveImage
                  src={leadStory.featuredImageUrl}
                  webpSrc={leadStory.featuredImageWebpUrl}
                  avifSrc={leadStory.featuredImageAvifUrl}
                  alt={leadStory.featuredImageAlt || leadStory.title}
                  aspect="16/9"
                  width={1280}
                  height={720}
                  priority
                  sizes="(max-width: 1024px) 100vw, 800px"
                />
              </AppLink>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-3">
                <AppLink
                  href={`/category/${leadStory.categorySlug}`}
                  className="font-semibold uppercase tracking-wider text-[#9A3412] hover:underline"
                >
                  {leadStory.categoryName}
                </AppLink>
                <span aria-hidden="true">·</span>
                <time dateTime={leadStory.publishedAt || leadStory.createdAt}>
                  {formatDisplayDate(leadStory.publishedAt || leadStory.createdAt)}
                </time>
                <span aria-hidden="true">·</span>
                <span>{leadStory.readingTimeMinutes} min read</span>
              </div>

              <h1
                id="lead-story-heading"
                className="font-serif text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-[1.15] text-[#141413] mb-4"
              >
                <AppLink href={`/articles/${leadStory.slug}`} className="hover:text-[#9A3412] transition-colors">
                  {leadStory.title}
                </AppLink>
              </h1>

              <p className="text-base sm:text-lg text-[#44403C] leading-relaxed mb-5 max-w-3xl">
                {leadStory.excerpt}
              </p>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-[#EBE6DF]">
                <p className="text-xs text-[#57534E]">
                  Reported by{' '}
                  <AppLink
                    href={`/author/${leadStory.authorSlug}`}
                    className="font-semibold text-[#141413] hover:text-[#9A3412] hover:underline"
                  >
                    {leadStory.authorName}
                  </AppLink>
                </p>
                <AppLink
                  href={`/articles/${leadStory.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A3412] hover:underline whitespace-nowrap"
                >
                  Read full dispatch
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </AppLink>
              </div>
            </article>

            {/* Right Sidebar: Latest Headlines (4 cols) */}
            <aside aria-labelledby="latest-sidebar-heading" className="lg:col-span-4 lg:border-l lg:border-[#E5E0D8] lg:pl-8">
              <h2 id="latest-sidebar-heading" className="text-xs uppercase tracking-widest font-semibold text-[#141413] pb-3 border-b border-[#141413] mb-2">
                Latest Dispatches
              </h2>
              <div>
                {latestSidebar.map((article) => (
                  <ArticleCard key={article.id} article={article} variant="compact" />
                ))}
              </div>
              <div className="pt-4 mt-2 border-t border-[#E5E0D8]">
                <AppLink
                  href="/search"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413] hover:text-[#9A3412]"
                >
                  Browse full archive
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </AppLink>
              </div>
            </aside>
          </div>
        ) : (
          <div className="py-12 text-center text-[#57534E]">
            <p className="font-serif text-xl">No dispatches published yet.</p>
          </div>
        )}
      </section>

      {/* Sections Directory Strip */}
      <section aria-labelledby="sections-heading" className="max-w-6xl mx-auto px-4 sm:px-6 py-10 border-b border-[#E5E0D8]">
        <div className="flex items-baseline justify-between mb-6">
          <h2 id="sections-heading" className="font-serif text-2xl font-semibold text-[#141413]">
            Coverage Desks
          </h2>
          <AppLink href="/editorial-policy" className="text-xs font-medium text-[#57534E] hover:text-[#9A3412] underline underline-offset-4">
            Editorial standards
          </AppLink>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {catalog.categories.map((cat) => {
            const count = publicArticles.filter((a) => a.categorySlug === cat.slug).length;
            return (
              <AppLink
                key={cat.id}
                href={`/category/${cat.slug}`}
                className="group block p-5 bg-white border border-[#E5E0D8] hover:border-[#9A3412] transition-colors"
              >
                <div className="flex items-baseline justify-between mb-2">
                  <h3 className="font-serif text-lg font-semibold text-[#141413] group-hover:text-[#9A3412] transition-colors">
                    {cat.name}
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-[#78716C]">{count}</span>
                </div>
                <p className="text-xs text-[#57534E] leading-relaxed line-clamp-2">{cat.description}</p>
              </AppLink>
            );
          })}
        </div>
      </section>

      {/* Tier 2: Featured Reports */}
      {secondaryFeatured.length > 0 ? (
        <section aria-labelledby="featured-reports-heading" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-b border-[#E5E0D8]">
          <div className="flex items-baseline justify-between mb-8">
            <h2 id="featured-reports-heading" className="font-serif text-2xl sm:text-3xl font-semibold text-[#141413]">
              Featured Investigations
            </h2>
            <AppLink href="/search" className="text-xs font-semibold text-[#9A3412] hover:underline">
              Search all reports
            </AppLink>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {secondaryFeatured.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Tier 3: Recent Archive */}
      {remainingLatest.length > 0 ? (
        <section aria-labelledby="archive-heading" className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <h2 id="archive-heading" className="font-serif text-2xl font-semibold text-[#141413] mb-8">
            More from the Archive
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {remainingLatest.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        </section>
      ) : null}

      <NewsletterBox />
    </main>
  );
}
