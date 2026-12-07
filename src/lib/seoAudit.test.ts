import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_CATALOG } from './seedData';
import { runTechnicalSeoAudit } from './seoAudit';

test('runTechnicalSeoAudit passes healthy baseline checks on clean catalog', () => {
  const report = runTechnicalSeoAudit(SEED_CATALOG, 'https://meridianreview.org', '2026-12-07T12:00:00.000Z');
  assert.equal(report.criticalCount, 0);
  assert.ok(report.totalCheckedUrls >= 12);
});

test('runTechnicalSeoAudit detects missing SEO titles, descriptions, alt text, broken links, and duplicate metadata', () => {
  const brokenCatalog = {
    ...SEED_CATALOG,
    articles: [
      {
        ...SEED_CATALOG.articles[0],
        id: 'art-bad-1',
        slug: 'bad-article-one',
        seoTitle: '',
        seoDescription: '',
        featuredImageAlt: '',
        contentHtml: '<p>Read our <a href="/articles/does-not-exist-404">broken link</a> <img src="/x.jpg" /></p>',
        internalLinks: ['missing-slug-xyz'],
      },
      {
        ...SEED_CATALOG.articles[1],
        id: 'art-dup-1',
        slug: 'dup-article-one',
        seoTitle: 'Exact Same Duplicate Title For Testing',
        seoDescription: 'Exact same duplicate meta description that exceeds seventy characters so length check passes cleanly.',
      },
      {
        ...SEED_CATALOG.articles[2],
        id: 'art-dup-2',
        slug: 'dup-article-two',
        seoTitle: 'Exact Same Duplicate Title For Testing',
        seoDescription: 'Exact same duplicate meta description that exceeds seventy characters so length check passes cleanly.',
      },
    ],
  };

  const report = runTechnicalSeoAudit(brokenCatalog, 'https://meridianreview.org', '2026-12-07T12:00:00.000Z');
  const categories = new Set(report.issues.map((i) => i.category));
  assert.ok(categories.has('missing_seo_title'));
  assert.ok(categories.has('missing_meta_description'));
  assert.ok(categories.has('missing_image_alt'));
  assert.ok(categories.has('broken_link'));
  assert.ok(categories.has('duplicate_metadata'));
  assert.ok(report.criticalCount >= 4);
});

test('runTechnicalSeoAudit detects broken redirects, redirect loops, orphaned articles, and accidental global noindex', () => {
  const auditCatalog = {
    ...SEED_CATALOG,
    seoConfig: {
      ...SEED_CATALOG.seoConfig!,
      defaultRobots: 'noindex, nofollow',
    },
    redirects: [
      {
        id: 'red-loop',
        sourcePath: '/loop-me',
        targetPath: '/loop-me',
        statusCode: 301 as const,
        active: true,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 'red-404',
        sourcePath: '/old-dead-link',
        targetPath: '/articles/non-existent-destination',
        statusCode: 301 as const,
        active: true,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ],
  };

  const report = runTechnicalSeoAudit(auditCatalog, 'https://meridianreview.org', '2026-12-07T12:00:00.000Z');
  const categories = new Set(report.issues.map((i) => i.category));
  assert.ok(categories.has('broken_redirect'));
  assert.ok(categories.has('indexing_directive'));
  assert.ok(categories.has('orphaned_article'));
});
