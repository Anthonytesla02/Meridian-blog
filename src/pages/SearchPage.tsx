import React, { useEffect, useState } from 'react';
import { Search as SearchIcon } from 'lucide-react';
import { ArticleCard } from '../components/ArticleCard';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { NewsletterBox } from '../components/NewsletterBox';
import { AppLink, useRouter } from '../lib/router';
import { searchAndPaginateArticles } from '../lib/search';
import type { PublishingCatalog } from '../types/publishing';

export function SearchPage({ catalog }: { catalog: PublishingCatalog }) {
  const { search, navigate } = useRouter();
  const params = new URLSearchParams(search);
  const urlQuery = params.get('q') || '';
  const urlCategory = params.get('category') || '';
  const page = Math.max(1, Number(params.get('page') || '1') || 1);

  const [inputValue, setInputValue] = useState(urlQuery);

  useEffect(() => {
    setInputValue(urlQuery);
  }, [urlQuery]);

  const result = searchAndPaginateArticles(catalog.articles, {
    query: urlQuery,
    categorySlug: urlCategory || undefined,
    page,
    pageSize: 6,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextParams = new URLSearchParams();
    if (inputValue.trim()) nextParams.set('q', inputValue.trim());
    if (urlCategory) nextParams.set('category', urlCategory);
    const qs = nextParams.toString();
    navigate(qs ? `/search?${qs}` : '/search');
  };

  const selectCategory = (catSlug: string) => {
    const nextParams = new URLSearchParams();
    if (inputValue.trim()) nextParams.set('q', inputValue.trim());
    if (catSlug) nextParams.set('category', catSlug);
    const qs = nextParams.toString();
    navigate(qs ? `/search?${qs}` : '/search');
  };

  return (
    <main className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-14">
        <Breadcrumbs
          items={[
            { name: 'Home', path: '/' },
            { name: 'Search', path: '/search' },
          ]}
        />

        <header className="pb-8 mb-8 border-b border-[#E5E0D8]">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#141413] mb-4">
            Search the Archive
          </h1>

          <form onSubmit={handleSubmit} role="search" className="flex flex-col sm:flex-row gap-3 max-w-2xl mb-6">
            <label htmlFor="archive-search-input" className="sr-only">
              Search articles by headline, topic, or keyword
            </label>
            <div className="relative flex-1">
              <SearchIcon className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="archive-search-input"
                type="search"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Search silicon, grid storage, light rail, archives..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#D6CEBE] text-[#141413] placeholder:text-[#78716C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>

          {/* Interactive Section Filter Bar */}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter results by desk">
            <button
              type="button"
              onClick={() => selectCategory('')}
              className={`px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                !urlCategory
                  ? 'bg-[#141413] text-white border-[#141413]'
                  : 'bg-white text-[#44403C] border-[#D6CEBE] hover:border-[#141413]'
              }`}
            >
              All Desks
            </button>
            {catalog.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectCategory(cat.slug)}
                className={`px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                  urlCategory === cat.slug
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-white text-[#44403C] border-[#D6CEBE] hover:border-[#141413]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </header>

        <p className="text-xs font-mono tabular-nums text-[#57534E] mb-6">
          {result.total} {result.total === 1 ? 'dispatch' : 'dispatches'} matched
          {urlQuery ? ` for "${urlQuery}"` : ''}
        </p>

        {result.items.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {result.items.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        ) : (
          <div className="py-16 text-center bg-white border border-[#E5E0D8]">
            <h2 className="font-serif text-xl font-semibold text-[#141413] mb-2">No matching dispatches</h2>
            <p className="text-sm text-[#57534E] mb-6">
              Try a broader term or reset section filters to browse all reporting.
            </p>
            <AppLink href="/search" className="px-4 py-2 text-sm font-medium bg-[#141413] text-white hover:bg-[#9A3412]">
              Reset Search
            </AppLink>
          </div>
        )}
      </div>
      <NewsletterBox />
    </main>
  );
}
