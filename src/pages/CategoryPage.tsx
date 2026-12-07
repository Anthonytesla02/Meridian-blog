import { ArticleCard } from '../components/ArticleCard';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { NewsletterBox } from '../components/NewsletterBox';
import { AppLink, useRouter } from '../lib/router';
import { searchAndPaginateArticles } from '../lib/search';
import type { PublishingCatalog } from '../types/publishing';
import { NotFoundPage } from './InstitutionalPages';

export function CategoryPage({
  slug,
  catalog,
}: {
  slug: string;
  catalog: PublishingCatalog;
}) {
  const { search } = useRouter();
  const category = catalog.categories.find((c) => c.slug === slug);

  if (!category) {
    return <NotFoundPage requestedPath={`/category/${slug}`} catalog={catalog} />;
  }

  const params = new URLSearchParams(search);
  const page = Math.max(1, Number(params.get('page') || '1') || 1);
  const result = searchAndPaginateArticles(catalog.articles, {
    categorySlug: category.slug,
    page,
    pageSize: 6,
  });

  return (
    <main className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-14">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: category.name, path: `/category/${category.slug}` },
          ]}
        />

        <header className="pb-8 mb-10 border-b border-[#E5E0D8]">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2">
            Section Desk
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#141413] mb-3">
            {category.name}
          </h1>
          <p className="text-base text-[#57534E] max-w-2xl leading-relaxed">
            {category.description}
          </p>
        </header>

        {result.items.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {result.items.map((article, idx) => (
                <ArticleCard key={article.id} article={article} priority={idx === 0} />
              ))}
            </div>

            {result.totalPages > 1 ? (
              <nav aria-label="Category pagination" className="mt-12 flex items-center justify-between border-t border-[#E5E0D8] pt-6">
                <span className="text-xs font-mono tabular-nums text-[#57534E]">
                  Page {result.page} of {result.totalPages} ({result.total} articles)
                </span>
                <div className="flex items-center gap-2">
                  {result.page > 1 ? (
                    <AppLink
                      href={result.page === 2 ? `/category/${category.slug}` : `/category/${category.slug}?page=${result.page - 1}`}
                      className="px-4 py-2 text-xs font-medium border border-[#D6CEBE] bg-white hover:border-[#141413]"
                    >
                      Previous
                    </AppLink>
                  ) : null}
                  {result.page < result.totalPages ? (
                    <AppLink
                      href={`/category/${category.slug}?page=${result.page + 1}`}
                      className="px-4 py-2 text-xs font-medium border border-[#D6CEBE] bg-white hover:border-[#141413]"
                    >
                      Next
                    </AppLink>
                  ) : null}
                </div>
              </nav>
            ) : null}
          </>
        ) : (
          <div className="py-16 text-center bg-white border border-[#E5E0D8]">
            <p className="font-serif text-xl text-[#141413] mb-2">No published stories in {category.name} yet</p>
            <p className="text-sm text-[#57534E] mb-6">Explore other desks or search the full publication archive.</p>
            <AppLink href="/" className="px-4 py-2 text-sm font-medium bg-[#141413] text-white hover:bg-[#9A3412]">
              Back to Homepage
            </AppLink>
          </div>
        )}
      </div>
      <NewsletterBox />
    </main>
  );
}
