import type {
  Article,
  Author,
  BreadcrumbItem,
  Category,
  PageSeoMeta,
  PublishingCatalog,
  RedirectRule,
} from '../types/publishing';
import { escapeHtml, stripHtmlToText } from './sanitize';

export const SITE_NAME = 'Meridian Review';
export const SITE_TAGLINE = 'Independent Journalism on Technology, Policy & Civic Systems';
export const SITE_DEFAULT_DESCRIPTION =
  'Reporting and structural analysis on semiconductors, clean energy grids, urban transit, and digital civic infrastructure.';
export const DEFAULT_OG_IMAGE = '/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg';

export function buildSlug(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function calculateReadingTime(html: string): number {
  const words = stripHtmlToText(html).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function isArticlePubliclyVisible(article: Article, nowIso: string = new Date().toISOString()): boolean {
  if (article.status === 'published') return true;
  if (article.status === 'scheduled' && article.scheduledFor) {
    return article.scheduledFor <= nowIso;
  }
  return false;
}

export function normalizePathname(pathname: string): string {
  const clean = (pathname || '/').split('?')[0].split('#')[0] || '/';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean;
}

export function matchRedirect(pathname: string, redirects: RedirectRule[]): RedirectRule | null {
  const normalized = normalizePathname(pathname);
  return (
    redirects.find((rule) => rule.active && normalizePathname(rule.sourcePath) === normalized) || null
  );
}

export function buildOrganizationJsonLd(baseUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: baseUrl,
    description: SITE_DEFAULT_DESCRIPTION,
    logo: {
      '@type': 'ImageObject',
      url: `${baseUrl}${DEFAULT_OG_IMAGE}`,
    },
    sameAs: ['https://x.com/meridianreview', 'https://www.linkedin.com/company/meridian-review'],
  };
}

export function buildWebsiteJsonLd(baseUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: baseUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${baseUrl}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[], baseUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${baseUrl}${item.path}`,
    })),
  };
}

export function buildArticleJsonLd(article: Article, author: Author | undefined, baseUrl: string): Record<string, unknown> {
  const imageUrl = article.featuredImageUrl.startsWith('http')
    ? article.featuredImageUrl
    : `${baseUrl}${article.featuredImageUrl}`;

  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: article.seoTitle || article.title,
    description: article.seoDescription || article.excerpt,
    image: [imageUrl],
    datePublished: article.publishedAt || article.createdAt,
    dateModified: article.updatedAt,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': article.canonicalUrl || `${baseUrl}/articles/${article.slug}`,
    },
    author: {
      '@type': 'Person',
      name: author?.name || article.authorName,
      url: `${baseUrl}/author/${author?.slug || article.authorSlug}`,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: {
        '@type': 'ImageObject',
        url: `${baseUrl}${DEFAULT_OG_IMAGE}`,
      },
    },
    articleSection: article.categoryName,
  };
}

export function resolveBaseUrl(origin?: string): string {
  const raw = origin || process.env.APP_URL || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function resolvePageSeoMeta(
  urlPath: string,
  catalog: PublishingCatalog,
  baseUrl: string
): { meta: PageSeoMeta; statusCode: number } {
  const cleanUrl = urlPath.split('?')[0] || '/';
  const pathname = normalizePathname(cleanUrl);
  const queryString = urlPath.includes('?') ? urlPath.slice(urlPath.indexOf('?')) : '';
  const searchParams = new URLSearchParams(queryString);

  if (pathname === '/') {
    return {
      statusCode: 200,
      meta: {
        title: `${SITE_NAME} – ${SITE_TAGLINE}`,
        description: SITE_DEFAULT_DESCRIPTION,
        canonicalUrl: `${baseUrl}/`,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: `${baseUrl}${DEFAULT_OG_IMAGE}`,
        ogImageAlt: 'Meridian Review lead editorial feature',
        jsonLd: [buildOrganizationJsonLd(baseUrl), buildWebsiteJsonLd(baseUrl)],
      },
    };
  }

  if (pathname.startsWith('/category/')) {
    const slug = pathname.replace('/category/', '');
    const category = catalog.categories.find((c) => c.slug === slug);
    if (!category) {
      return notFoundMeta(pathname, baseUrl);
    }
    const pageNum = Math.max(1, Number(searchParams.get('page') || '1') || 1);
    const canonical = pageNum > 1 ? `${baseUrl}/category/${category.slug}?page=${pageNum}` : `${baseUrl}/category/${category.slug}`;
    return {
      statusCode: 200,
      meta: {
        title: `${category.seoTitle || category.name} – ${SITE_NAME}`,
        description: category.seoDescription || category.description,
        canonicalUrl: canonical,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: `${baseUrl}${DEFAULT_OG_IMAGE}`,
        ogImageAlt: `${category.name} coverage at ${SITE_NAME}`,
        jsonLd: [
          buildOrganizationJsonLd(baseUrl),
          buildBreadcrumbJsonLd(
            [
              { name: 'Home', path: '/' },
              { name: category.name, path: `/category/${category.slug}` },
            ],
            baseUrl
          ),
        ],
      },
    };
  }

  if (pathname.startsWith('/articles/')) {
    const slug = pathname.replace('/articles/', '');
    const article = catalog.articles.find((a) => a.slug === slug && isArticlePubliclyVisible(a));
    if (!article) {
      return notFoundMeta(pathname, baseUrl);
    }
    const author = catalog.authors.find((au) => au.id === article.authorId || au.slug === article.authorSlug);
    const canonicalUrl = article.canonicalUrl && article.canonicalUrl.startsWith('http')
      ? article.canonicalUrl
      : `${baseUrl}/articles/${article.slug}`;
    const ogImage = article.featuredImageUrl.startsWith('http')
      ? article.featuredImageUrl
      : `${baseUrl}${article.featuredImageUrl || DEFAULT_OG_IMAGE}`;

    return {
      statusCode: 200,
      meta: {
        title: `${article.seoTitle || article.title} – ${SITE_NAME}`,
        description: article.seoDescription || article.excerpt,
        canonicalUrl,
        robots: article.noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large',
        ogType: 'article',
        ogImage,
        ogImageAlt: article.featuredImageAlt || article.title,
        publishedTime: article.publishedAt || article.createdAt,
        modifiedTime: article.updatedAt,
        authorName: article.authorName,
        sectionName: article.categoryName,
        jsonLd: [
          buildArticleJsonLd(article, author, baseUrl),
          buildBreadcrumbJsonLd(
            [
              { name: 'Home', path: '/' },
              { name: article.categoryName, path: `/category/${article.categorySlug}` },
              { name: article.title, path: `/articles/${article.slug}` },
            ],
            baseUrl
          ),
        ],
      },
    };
  }

  if (pathname.startsWith('/author/')) {
    const slug = pathname.replace('/author/', '');
    const author = catalog.authors.find((a) => a.slug === slug);
    if (!author) {
      return notFoundMeta(pathname, baseUrl);
    }
    const ogImage = author.avatarUrl.startsWith('http') ? author.avatarUrl : `${baseUrl}${author.avatarUrl}`;
    return {
      statusCode: 200,
      meta: {
        title: `${author.name}, ${author.role} – ${SITE_NAME}`,
        description: author.bio.slice(0, 158),
        canonicalUrl: `${baseUrl}/author/${author.slug}`,
        robots: 'index, follow',
        ogType: 'profile',
        ogImage,
        ogImageAlt: author.avatarAlt || author.name,
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'Person',
            name: author.name,
            jobTitle: author.role,
            description: author.bio,
            url: `${baseUrl}/author/${author.slug}`,
          },
          buildBreadcrumbJsonLd(
            [
              { name: 'Home', path: '/' },
              { name: author.name, path: `/author/${author.slug}` },
            ],
            baseUrl
          ),
        ],
      },
    };
  }

  if (pathname === '/search') {
    const q = searchParams.get('q')?.trim() || '';
    return {
      statusCode: 200,
      meta: {
        title: q ? `Search results for "${q}" – ${SITE_NAME}` : `Search the Archive – ${SITE_NAME}`,
        description: `Search investigative reporting, policy briefs, and technology dispatches across ${SITE_NAME}.`,
        canonicalUrl: `${baseUrl}/search`,
        robots: q ? 'noindex, follow' : 'index, follow',
        ogType: 'website',
        ogImage: `${baseUrl}${DEFAULT_OG_IMAGE}`,
        ogImageAlt: `${SITE_NAME} archive search`,
        jsonLd: [
          buildBreadcrumbJsonLd(
            [
              { name: 'Home', path: '/' },
              { name: 'Search', path: '/search' },
            ],
            baseUrl
          ),
        ],
      },
    };
  }

  const staticPages: Record<string, { title: string; description: string }> = {
    '/about': {
      title: `About ${SITE_NAME} – Editorial Mission & Newsroom`,
      description: `Learn about ${SITE_NAME}'s independent reporting standards, newsroom masthead, and public-interest coverage.`,
    },
    '/contact': {
      title: `Contact the Newsroom – ${SITE_NAME}`,
      description: `Reach ${SITE_NAME} editors for story tips, corrections, syndication inquiries, and newsletter support.`,
    },
    '/editorial-policy': {
      title: `Editorial Policy & Corrections Standards – ${SITE_NAME}`,
      description: `Read ${SITE_NAME}'s strict standards on source verification, editorial independence, conflicts of interest, and corrections.`,
    },
    '/privacy-policy': {
      title: `Privacy Policy – ${SITE_NAME}`,
      description: `How ${SITE_NAME} collects, protects, and limits reader data across newsletter subscriptions and editorial inquiries.`,
    },
    '/terms': {
      title: `Terms and Conditions – ${SITE_NAME}`,
      description: `Terms of access, copyright licensing, and acceptable use governing ${SITE_NAME}.`,
    },
  };

  if (staticPages[pathname]) {
    const info = staticPages[pathname];
    return {
      statusCode: 200,
      meta: {
        title: info.title,
        description: info.description,
        canonicalUrl: `${baseUrl}${pathname}`,
        robots: 'index, follow',
        ogType: 'website',
        ogImage: `${baseUrl}${DEFAULT_OG_IMAGE}`,
        ogImageAlt: `${SITE_NAME}`,
        jsonLd: [
          buildOrganizationJsonLd(baseUrl),
          buildBreadcrumbJsonLd(
            [
              { name: 'Home', path: '/' },
              { name: info.title.split('–')[0].trim(), path: pathname },
            ],
            baseUrl
          ),
        ],
      },
    };
  }

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return {
      statusCode: 200,
      meta: {
        title: `Editorial Admin Studio – ${SITE_NAME}`,
        description: `Private editorial management console for ${SITE_NAME}.`,
        canonicalUrl: `${baseUrl}/admin`,
        robots: 'noindex, nofollow, noarchive',
        ogType: 'website',
        ogImage: `${baseUrl}${DEFAULT_OG_IMAGE}`,
        ogImageAlt: `${SITE_NAME} Admin`,
        jsonLd: [],
      },
    };
  }

  return notFoundMeta(pathname, baseUrl);
}

function notFoundMeta(pathname: string, baseUrl: string): { meta: PageSeoMeta; statusCode: number } {
  return {
    statusCode: 404,
    meta: {
      title: `Page Not Found (404) – ${SITE_NAME}`,
      description: `The requested page at ${pathname} could not be found on ${SITE_NAME}.`,
      canonicalUrl: `${baseUrl}${pathname}`,
      robots: 'noindex, follow',
      ogType: 'website',
      ogImage: `${baseUrl}${DEFAULT_OG_IMAGE}`,
      ogImageAlt: `${SITE_NAME}`,
      jsonLd: [],
    },
  };
}

export function renderHeadTagsHtml(meta: PageSeoMeta): string {
  const jsonLdScripts = meta.jsonLd
    .map(
      (schema) =>
        `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`
    )
    .join('\n    ');

  const articleTags =
    meta.ogType === 'article'
      ? [
          meta.publishedTime
            ? `<meta property="article:published_time" content="${escapeHtml(meta.publishedTime)}" />`
            : '',
          meta.modifiedTime
            ? `<meta property="article:modified_time" content="${escapeHtml(meta.modifiedTime)}" />`
            : '',
          meta.sectionName
            ? `<meta property="article:section" content="${escapeHtml(meta.sectionName)}" />`
            : '',
          meta.authorName
            ? `<meta property="article:author" content="${escapeHtml(meta.authorName)}" />`
            : '',
        ]
          .filter(Boolean)
          .join('\n    ')
      : '';

  return [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="robots" content="${escapeHtml(meta.robots)}" />`,
    `<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:type" content="${escapeHtml(meta.ogType)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(meta.ogImage)}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(meta.ogImageAlt)}" />`,
    articleTags,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(meta.ogImage)}" />`,
    jsonLdScripts,
  ]
    .filter(Boolean)
    .join('\n    ');
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildXmlSitemap(
  articles: Article[],
  categories: Category[],
  authors: Author[],
  baseUrl: string,
  nowIso: string = new Date().toISOString()
): string {
  const urls: Array<{ loc: string; lastmod?: string; changefreq: string; priority: string }> = [
    { loc: `${baseUrl}/`, lastmod: nowIso.slice(0, 10), changefreq: 'daily', priority: '1.0' },
    { loc: `${baseUrl}/about`, changefreq: 'monthly', priority: '0.5' },
    { loc: `${baseUrl}/contact`, changefreq: 'monthly', priority: '0.5' },
    { loc: `${baseUrl}/editorial-policy`, changefreq: 'monthly', priority: '0.5' },
    { loc: `${baseUrl}/privacy-policy`, changefreq: 'yearly', priority: '0.3' },
    { loc: `${baseUrl}/terms`, changefreq: 'yearly', priority: '0.3' },
  ];

  for (const cat of categories) {
    urls.push({
      loc: `${baseUrl}/category/${cat.slug}`,
      lastmod: (cat.updatedAt || nowIso).slice(0, 10),
      changefreq: 'daily',
      priority: '0.8',
    });
  }

  for (const author of authors) {
    urls.push({
      loc: `${baseUrl}/author/${author.slug}`,
      lastmod: (author.updatedAt || nowIso).slice(0, 10),
      changefreq: 'weekly',
      priority: '0.6',
    });
  }

  for (const article of articles) {
    if (!isArticlePubliclyVisible(article, nowIso) || article.noIndex) {
      continue;
    }
    const loc =
      article.canonicalUrl && article.canonicalUrl.startsWith('http')
        ? article.canonicalUrl
        : `${baseUrl}/articles/${article.slug}`;
    urls.push({
      loc,
      lastmod: (article.updatedAt || article.publishedAt || nowIso).slice(0, 10),
      changefreq: 'weekly',
      priority: article.featured ? '0.9' : '0.8',
    });
  }

  const body = urls
    .map((entry) => {
      const lastmodTag = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
      return `  <url><loc>${escapeXml(entry.loc)}</loc>${lastmodTag}<changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function buildRobotsTxt(baseUrl: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /api/',
    'Disallow: /search?',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');
}
