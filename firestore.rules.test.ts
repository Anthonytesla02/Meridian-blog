import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

test('firestore.rules includes default-deny global safety net', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules declares match blocks for every collection in firebase-blueprint.json', () => {
  const expectedCollections = [
    'match /articles/{articleId}',
    'match /revisions/{revisionId}',
    'match /categories/{categoryId}',
    'match /tags/{tagId}',
    'match /authors/{authorId}',
    'match /redirects/{redirectId}',
    'match /media/{mediaId}',
    'match /newsletter_subscribers/{subscriberId}',
    'match /contact_messages/{messageId}',
    'match /admins/{uid}',
    'match /site_settings/{docId}',
    'match /seo_config/{docId}',
  ];
  for (const block of expectedCollections) {
    assert.ok(rulesContent.includes(block), `Missing rule block: ${block}`);
  }
  assert.equal(Object.keys(blueprint.firestore).length, 12);
});

test('firestore.rules enforces email_verified == true and PII isolation', () => {
  assert.ok(rulesContent.includes('request.auth.token.email_verified == true'));
  assert.match(rulesContent, /match \/newsletter_subscribers\/\{subscriberId\}[\s\S]*allow get, list: if isAdmin\(\);/);
  assert.match(rulesContent, /match \/contact_messages\/\{messageId\}[\s\S]*allow get, list: if isAdmin\(\);/);
});

test('firestore.rules prevents public draft enumeration and enforces safe URLs and analytics ID regexes', () => {
  assert.match(rulesContent, /allow list: if resource\.data\.status == 'published' \|\| isAdmin\(\);/);
  assert.ok(rulesContent.includes('function isSafeUrl(u)'));
  assert.ok(rulesContent.includes('exists(/databases/$(database)/documents/articles/$(articleId))'));
  assert.ok(rulesContent.includes('^G-[A-Z0-9]+$'));
  assert.ok(rulesContent.includes('^GTM-[A-Z0-9]+$'));
});
