import type { PublishingCatalog } from '../types/publishing';
import {
  buildXmlSitemap,
  isArticlePubliclyVisible,
  normalizePathname,
  resolvePageSeoMeta,
} from './seo';

export type SeoAuditCategory =
  | 'missing_seo_title'
  | 'missing_meta_description'
  | 'duplicate_metadata'
  | 'missing_canonical'
  | 'broken_link'
  | 'missing_image_alt'
  | 'orphaned_article'
  | 'indexing_directive'
  | 'missing_structured_data'
  | 'invalid_sitemap_entry'
  | 'broken_redirect';

export type SeoAuditSeverity = 'critical' | 'warning' | 'info';

export interface SeoAuditIssue {
  id: string;
  category: SeoAuditCategory;
  severity: SeoAuditSeverity;
  affectedUrl: string;
  entityType: 'article' | 'category' | 'redirect' | 'sitemap' | 'site';
  entityId?: string;
  title: string;
  detail: string;
  recommendation: string;
}

export interface SeoAuditReport {
  score: number;
  totalCheckedUrls: number;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  issues: SeoAuditIssue[];
  auditedAt: string;
}

const STATIC_PUBLIC_ROUTES = new Set([
  '/',
  '/about',
  '/contact',
  '/editorial-policy',
  '/privacy-policy',
  '/terms',
  '/search',
]);

function extractInternalLinksFromHtml(html: string): string[] {
  const links: string[] = [];
  const regex = /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html || '')) !== null) {
    const href = match[1].trim();
    if (href.startsWith('/') && !href.startsWith('//')) {
      links.push(normalizePathname(href));
    }
  }
  return links;
}

function countImagesWithoutAlt(html: string): number {
  let missing = 0;
  const imgRegex = /<img\b([^>]*)>/gi;
  let match: RegExpExecArray | null;
  while ((match = imgRegex.exec(html || '')) !== null) {
    const attrs = match[1];
    const altMatch = /\balt\s*=\s*["']([^"']*)["']/i.exec(attrs);
    if (!altMatch || !altMatch[1].trim()) {
      missing++;
    }
  }
  return missing;
}

export function runTechnicalSeoAudit(
  catalog: PublishingCatalog,
  baseUrl: string = 'https://meridianreview.org',
  nowIso: string = new Date().toISOString()
): SeoAuditReport {
  const issues: SeoAuditIssue[] = [];
  const cleanBase = baseUrl.replace(/\/+$/, '');

  const articleSlugSet = new Set(catalog.articles.map((a) => a.slug));
  const publicArticleSlugSet = new Set(
    catalog.articles.filter((a) => isArticlePubliclyVisible(a, nowIso)).map((a) => a.slug)
  );
  const categorySlugSet = new Set(catalog.categories.map((c) => c.slug));
  const authorSlugSet = new Set(catalog.authors.map((au) => au.slug));
  const activeRedirectMap = new Map<string, string>();
  for (const r of catalog.redirects) {
    if (r.active) {
      activeRedirectMap.set(normalizePathname(r.sourcePath), r.targetPath);
    }
  }

  const isKnownInternalPath = (rawPath: string): boolean => {
    const p = normalizePathname(rawPath);
    if (STATIC_PUBLIC_ROUTES.has(p)) return true;
    if (activeRedirectMap.has(p)) return true;
    if (p.startsWith('/articles/')) {
      return articleSlugSet.has(p.replace('/articles/', ''));
    }
    if (p.startsWith('/category/')) {
      return categorySlugSet.has(p.replace('/category/', ''));
    }
    if (p.startsWith('/author/')) {
      return authorSlugSet.has(p.replace('/author/', ''));
    }
    return false;
  };

  // Track inbound internal links to detect orphaned published articles
  const inboundCount = new Map<string, number>();
  for (const a of catalog.articles) {
    inboundCount.set(a.slug, 0);
  }

  // Track duplicate SEO titles & meta descriptions
  const titleMap = new Map<string, Array<{ url: string; id: string }>>();
  const descMap = new Map<string, Array<{ url: string; id: string }>>();
  const canonicalMap = new Map<string, Array<{ url: string; id: string }>>();

  // 1. Audit Articles
  for (const art of catalog.articles) {
    const artPath = `/articles/${art.slug}`;
    const isPublic = isArticlePubliclyVisible(art, nowIso);

    // Missing or weak SEO Title
    const seoTitle = (art.seoTitle || '').trim();
    if (!seoTitle) {
      issues.push({
        id: `title-missing-${art.id}`,
        category: 'missing_seo_title',
        severity: 'critical',
        affectedUrl: artPath,
        entityType: 'article',
        entityId: art.id,
        title: `Missing SEO title on "${art.title}"`,
        detail: 'No explicit SEO title is defined for this article.',
        recommendation: 'Provide a unique 45-60 character SEO title summarizing the core subject and search intent.',
      });
    } else if (seoTitle.length < 20 || seoTitle.length > 65) {
      issues.push({
        id: `title-length-${art.id}`,
        category: 'missing_seo_title',
        severity: 'warning',
        affectedUrl: artPath,
        entityType: 'article',
        entityId: art.id,
        title: `Suboptimal SEO title length (${seoTitle.length} chars) on "${art.title}"`,
        detail: `Current SEO title "${seoTitle}" is outside the recommended 20-65 character window.`,
        recommendation: 'Tighten or expand the SEO title to 45-60 characters so it displays cleanly in SERPs without truncation.',
      });
    }

    // Missing or weak Meta Description
    const seoDesc = (art.seoDescription || '').trim();
    if (!seoDesc) {
      issues.push({
        id: `desc-missing-${art.id}`,
        category: 'missing_meta_description',
        severity: 'critical',
        affectedUrl: artPath,
        entityType: 'article',
        entityId: art.id,
        title: `Missing meta description on "${art.title}"`,
        detail: 'Search snippets will fall back to arbitrary body excerpts without a dedicated meta description.',
        recommendation: 'Write an accurate 120-160 character meta description summarizing the reporting.',
      });
    } else if (seoDesc.length < 70 || seoDesc.length > 165) {
      issues.push({
        id: `desc-length-${art.id}`,
        category: 'missing_meta_description',
        severity: 'warning',
        affectedUrl: artPath,
        entityType: 'article',
        entityId: art.id,
        title: `Suboptimal meta description (${seoDesc.length} chars) on "${art.title}"`,
        detail: `Current description is ${seoDesc.length} characters (target 70-165 chars).`,
        recommendation: 'Adjust meta description length to 120-160 characters for optimal search snippet presentation.',
      });
    }

    // Duplicate metadata tracking (among non-noindex articles)
    if (!art.noIndex) {
      if (seoTitle) {
        const key = seoTitle.toLowerCase();
        titleMap.set(key, [...(titleMap.get(key) || []), { url: artPath, id: art.id }]);
      }
      if (seoDesc) {
        const key = seoDesc.toLowerCase();
        descMap.set(key, [...(descMap.get(key) || []), { url: artPath, id: art.id }]);
      }
    }

    // Canonical URL checks
    if (art.canonicalUrl && art.canonicalUrl.trim()) {
      const c = art.canonicalUrl.trim();
      if (!c.startsWith('https://') && !c.startsWith('http://')) {
        issues.push({
          id: `canonical-invalid-${art.id}`,
          category: 'missing_canonical',
          severity: 'critical',
          affectedUrl: artPath,
          entityType: 'article',
          entityId: art.id,
          title: `Malformed custom canonical URL on "${art.title}"`,
          detail: `Canonical URL "${c}" must be an absolute https:// URL.`,
          recommendation: 'Clear the override to use the automatic canonical URL or enter a valid https:// URL.',
        });
      } else {
        canonicalMap.set(c, [...(canonicalMap.get(c) || []), { url: artPath, id: art.id }]);
      }
    } else if (isPublic) {
      const resolved = resolvePageSeoMeta(artPath, catalog, cleanBase);
      if (!resolved.meta.canonicalUrl) {
        issues.push({
          id: `canonical-missing-${art.id}`,
          category: 'missing_canonical',
          severity: 'critical',
          affectedUrl: artPath,
          entityType: 'article',
          entityId: art.id,
          title: `Missing resolved canonical URL on "${art.title}"`,
          detail: 'SSR metadata resolution failed to emit a canonical URL.',
          recommendation: 'Ensure the article has a valid slug and status.',
        });
      }
    }

    // Image alt text audit
    if (!art.featuredImageAlt || art.featuredImageAlt.trim().length < 3) {
      issues.push({
        id: `alt-missing-${art.id}`,
        category: 'missing_image_alt',
        severity: 'critical',
        affectedUrl: artPath,
        entityType: 'article',
        entityId: art.id,
        title: `Missing featured image alt text on "${art.title}"`,
        detail: 'Featured images require descriptive alt text for screen readers and Google Image Search.',
        recommendation: 'Add a concise, factual description of the visual subject in the Featured Image Alt field.',
      });
    }
    const inlineMissingAlt = countImagesWithoutAlt(art.contentHtml);
    if (inlineMissingAlt > 0) {
      issues.push({
        id: `inline-alt-${art.id}`,
        category: 'missing_image_alt',
        severity: 'warning',
        affectedUrl: artPath,
        entityType: 'article',
        entityId: art.id,
        title: `${inlineMissingAlt} inline image(s) missing alt attribute in "${art.title}"`,
        detail: 'Inline <img> elements inside article body lack non-empty alt attributes.',
        recommendation: 'Edit the article body HTML to include descriptive alt="..." attributes on every inline image.',
      });
    }

    // Broken internal link audit & inbound graph calculation
    const htmlLinks = extractInternalLinksFromHtml(art.contentHtml);
    for (const targetPath of htmlLinks) {
      if (!isKnownInternalPath(targetPath)) {
        issues.push({
          id: `broken-html-link-${art.id}-${targetPath}`,
          category: 'broken_link',
          severity: 'critical',
          affectedUrl: artPath,
          entityType: 'article',
          entityId: art.id,
          title: `Broken internal link "${targetPath}" inside "${art.title}"`,
          detail: `Body anchor points to "${targetPath}", which does not match any live page, article, category, author, or active redirect.`,
          recommendation: `Update the hyperlink in "${art.title}" or add a 301 redirect from "${targetPath}".`,
        });
      } else if (targetPath.startsWith('/articles/')) {
        const targetSlug = targetPath.replace('/articles/', '');
        if (targetSlug !== art.slug) {
          inboundCount.set(targetSlug, (inboundCount.get(targetSlug) || 0) + 1);
        }
      }
    }

    for (const linkedSlug of art.internalLinks || []) {
      if (!articleSlugSet.has(linkedSlug)) {
        issues.push({
          id: `broken-related-slug-${art.id}-${linkedSlug}`,
          category: 'broken_link',
          severity: 'warning',
          affectedUrl: artPath,
          entityType: 'article',
          entityId: art.id,
          title: `Broken related-article slug "${linkedSlug}" on "${art.title}"`,
          detail: `Related internal link references unknown article slug "${linkedSlug}".`,
          recommendation: 'Remove the stale slug from Related Internal Links or publish the referenced article.',
        });
      } else if (linkedSlug !== art.slug) {
        inboundCount.set(linkedSlug, (inboundCount.get(linkedSlug) || 0) + 1);
      }
    }

    // Indexing directives & structured data checks on public articles
    if (isPublic) {
      if (art.noIndex && art.featured) {
        issues.push({
          id: `noindex-featured-${art.id}`,
          category: 'indexing_directive',
          severity: 'critical',
          affectedUrl: artPath,
          entityType: 'article',
          entityId: art.id,
          title: `Featured article "${art.title}" is set to noindex`,
          detail: 'Featured front-page reporting is blocked from Google Search and excluded from sitemap.xml.',
          recommendation: 'Uncheck "Exclude from search indexing (noindex)" unless this piece must stay hidden.',
        });
      } else if (art.noIndex) {
        issues.push({
          id: `noindex-public-${art.id}`,
          category: 'indexing_directive',
          severity: 'info',
          affectedUrl: artPath,
          entityType: 'article',
          entityId: art.id,
          title: `Published article "${art.title}" has noindex enabled`,
          detail: 'This live article currently outputs <meta name="robots" content="noindex, nofollow">.',
          recommendation: 'Verify that excluding this public article from search engines is intentional.',
        });
      }

      const resolved = resolvePageSeoMeta(artPath, catalog, cleanBase);
      const hasNewsArticle = resolved.meta.jsonLd.some((s) => s['@type'] === 'NewsArticle');
      const hasBreadcrumb = resolved.meta.jsonLd.some((s) => s['@type'] === 'BreadcrumbList');
      if (!hasNewsArticle || !hasBreadcrumb || !art.featuredImageUrl || !art.authorName) {
        issues.push({
          id: `schema-incomplete-${art.id}`,
          category: 'missing_structured_data',
          severity: 'critical',
          affectedUrl: artPath,
          entityType: 'article',
          entityId: art.id,
          title: `Incomplete JSON-LD structured data on "${art.title}"`,
          detail: 'NewsArticle rich result schema requires featured image, author attribution, and valid BreadcrumbList.',
          recommendation: 'Verify featured image URL and author assignment are populated.',
        });
      }
    }

    // Category reference integrity
    if (!categorySlugSet.has(art.categorySlug)) {
      issues.push({
        id: `orphan-cat-${art.id}`,
        category: 'orphaned_article',
        severity: 'warning',
        affectedUrl: artPath,
        entityType: 'article',
        entityId: art.id,
        title: `Article "${art.title}" references missing category "${art.categorySlug}"`,
        detail: 'Category page crawlers cannot discover this article via section archives.',
        recommendation: 'Assign this article to an existing active category.',
      });
    }
  }

  // 2. Orphaned published articles (0 inbound internal links from other articles)
  for (const art of catalog.articles) {
    if (isArticlePubliclyVisible(art, nowIso) && (inboundCount.get(art.slug) || 0) === 0) {
      issues.push({
        id: `orphan-links-${art.id}`,
        category: 'orphaned_article',
        severity: 'warning',
        affectedUrl: `/articles/${art.slug}`,
        entityType: 'article',
        entityId: art.id,
        title: `Orphaned article "${art.title}" has 0 inbound internal links`,
        detail: 'No other article currently links to this piece via body HTML or Related Internal Links.',
        recommendation: 'Add a contextual link or Related Internal Link from a related dispatch to strengthen crawl equity.',
      });
    }
  }

  // 3. Category SEO Checks
  for (const cat of catalog.categories) {
    const catPath = `/category/${cat.slug}`;
    if (!cat.seoTitle || cat.seoTitle.trim().length < 5) {
      issues.push({
        id: `cat-title-${cat.id}`,
        category: 'missing_seo_title',
        severity: 'warning',
        affectedUrl: catPath,
        entityType: 'category',
        entityId: cat.id,
        title: `Missing category SEO title on "${cat.name}"`,
        detail: 'Category landing pages benefit from descriptive titles targeting topical search intent.',
        recommendation: 'Set a clear SEO title under Categories in the Admin Studio.',
      });
    }
    if (!cat.seoDescription || cat.seoDescription.trim().length < 30) {
      issues.push({
        id: `cat-desc-${cat.id}`,
        category: 'missing_meta_description',
        severity: 'warning',
        affectedUrl: catPath,
        entityType: 'category',
        entityId: cat.id,
        title: `Short or missing category meta description on "${cat.name}"`,
        detail: 'Category descriptions under 30 characters provide weak SERP context.',
        recommendation: 'Expand the category SEO description to 100-155 characters.',
      });
    }
  }

  // 4. Duplicate SEO Title / Description / Canonical checks
  for (const [dupTitle, entries] of titleMap.entries()) {
    if (entries.length > 1) {
      issues.push({
        id: `dup-title-${entries.map((e) => e.id).join('-')}`,
        category: 'duplicate_metadata',
        severity: 'critical',
        affectedUrl: entries.map((e) => e.url).join(', '),
        entityType: 'article',
        entityId: entries[0].id,
        title: `Duplicate SEO title detected across ${entries.length} articles`,
        detail: `Shared title "${dupTitle}" appears on: ${entries.map((e) => e.url).join(', ')}.`,
        recommendation: 'Give each article a distinct SEO title to prevent keyword cannibalization.',
      });
    }
  }
  for (const [dupDesc, entries] of descMap.entries()) {
    if (entries.length > 1) {
      issues.push({
        id: `dup-desc-${entries.map((e) => e.id).join('-')}`,
        category: 'duplicate_metadata',
        severity: 'warning',
        affectedUrl: entries.map((e) => e.url).join(', '),
        entityType: 'article',
        entityId: entries[0].id,
        title: `Duplicate meta description detected across ${entries.length} articles`,
        detail: `Multiple URLs share the same meta description (${dupDesc.slice(0, 60)}...).`,
        recommendation: 'Differentiate the meta description for each URL to reflect its unique angle.',
      });
    }
  }
  for (const [canon, entries] of canonicalMap.entries()) {
    if (entries.length > 1) {
      issues.push({
        id: `dup-canon-${entries.map((e) => e.id).join('-')}`,
        category: 'missing_canonical',
        severity: 'warning',
        affectedUrl: entries.map((e) => e.url).join(', '),
        entityType: 'article',
        entityId: entries[0].id,
        title: `Multiple articles share canonical override "${canon}"`,
        detail: `Pages ${entries.map((e) => e.url).join(', ')} all point to the same canonical target.`,
        recommendation: 'Ensure each standalone article uses its own self-referencing canonical URL unless intentionally consolidating duplicates.',
      });
    }
  }

  // 5. Redirect Health Checks (self-loops, chains, broken internal targets)
  for (const red of catalog.redirects) {
    if (!red.active) continue;
    const src = normalizePathname(red.sourcePath);
    const tgtRaw = red.targetPath.trim();
    const tgt = tgtRaw.startsWith('http') ? tgtRaw : normalizePathname(tgtRaw);

    if (!tgtRaw.startsWith('http') && src === tgt) {
      issues.push({
        id: `redirect-self-${red.id}`,
        category: 'broken_redirect',
        severity: 'critical',
        affectedUrl: src,
        entityType: 'redirect',
        entityId: red.id,
        title: `Self-redirect loop on "${src}"`,
        detail: `Redirect rule "${src} -> ${tgt}" points to itself, causing infinite redirects.`,
        recommendation: 'Update the target path to the final canonical destination or disable the rule.',
      });
    } else if (!tgtRaw.startsWith('http') && activeRedirectMap.has(tgt)) {
      issues.push({
        id: `redirect-chain-${red.id}`,
        category: 'broken_redirect',
        severity: 'warning',
        affectedUrl: src,
        entityType: 'redirect',
        entityId: red.id,
        title: `Redirect chain detected: "${src}" -> "${tgt}"`,
        detail: `Target "${tgt}" is itself another active redirect rule.`,
        recommendation: 'Point the source path directly to the final destination URL to eliminate redirect hops.',
      });
    } else if (!tgtRaw.startsWith('http') && !isKnownInternalPath(tgt)) {
      issues.push({
        id: `redirect-404-${red.id}`,
        category: 'broken_redirect',
        severity: 'critical',
        affectedUrl: src,
        entityType: 'redirect',
        entityId: red.id,
        title: `Broken redirect target "${tgt}" on "${src}"`,
        detail: `Active ${red.statusCode} redirect resolves to a non-existent internal route (404).`,
        recommendation: 'Update targetPath to a valid live article, category, or page.',
      });
    }
  }

  // 6. Indexing Directives Check on Global Config & /admin
  const adminMeta = resolvePageSeoMeta('/admin', catalog, cleanBase);
  if (!adminMeta.meta.robots.includes('noindex')) {
    issues.push({
      id: 'admin-index-leak',
      category: 'indexing_directive',
      severity: 'critical',
      affectedUrl: '/admin',
      entityType: 'site',
      title: 'Admin dashboard missing noindex directive',
      detail: 'Private admin workspace must always carry noindex, nofollow.',
      recommendation: 'Restore noindex, nofollow on /admin metadata and X-Robots-Tag headers.',
    });
  }
  if (catalog.seoConfig?.defaultRobots?.toLowerCase().includes('noindex')) {
    issues.push({
      id: 'global-default-noindex',
      category: 'indexing_directive',
      severity: 'critical',
      affectedUrl: '/',
      entityType: 'site',
      title: 'Global SEO configuration contains accidental noindex',
      detail: `seoConfig.defaultRobots is set to "${catalog.seoConfig.defaultRobots}", de-indexing public pages.`,
      recommendation: 'Change Default Robots Directive in Site & SEO Settings back to "index, follow, max-image-preview:large".',
    });
  }

  // 7. Sitemap Integrity Verification
  const xml = buildXmlSitemap(
    catalog.articles,
    catalog.categories,
    catalog.authors,
    cleanBase,
    nowIso,
    catalog.seoConfig?.sitemapChangeFreq || 'weekly'
  );
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const seenLocs = new Set<string>();
  for (const loc of locs) {
    if (seenLocs.has(loc)) {
      issues.push({
        id: `sitemap-dup-${loc}`,
        category: 'invalid_sitemap_entry',
        severity: 'critical',
        affectedUrl: loc,
        entityType: 'sitemap',
        title: `Duplicate URL in sitemap.xml: ${loc}`,
        detail: 'Duplicate <loc> entries waste crawl budget and indicate colliding slugs.',
        recommendation: 'Ensure every article, category, and author uses a unique slug.',
      });
    }
    seenLocs.add(loc);

    if (!loc.startsWith('http://') && !loc.startsWith('https://')) {
      issues.push({
        id: `sitemap-rel-${loc}`,
        category: 'invalid_sitemap_entry',
        severity: 'critical',
        affectedUrl: loc,
        entityType: 'sitemap',
        title: `Non-absolute URL in sitemap.xml: ${loc}`,
        detail: 'XML Sitemap specification requires fully qualified URLs.',
        recommendation: 'Check Publisher Base URL and article canonical URL overrides.',
      });
    }
  }
  // Ensure every indexable public article appears in sitemap
  for (const slug of publicArticleSlugSet) {
    const art = catalog.articles.find((a) => a.slug === slug);
    if (art && !art.noIndex) {
      const expected =
        art.canonicalUrl && art.canonicalUrl.startsWith('http')
          ? art.canonicalUrl
          : `${cleanBase}/articles/${art.slug}`;
      if (!seenLocs.has(expected)) {
        issues.push({
          id: `sitemap-missing-${art.id}`,
          category: 'invalid_sitemap_entry',
          severity: 'critical',
          affectedUrl: `/articles/${art.slug}`,
          entityType: 'sitemap',
          title: `Indexable article "${art.title}" missing from sitemap.xml`,
          detail: 'Published article was not emitted into the XML sitemap.',
          recommendation: 'Verify article status, slug, and canonical URL configuration.',
        });
      }
    }
  }

  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;
  const penalty = criticalCount * 12 + warningCount * 4 + infoCount * 1;
  const score = Math.max(0, Math.min(100, 100 - penalty));

  return {
    score,
    totalCheckedUrls: locs.length + catalog.redirects.length,
    criticalCount,
    warningCount,
    infoCount,
    issues,
    auditedAt: nowIso,
  };
}
