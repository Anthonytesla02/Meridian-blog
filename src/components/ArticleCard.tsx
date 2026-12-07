import { AppLink } from '../lib/router';
import type { Article } from '../types/publishing';
import { ResponsiveImage } from './ResponsiveImage';

export function formatDisplayDate(iso?: string): string {
  if (!iso) return 'Recent';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function ArticleCard({
  article,
  variant = 'grid',
  priority = false,
}: {
  article: Article;
  variant?: 'hero' | 'grid' | 'compact';
  priority?: boolean;
}) {
  const articleUrl = `/articles/${article.slug}`;
  const dateStr = formatDisplayDate(article.publishedAt || article.createdAt);

  if (variant === 'compact') {
    return (
      <article className="py-4 border-b border-[#E5E0D8] last:border-b-0">
        <div className="flex items-center gap-2 text-xs text-[#57534E] mb-1.5">
          <AppLink href={`/category/${article.categorySlug}`} className="font-semibold text-[#9A3412] hover:underline">
            {article.categoryName}
          </AppLink>
          <span aria-hidden="true">·</span>
          <time dateTime={article.publishedAt || article.createdAt}>{dateStr}</time>
          <span aria-hidden="true">·</span>
          <span>{article.readingTimeMinutes} min read</span>
        </div>
        <h3 className="font-serif text-lg font-semibold leading-snug text-[#141413] mb-1.5">
          <AppLink href={articleUrl} className="hover:text-[#9A3412] transition-colors">
            {article.title}
          </AppLink>
        </h3>
        <p className="text-sm text-[#57534E] line-clamp-2 leading-relaxed">{article.excerpt}</p>
      </article>
    );
  }

  return (
    <article className="flex flex-col bg-white border border-[#E5E0D8] transition-colors hover:border-[#C7BFB1]">
      <AppLink href={articleUrl} className="block overflow-hidden">
        <ResponsiveImage
          src={article.featuredImageUrl}
          webpSrc={article.featuredImageWebpUrl}
          avifSrc={article.featuredImageAvifUrl}
          alt={article.featuredImageAlt || article.title}
          aspect={variant === 'hero' ? '16/9' : '4/3'}
          width={variant === 'hero' ? 1280 : 800}
          height={variant === 'hero' ? 720 : 600}
          priority={priority}
        />
      </AppLink>
      <div className="p-5 sm:p-6 flex flex-col flex-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-2.5">
          <AppLink
            href={`/category/${article.categorySlug}`}
            className="font-semibold uppercase tracking-wider text-[#9A3412] hover:underline"
          >
            {article.categoryName}
          </AppLink>
          <span aria-hidden="true">·</span>
          <time dateTime={article.publishedAt || article.createdAt}>{dateStr}</time>
          <span aria-hidden="true">·</span>
          <span>{article.readingTimeMinutes} min read</span>
        </div>

        <h3
          className={`font-serif font-semibold leading-snug text-[#141413] mb-2.5 ${
            variant === 'hero' ? 'text-2xl sm:text-3xl' : 'text-xl'
          }`}
        >
          <AppLink href={articleUrl} className="hover:text-[#9A3412] transition-colors">
            {article.title}
          </AppLink>
        </h3>

        <p className="text-sm text-[#57534E] leading-relaxed mb-4 flex-1 line-clamp-3">
          {article.excerpt}
        </p>

        <div className="pt-3 border-t border-[#F0ECE4] text-xs text-[#57534E]">
          By{' '}
          <AppLink href={`/author/${article.authorSlug}`} className="font-medium text-[#141413] hover:text-[#9A3412] hover:underline">
            {article.authorName}
          </AppLink>
        </div>
      </div>
    </article>
  );
}
