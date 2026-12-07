import type { Article } from '../types/publishing';
import { isArticlePubliclyVisible } from './seo';
import { stripHtmlToText } from './sanitize';

export interface SearchOptions {
  query?: string;
  categorySlug?: string;
  tagSlug?: string;
  authorSlug?: string;
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function getPublicArticles(articles: Article[], nowIso: string = new Date().toISOString()): Article[] {
  return articles
    .filter((a) => isArticlePubliclyVisible(a, nowIso))
    .sort((a, b) => {
      const dateA = a.publishedAt || a.createdAt;
      const dateB = b.publishedAt || b.createdAt;
      return dateB.localeCompare(dateA);
    });
}

export function searchAndPaginateArticles(
  articles: Article[],
  options: SearchOptions,
  nowIso: string = new Date().toISOString()
): PaginatedResult<Article> {
  const pageSize = Math.max(1, Math.min(50, options.pageSize || 6));
  const rawQuery = (options.query || '').trim().toLowerCase();
  const terms = rawQuery.split(/\s+/).filter(Boolean);

  let filtered = getPublicArticles(articles, nowIso);

  if (options.categorySlug) {
    filtered = filtered.filter((a) => a.categorySlug === options.categorySlug);
  }
  if (options.tagSlug) {
    filtered = filtered.filter((a) => a.tagSlugs.includes(options.tagSlug!));
  }
  if (options.authorSlug) {
    filtered = filtered.filter((a) => a.authorSlug === options.authorSlug);
  }

  if (terms.length > 0) {
    const scored = filtered
      .map((article) => {
        const title = article.title.toLowerCase();
        const excerpt = article.excerpt.toLowerCase();
        const category = article.categoryName.toLowerCase();
        const tags = article.tagSlugs.join(' ').toLowerCase();
        const body = stripHtmlToText(article.contentHtml).toLowerCase();
        let score = 0;

        for (const term of terms) {
          if (title.includes(term)) score += 6;
          if (category.includes(term) || tags.includes(term)) score += 4;
          if (excerpt.includes(term)) score += 3;
          if (body.includes(term)) score += 1;
        }
        return { article, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score);

    filtered = scored.map((item) => item.article);
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, options.page || 1));
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}

export function getRelatedArticles(
  target: Article,
  allArticles: Article[],
  limitCount: number = 3,
  nowIso: string = new Date().toISOString()
): Article[] {
  const candidates = getPublicArticles(allArticles, nowIso).filter((a) => a.slug !== target.slug);

  const scored = candidates.map((candidate) => {
    let score = 0;
    if (target.internalLinks.includes(candidate.slug)) score += 10;
    if (candidate.categorySlug === target.categorySlug) score += 5;
    for (const tag of candidate.tagSlugs) {
      if (target.tagSlugs.includes(tag)) score += 3;
    }
    if (candidate.authorSlug === target.authorSlug) score += 1;
    return { candidate, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limitCount)
    .map((s) => s.candidate);
}
