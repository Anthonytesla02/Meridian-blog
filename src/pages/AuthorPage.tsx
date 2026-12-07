import { ArticleCard } from '../components/ArticleCard';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { NewsletterBox } from '../components/NewsletterBox';
import { ResponsiveImage } from '../components/ResponsiveImage';
import { searchAndPaginateArticles } from '../lib/search';
import type { PublishingCatalog } from '../types/publishing';
import { NotFoundPage } from './InstitutionalPages';

export function AuthorPage({
  slug,
  catalog,
}: {
  slug: string;
  catalog: PublishingCatalog;
}) {
  const author = catalog.authors.find((a) => a.slug === slug);
  if (!author) {
    return <NotFoundPage requestedPath={`/author/${slug}`} catalog={catalog} />;
  }

  const authored = searchAndPaginateArticles(catalog.articles, {
    authorSlug: author.slug,
    pageSize: 20,
  });

  return (
    <main className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-14">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: author.name, path: `/author/${author.slug}` },
          ]}
        />

        <header className="pb-10 mb-10 border-b border-[#E5E0D8] grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-3 max-w-[220px]">
            <ResponsiveImage
              src={author.avatarUrl}
              alt={author.avatarAlt || author.name}
              aspect="1/1"
              width={400}
              height={400}
              priority
            />
          </div>
          <div className="md:col-span-9">
            <p className="text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2">
              {author.role}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#141413] mb-3">
              {author.name}
            </h1>
            <p className="text-base text-[#44403C] leading-relaxed max-w-2xl mb-4">
              {author.bio}
            </p>
            {author.expertise ? (
              <p className="text-xs text-[#57534E] mb-3">
                <strong className="text-[#141413]">Coverage Beats:</strong> {author.expertise}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              {author.socialX ? (
                <a href={author.socialX} target="_blank" rel="noopener noreferrer" className="text-[#9A3412] hover:underline">
                  X / Twitter
                </a>
              ) : null}
              {author.socialLinkedin ? (
                <a href={author.socialLinkedin} target="_blank" rel="noopener noreferrer" className="text-[#9A3412] hover:underline">
                  LinkedIn
                </a>
              ) : null}
              {author.websiteUrl ? (
                <a href={author.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-[#9A3412] hover:underline">
                  Personal Website
                </a>
              ) : null}
            </div>
          </div>
        </header>

        <section aria-labelledby="author-articles-heading">
          <h2 id="author-articles-heading" className="font-serif text-2xl font-semibold text-[#141413] mb-8">
            Published Reporting by {author.name} ({authored.total})
          </h2>
          {authored.items.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {authored.items.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#57534E]">No articles published yet under this byline.</p>
          )}
        </section>
      </div>
      <NewsletterBox />
    </main>
  );
}
