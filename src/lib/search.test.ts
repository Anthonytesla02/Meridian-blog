import test from 'node:test';
import assert from 'node:assert/strict';
import { getRelatedArticles, searchAndPaginateArticles } from './search';
import { SEED_CATALOG } from './seedData';

test('searchAndPaginateArticles ranks headline matches highest and filters by category', () => {
  const res = searchAndPaginateArticles(SEED_CATALOG.articles, { query: 'silicon' });
  assert.ok(res.total >= 1);
  assert.equal(res.items[0].slug, 'europe-sovereign-silicon-roadmap');

  const climateOnly = searchAndPaginateArticles(SEED_CATALOG.articles, {
    categorySlug: 'climate',
    pageSize: 1,
    page: 2,
  });
  assert.equal(climateOnly.total, 2);
  assert.equal(climateOnly.totalPages, 2);
  assert.equal(climateOnly.items.length, 1);
});

test('getRelatedArticles prioritizes configured internalLinks and excludes current article', () => {
  const lead = SEED_CATALOG.articles[0];
  const related = getRelatedArticles(lead, SEED_CATALOG.articles, 3);
  assert.equal(related.length, 3);
  assert.ok(!related.some((r) => r.slug === lead.slug));
  assert.equal(related[0].slug, 'thermal-storage-nordic-grids');
});
