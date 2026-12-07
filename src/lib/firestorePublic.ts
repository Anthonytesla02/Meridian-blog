import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { SEED_CATALOG } from './seedData';
import type { Article, Author, Category, PublishingCatalog, RedirectRule, Tag } from '../types/publishing';

function toIsoString(val: unknown, fallback: string = new Date().toISOString()): string {
  if (!val) return fallback;
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    const secs = Number((val as { seconds: number }).seconds);
    return new Date(secs * 1000).toISOString();
  }
  return fallback;
}

export async function fetchPublicCatalog(): Promise<PublishingCatalog> {
  try {
    const [articlesSnap, categoriesSnap, tagsSnap, authorsSnap, redirectsSnap] = await Promise.all([
      getDocs(query(collection(db, 'articles'), where('status', '==', 'published'), limit(100))),
      getDocs(query(collection(db, 'categories'), limit(50))),
      getDocs(query(collection(db, 'tags'), limit(100))),
      getDocs(query(collection(db, 'authors'), limit(50))),
      getDocs(query(collection(db, 'redirects'), where('active', '==', true), limit(100))),
    ]);

    const articles: Article[] = articlesSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        slug: String(data.slug || d.id),
        excerpt: String(data.excerpt || ''),
        contentHtml: String(data.contentHtml || ''),
        status: (data.status as Article['status']) || 'published',
        featured: Boolean(data.featured),
        categorySlug: String(data.categorySlug || 'technology'),
        categoryName: String(data.categoryName || 'Technology'),
        tagSlugs: Array.isArray(data.tagSlugs) ? data.tagSlugs.map(String) : [],
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || ''),
        authorSlug: String(data.authorSlug || ''),
        featuredImageUrl: String(data.featuredImageUrl || ''),
        featuredImageWebpUrl: data.featuredImageWebpUrl ? String(data.featuredImageWebpUrl) : undefined,
        featuredImageAvifUrl: data.featuredImageAvifUrl ? String(data.featuredImageAvifUrl) : undefined,
        featuredImageAlt: String(data.featuredImageAlt || data.title || ''),
        featuredImageCaption: data.featuredImageCaption ? String(data.featuredImageCaption) : undefined,
        seoTitle: String(data.seoTitle || data.title || ''),
        seoDescription: String(data.seoDescription || data.excerpt || ''),
        canonicalUrl: data.canonicalUrl ? String(data.canonicalUrl) : undefined,
        noIndex: Boolean(data.noIndex),
        internalLinks: Array.isArray(data.internalLinks) ? data.internalLinks.map(String) : [],
        readingTimeMinutes: Number(data.readingTimeMinutes || 4),
        publishedAt: data.publishedAt ? String(data.publishedAt) : undefined,
        scheduledFor: data.scheduledFor ? String(data.scheduledFor) : undefined,
        createdByUid: String(data.createdByUid || ''),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });

    const categories: Category[] = categoriesSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          slug: String(data.slug || d.id),
          description: String(data.description || ''),
          seoTitle: String(data.seoTitle || data.name || ''),
          seoDescription: String(data.seoDescription || data.description || ''),
          sortOrder: Number(data.sortOrder ?? 10),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const tags: Tag[] = tagsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        slug: String(data.slug || d.id),
        description: data.description ? String(data.description) : undefined,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });

    const authors: Author[] = authorsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        slug: String(data.slug || d.id),
        role: String(data.role || ''),
        bio: String(data.bio || ''),
        avatarUrl: String(data.avatarUrl || ''),
        avatarAlt: String(data.avatarAlt || data.name || ''),
        expertise: data.expertise ? String(data.expertise) : undefined,
        socialX: data.socialX ? String(data.socialX) : undefined,
        socialLinkedin: data.socialLinkedin ? String(data.socialLinkedin) : undefined,
        websiteUrl: data.websiteUrl ? String(data.websiteUrl) : undefined,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });

    const redirects: RedirectRule[] = redirectsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        sourcePath: String(data.sourcePath || ''),
        targetPath: String(data.targetPath || ''),
        statusCode: data.statusCode === 302 ? 302 : 301,
        active: Boolean(data.active),
        notes: data.notes ? String(data.notes) : undefined,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });

    return {
      articles: articles.length > 0 ? articles : SEED_CATALOG.articles,
      categories: categories.length > 0 ? categories : SEED_CATALOG.categories,
      tags: tags.length > 0 ? tags : SEED_CATALOG.tags,
      authors: authors.length > 0 ? authors : SEED_CATALOG.authors,
      redirects: redirects.length > 0 ? redirects : SEED_CATALOG.redirects,
    };
  } catch (error) {
    console.warn('Falling back to initial editorial catalog:', error instanceof Error ? error.message : error);
    return SEED_CATALOG;
  }
}

export async function submitNewsletterSubscription(email: string, sourcePage: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  const safeId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await setDoc(doc(db, 'newsletter_subscribers', safeId), {
      email: cleanEmail.slice(0, 160),
      sourcePage: (sourcePage || '/').slice(0, 160),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `newsletter_subscribers/${safeId}`);
  }
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  topic: string;
  message: string;
}): Promise<void> {
  const name = payload.name.trim();
  const email = payload.email.trim().toLowerCase();
  const topic = payload.topic.trim();
  const message = payload.message.trim();

  if (name.length < 2) throw new Error('Please enter your name (at least 2 characters).');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address.');
  if (topic.length < 2) throw new Error('Please select or enter a topic.');
  if (message.length < 10) throw new Error('Please enter a message of at least 10 characters.');

  const safeId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await setDoc(doc(db, 'contact_messages', safeId), {
      name: name.slice(0, 100),
      email: email.slice(0, 160),
      topic: topic.slice(0, 80),
      message: message.slice(0, 2000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contact_messages/${safeId}`);
  }
}
