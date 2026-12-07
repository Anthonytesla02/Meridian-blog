import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRobotsTxt,
  buildSlug,
  buildXmlSitemap,
  calculateReadingTime,
  isArticlePubliclyVisible,
  matchRedirect,
  renderHeadTagsHtml,
  resolvePageSeoMeta,
} from './seo';
import { sanitizeEditorialHtml } from './sanitize';
import { SEED_CATALOG } from './seedData';

test('buildSlug generates clean URL-safe slugs', () => {
  assert.equal(buildSlug('Inside Europe’s Quiet Bet on Silicon!'), 'inside-europe-s-quiet-bet-on-silicon');
  assert.equal(buildSlug('  --Grid & Storage 2026-- '), 'grid-storage-2026');
});

test('calculateReadingTime returns at least 1 minute and scales with word count', () => {
  assert.equal(calculateReadingTime('<p>Short note</p>'), 1);
  const longBody = `<p>${Array(660).fill('word').join(' ')}</p>`;
  assert.equal(calculateReadingTime(longBody), 3);
});

test('sanitizeEditorialHtml strips scripts, event handlers, and javascript URLs', () => {
  const dirty =
    '<p onclick="alert(1)">Hello <a href="javascript:alert(2)">bad</a> <a href="/articles/good">ok</a></p><script>evil()</script><iframe src="https://x.com"></iframe>';
  const clean = sanitizeEditorialHtml(dirty);
  assert.ok(!clean.includes('<script'));
  assert.ok(!clean.includes('<iframe'));
  assert.ok(!clean.includes('onclick'));
  assert.ok(!clean.includes('javascript:'));
  assert.ok(clean.includes('<a href="/articles/good">ok</a>'));
});

test('resolvePageSeoMeta returns 200 for articles with Article + BreadcrumbList JSON-LD and 404 for unknown routes', () => {
  const artRes = resolvePageSeoMeta(
    '/articles/europe-sovereign-silicon-roadmap',
    SEED_CATALOG,
    'https://meridianreview.org'
  );
  assert.equal(artRes.statusCode, 200);
  assert.equal(artRes.meta.ogType, 'article');
  assert.equal(artRes.meta.robots, 'index, follow, max-image-preview:large');
  assert.equal(artRes.meta.jsonLd.length, 2);

  const headHtml = renderHeadTagsHtml(artRes.meta);
  assert.ok(headHtml.includes('rel="canonical" href="https://meridianreview.org/articles/europe-sovereign-silicon-roadmap"'));
  assert.ok(headHtml.includes('"@type":"NewsArticle"'));
  assert.ok(headHtml.includes('"@type":"BreadcrumbList"'));

  const missingRes = resolvePageSeoMeta('/does-not-exist', SEED_CATALOG, 'https://meridianreview.org');
  assert.equal(missingRes.statusCode, 404);
  assert.ok(missingRes.meta.robots.includes('noindex'));
});

test('admin route enforces noindex, nofollow directive', () => {
  const adminRes = resolvePageSeoMeta('/admin', SEED_CATALOG, 'https://meridianreview.org');
  assert.equal(adminRes.statusCode, 200);
  assert.ok(adminRes.meta.robots.includes('noindex, nofollow'));
});

test('buildXmlSitemap excludes draft, future scheduled, and noIndex articles', () => {
  const now = '2026-12-07T12:00:00.000Z';
  const articles = [
    ...SEED_CATALOG.articles,
    {
      ...SEED_CATALOG.articles[0],
      id: 'draft-1',
      slug: 'hidden-draft-post',
      status: 'draft' as const,
    },
    {
      ...SEED_CATALOG.articles[0],
      id: 'future-1',
      slug: 'future-scheduled-post',
      status: 'scheduled' as const,
      scheduledFor: '2026-12-20T12:00:00.000Z',
    },
    {
      ...SEED_CATALOG.articles[0],
      id: 'noindex-1',
      slug: 'private-noindex-post',
      status: 'published' as const,
      noIndex: true,
    },
  ];
  const xml = buildXmlSitemap(articles, SEED_CATALOG.categories, SEED_CATALOG.authors, 'https://meridianreview.org', now);
  assert.ok(xml.includes('https://meridianreview.org/articles/europe-sovereign-silicon-roadmap'));
  assert.ok(!xml.includes('hidden-draft-post'));
  assert.ok(!xml.includes('future-scheduled-post'));
  assert.ok(!xml.includes('private-noindex-post'));
});

test('isArticlePubliclyVisible activates scheduled articles once scheduledFor has passed', () => {
  const scheduledArticle = {
    ...SEED_CATALOG.articles[0],
    status: 'scheduled' as const,
    scheduledFor: '2026-12-07T09:00:00.000Z',
  };
  assert.equal(isArticlePubliclyVisible(scheduledArticle, '2026-12-07T08:00:00.000Z'), false);
  assert.equal(isArticlePubliclyVisible(scheduledArticle, '2026-12-07T10:00:00.000Z'), true);
});

test('buildRobotsTxt blocks /admin and declares sitemap', () => {
  const robots = buildRobotsTxt('https://meridianreview.org');
  assert.ok(robots.includes('Disallow: /admin'));
  assert.ok(robots.includes('Sitemap: https://meridianreview.org/sitemap.xml'));
});

test('matchRedirect resolves active 301 rules cleanly', () => {
  const hit = matchRedirect('/tech/', SEED_CATALOG.redirects);
  assert.ok(hit);
  assert.equal(hit.targetPath, '/category/technology');
  assert.equal(hit.statusCode, 301);
});

test('renderHeadTagsHtml emits google-site-verification meta when configured on siteSettings', () => {
  const customCatalog = {
    ...SEED_CATALOG,
    siteSettings: {
      ...SEED_CATALOG.siteSettings!,
      gscVerificationToken: 'verify-token-abc123',
    },
  };
  const { meta } = resolvePageSeoMeta('/', customCatalog, 'https://meridianreview.org');
  const html = renderHeadTagsHtml(meta);
  assert.ok(html.includes('<meta name="google-site-verification" content="verify-token-abc123" />'));
});
