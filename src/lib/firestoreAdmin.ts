import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, getClientAuth, handleFirestoreError, OperationType } from './firebase';
import { sanitizeEditorialHtml } from './sanitize';
import { buildSlug, calculateReadingTime } from './seo';
import { SEED_CATALOG, SEED_SEO_CONFIG, SEED_SITE_SETTINGS } from './seedData';
import type {
  Article,
  ArticleRevision,
  Author,
  Category,
  ContactMessage,
  MediaAsset,
  NewsletterSubscriber,
  RedirectRule,
  SeoConfig,
  SiteSettings,
  Tag,
} from '../types/publishing';

function toIso(val: unknown, fallback: string = new Date().toISOString()): string {
  if (!val) return fallback;
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return new Date(Number((val as { seconds: number }).seconds) * 1000).toISOString();
  }
  return fallback;
}

function makeDocId(prefix: string, slugOrHint?: string): string {
  const clean = (slugOrHint || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean ? `${prefix}-${clean}`.slice(0, 120) : `${prefix}-${Date.now()}`;
}

export async function invalidateServerCache(): Promise<void> {
  try {
    const token = await getClientAuth().currentUser?.getIdToken();
    if (!token) return;
    await fetch('/api/cache/invalidate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Cache expires automatically on TTL if network call fails
  }
}

export async function checkIsVerifiedAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === 'marywayo70@gmail.com') return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function syncAdminProfile(user: User): Promise<void> {
  if (!user.emailVerified || !user.email) return;
  const adminRef = doc(db, 'admins', user.uid);
  try {
    const snap = await getDoc(adminRef);
    if (!snap.exists() && user.email === 'marywayo70@gmail.com') {
      await setDoc(adminRef, {
        email: user.email.slice(0, 160),
        displayName: (user.displayName || 'Managing Editor').slice(0, 100),
        role: 'admin',
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${user.uid}`);
  }
}

export async function listAllAdminArticles(): Promise<Article[]> {
  try {
    const snap = await getDocs(query(collection(db, 'articles'), orderBy('updatedAt', 'desc'), limit(100)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        slug: String(data.slug || d.id),
        excerpt: String(data.excerpt || ''),
        contentHtml: String(data.contentHtml || ''),
        status: (data.status as Article['status']) || 'draft',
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
        featuredImageAlt: String(data.featuredImageAlt || ''),
        featuredImageCaption: data.featuredImageCaption ? String(data.featuredImageCaption) : undefined,
        seoTitle: String(data.seoTitle || ''),
        seoDescription: String(data.seoDescription || ''),
        canonicalUrl: data.canonicalUrl ? String(data.canonicalUrl) : undefined,
        noIndex: Boolean(data.noIndex),
        internalLinks: Array.isArray(data.internalLinks) ? data.internalLinks.map(String) : [],
        readingTimeMinutes: Number(data.readingTimeMinutes || 4),
        publishedAt: data.publishedAt ? String(data.publishedAt) : undefined,
        scheduledFor: data.scheduledFor ? String(data.scheduledFor) : undefined,
        createdByUid: String(data.createdByUid || ''),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'articles');
  }
}

export async function saveAdminArticle(
  input: Omit<Article, 'id' | 'createdAt' | 'updatedAt' | 'createdByUid' | 'readingTimeMinutes'> & { id?: string },
  user: User,
  changeSummary: string
): Promise<string> {
  const slug = buildSlug(input.slug || input.title);
  const articleId = input.id || makeDocId('art', slug);
  const sanitizedHtml = sanitizeEditorialHtml(input.contentHtml);
  const readingTimeMinutes = calculateReadingTime(sanitizedHtml);

  const payload: Record<string, unknown> = {
    title: input.title.trim().slice(0, 180),
    slug,
    excerpt: input.excerpt.trim().slice(0, 400),
    contentHtml: sanitizedHtml.slice(0, 120000),
    status: input.status,
    featured: Boolean(input.featured),
    categorySlug: buildSlug(input.categorySlug),
    categoryName: input.categoryName.trim().slice(0, 80),
    tagSlugs: input.tagSlugs.slice(0, 10).map((t) => buildSlug(t)).filter(Boolean),
    authorId: input.authorId,
    authorName: input.authorName.trim().slice(0, 100),
    authorSlug: buildSlug(input.authorSlug),
    featuredImageUrl: (input.featuredImageUrl || '').trim().slice(0, 1000),
    featuredImageAlt: (input.featuredImageAlt || input.title).trim().slice(0, 220),
    seoTitle: (input.seoTitle || input.title).trim().slice(0, 120),
    seoDescription: (input.seoDescription || input.excerpt).trim().slice(0, 260),
    noIndex: Boolean(input.noIndex),
    internalLinks: input.internalLinks.slice(0, 20).map((l) => l.trim()).filter(Boolean),
    readingTimeMinutes,
    updatedAt: serverTimestamp(),
  };

  if (input.featuredImageWebpUrl) payload.featuredImageWebpUrl = input.featuredImageWebpUrl.slice(0, 1000);
  if (input.featuredImageAvifUrl) payload.featuredImageAvifUrl = input.featuredImageAvifUrl.slice(0, 1000);
  if (input.featuredImageCaption) payload.featuredImageCaption = input.featuredImageCaption.slice(0, 300);
  if (input.canonicalUrl) payload.canonicalUrl = input.canonicalUrl.slice(0, 500);
  if (input.status === 'published') {
    payload.publishedAt = input.publishedAt || new Date().toISOString();
  }
  if (input.status === 'scheduled' && input.scheduledFor) {
    payload.scheduledFor = input.scheduledFor;
  }

  const docRef = doc(db, 'articles', articleId);
  try {
    const existingSnap = await getDoc(docRef);
    const revSnap = await getDocs(query(collection(db, 'articles', articleId, 'revisions'), limit(50)));
    const nextVersion = revSnap.size + 1;

    if (!existingSnap.exists()) {
      payload.createdByUid = user.uid;
      payload.createdAt = serverTimestamp();
      await setDoc(docRef, payload);
    } else {
      const existingData = existingSnap.data();
      payload.createdByUid = existingData.createdByUid;
      payload.createdAt = existingData.createdAt;
      await setDoc(docRef, payload);
    }

    const revId = `rev-v${nextVersion}-${Date.now()}`;
    await setDoc(doc(db, 'articles', articleId, 'revisions', revId), {
      articleId,
      versionNumber: nextVersion,
      title: payload.title,
      excerpt: payload.excerpt,
      contentHtml: payload.contentHtml,
      seoTitle: payload.seoTitle,
      seoDescription: payload.seoDescription,
      status: payload.status,
      editorUid: user.uid,
      editorName: (user.displayName || user.email || 'Editor').slice(0, 100),
      changeSummary: (changeSummary || (existingSnap.exists() ? 'Editorial update' : 'Initial draft')).slice(0, 240),
      createdAt: serverTimestamp(),
    });

    await invalidateServerCache();
    return articleId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `articles/${articleId}`);
  }
}

export async function deleteAdminArticle(articleId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'articles', articleId));
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `articles/${articleId}`);
  }
}

export async function listArticleRevisions(articleId: string): Promise<ArticleRevision[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'articles', articleId, 'revisions'), orderBy('versionNumber', 'desc'), limit(25))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        articleId: String(data.articleId || articleId),
        versionNumber: Number(data.versionNumber || 1),
        title: String(data.title || ''),
        excerpt: String(data.excerpt || ''),
        contentHtml: String(data.contentHtml || ''),
        seoTitle: data.seoTitle ? String(data.seoTitle) : undefined,
        seoDescription: data.seoDescription ? String(data.seoDescription) : undefined,
        status: (data.status as Article['status']) || 'draft',
        editorUid: String(data.editorUid || ''),
        editorName: String(data.editorName || ''),
        changeSummary: String(data.changeSummary || ''),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `articles/${articleId}/revisions`);
  }
}

export async function saveCategory(input: Omit<Category, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<void> {
  const slug = buildSlug(input.slug || input.name);
  const id = input.id || makeDocId('cat', slug);
  const ref = doc(db, 'categories', id);
  try {
    const snap = await getDoc(ref);
    await setDoc(ref, {
      name: input.name.trim().slice(0, 80),
      slug,
      description: input.description.trim().slice(0, 300),
      seoTitle: (input.seoTitle || input.name).trim().slice(0, 120),
      seoDescription: (input.seoDescription || input.description).trim().slice(0, 260),
      sortOrder: Number(input.sortOrder || 10),
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${id}`);
  }
}

export async function deleteCategory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', id));
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${id}`);
  }
}

export async function saveTag(input: Omit<Tag, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<void> {
  const slug = buildSlug(input.slug || input.name);
  const id = input.id || makeDocId('tag', slug);
  const ref = doc(db, 'tags', id);
  try {
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      name: input.name.trim().slice(0, 60),
      slug,
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.description) payload.description = input.description.trim().slice(0, 240);
    await setDoc(ref, payload);
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tags/${id}`);
  }
}

export async function deleteTag(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tags', id));
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tags/${id}`);
  }
}

export async function saveAuthor(input: Omit<Author, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<void> {
  const slug = buildSlug(input.slug || input.name);
  const id = input.id || makeDocId('author', slug);
  const ref = doc(db, 'authors', id);
  try {
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      name: input.name.trim().slice(0, 100),
      slug,
      role: input.role.trim().slice(0, 100),
      bio: input.bio.trim().slice(0, 800),
      avatarUrl: input.avatarUrl.trim().slice(0, 1000),
      avatarAlt: (input.avatarAlt || input.name).trim().slice(0, 200),
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.expertise) payload.expertise = input.expertise.trim().slice(0, 200);
    if (input.socialX) payload.socialX = input.socialX.trim().slice(0, 200);
    if (input.socialLinkedin) payload.socialLinkedin = input.socialLinkedin.trim().slice(0, 200);
    if (input.websiteUrl) payload.websiteUrl = input.websiteUrl.trim().slice(0, 200);
    await setDoc(ref, payload);
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `authors/${id}`);
  }
}

export async function deleteAuthor(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'authors', id));
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `authors/${id}`);
  }
}

export async function saveRedirect(input: Omit<RedirectRule, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<void> {
  const id = input.id || makeDocId('red', input.sourcePath);
  const ref = doc(db, 'redirects', id);
  const sourcePath = input.sourcePath.startsWith('/') ? input.sourcePath.trim() : `/${input.sourcePath.trim()}`;
  try {
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      sourcePath: sourcePath.slice(0, 240),
      targetPath: input.targetPath.trim().slice(0, 240),
      statusCode: input.statusCode === 302 ? 302 : 301,
      active: Boolean(input.active),
      createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.notes) payload.notes = input.notes.trim().slice(0, 240);
    await setDoc(ref, payload);
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `redirects/${id}`);
  }
}

export async function deleteRedirect(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'redirects', id));
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `redirects/${id}`);
  }
}

export async function listMediaAssets(): Promise<MediaAsset[]> {
  try {
    const snap = await getDocs(query(collection(db, 'media'), orderBy('createdAt', 'desc'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        url: String(data.url || ''),
        webpUrl: data.webpUrl ? String(data.webpUrl) : undefined,
        avifUrl: data.avifUrl ? String(data.avifUrl) : undefined,
        alt: String(data.alt || ''),
        width: Number(data.width || 1200),
        height: Number(data.height || 800),
        mimeType: String(data.mimeType || 'image/webp'),
        sizeBytes: Number(data.sizeBytes || 0),
        uploadedByUid: String(data.uploadedByUid || ''),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'media');
  }
}

export async function saveMediaAssetRecord(asset: Omit<MediaAsset, 'id' | 'createdAt' | 'uploadedByUid'>, user: User): Promise<MediaAsset> {
  const id = makeDocId('med', asset.title);
  try {
    await setDoc(doc(db, 'media', id), {
      title: asset.title.slice(0, 120),
      url: asset.url.slice(0, 1000),
      ...(asset.webpUrl ? { webpUrl: asset.webpUrl.slice(0, 1000) } : {}),
      ...(asset.avifUrl ? { avifUrl: asset.avifUrl.slice(0, 1000) } : {}),
      alt: asset.alt.slice(0, 220),
      width: Math.max(1, asset.width),
      height: Math.max(1, asset.height),
      mimeType: asset.mimeType.slice(0, 80),
      sizeBytes: Math.max(1, asset.sizeBytes),
      uploadedByUid: user.uid,
      createdAt: serverTimestamp(),
    });
    return {
      ...asset,
      id,
      uploadedByUid: user.uid,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `media/${id}`);
  }
}

export async function listSubscribersAndMessages(): Promise<{
  subscribers: NewsletterSubscriber[];
  messages: ContactMessage[];
}> {
  try {
    const [subSnap, msgSnap] = await Promise.all([
      getDocs(query(collection(db, 'newsletter_subscribers'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'contact_messages'), orderBy('createdAt', 'desc'), limit(50))),
    ]);
    return {
      subscribers: subSnap.docs.map((d) => ({
        id: d.id,
        email: String(d.data().email || ''),
        sourcePage: String(d.data().sourcePage || '/'),
        createdAt: toIso(d.data().createdAt),
      })),
      messages: msgSnap.docs.map((d) => ({
        id: d.id,
        name: String(d.data().name || ''),
        email: String(d.data().email || ''),
        topic: String(d.data().topic || ''),
        message: String(d.data().message || ''),
        createdAt: toIso(d.data().createdAt),
      })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'newsletter_subscribers|contact_messages');
  }
}

export async function publishStarterCatalogToFirestore(user: User): Promise<void> {
  const batch = writeBatch(db);
  for (const cat of SEED_CATALOG.categories) {
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      seoTitle: cat.seoTitle,
      seoDescription: cat.seoDescription,
      sortOrder: cat.sortOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const tag of SEED_CATALOG.tags) {
    batch.set(doc(db, 'tags', tag.id), {
      name: tag.name,
      slug: tag.slug,
      description: tag.description || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const author of SEED_CATALOG.authors) {
    batch.set(doc(db, 'authors', author.id), {
      name: author.name,
      slug: author.slug,
      role: author.role,
      bio: author.bio,
      avatarUrl: author.avatarUrl,
      avatarAlt: author.avatarAlt,
      expertise: author.expertise || '',
      socialX: author.socialX || '',
      socialLinkedin: author.socialLinkedin || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const red of SEED_CATALOG.redirects) {
    batch.set(doc(db, 'redirects', red.id), {
      sourcePath: red.sourcePath,
      targetPath: red.targetPath,
      statusCode: red.statusCode,
      active: red.active,
      notes: red.notes || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const art of SEED_CATALOG.articles) {
    batch.set(doc(db, 'articles', art.id), {
      title: art.title,
      slug: art.slug,
      excerpt: art.excerpt,
      contentHtml: art.contentHtml,
      status: art.status,
      featured: art.featured,
      categorySlug: art.categorySlug,
      categoryName: art.categoryName,
      tagSlugs: art.tagSlugs,
      authorId: art.authorId,
      authorName: art.authorName,
      authorSlug: art.authorSlug,
      featuredImageUrl: art.featuredImageUrl,
      featuredImageAlt: art.featuredImageAlt,
      featuredImageCaption: art.featuredImageCaption || '',
      seoTitle: art.seoTitle,
      seoDescription: art.seoDescription,
      noIndex: art.noIndex,
      internalLinks: art.internalLinks,
      readingTimeMinutes: art.readingTimeMinutes,
      publishedAt: art.publishedAt || new Date().toISOString(),
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'site_settings', 'default'), {
    siteName: SEED_SITE_SETTINGS.siteName,
    tagline: SEED_SITE_SETTINGS.tagline,
    publisherUrl: SEED_SITE_SETTINGS.publisherUrl,
    logoUrl: SEED_SITE_SETTINGS.logoUrl,
    defaultAuthorId: SEED_SITE_SETTINGS.defaultAuthorId,
    postsPerPage: SEED_SITE_SETTINGS.postsPerPage,
    ga4MeasurementId: SEED_SITE_SETTINGS.ga4MeasurementId,
    gtmContainerId: SEED_SITE_SETTINGS.gtmContainerId,
    gscVerificationToken: SEED_SITE_SETTINGS.gscVerificationToken,
    consentRequired: SEED_SITE_SETTINGS.consentRequired,
    consentBannerText: SEED_SITE_SETTINGS.consentBannerText,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'seo_config', 'default'), {
    titleTemplate: SEED_SEO_CONFIG.titleTemplate,
    defaultTitle: SEED_SEO_CONFIG.defaultTitle,
    defaultDescription: SEED_SEO_CONFIG.defaultDescription,
    defaultOgImage: SEED_SEO_CONFIG.defaultOgImage,
    defaultRobots: SEED_SEO_CONFIG.defaultRobots,
    twitterHandle: SEED_SEO_CONFIG.twitterHandle,
    enableOrganizationSchema: SEED_SEO_CONFIG.enableOrganizationSchema,
    enableWebsiteSchema: SEED_SEO_CONFIG.enableWebsiteSchema,
    sitemapChangeFreq: SEED_SEO_CONFIG.sitemapChangeFreq,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'starter-catalog-batch');
  }
}

export async function saveSiteSettings(input: Omit<SiteSettings, 'id' | 'updatedAt'>): Promise<void> {
  const ga4 = input.ga4MeasurementId.trim().toUpperCase();
  const gtm = input.gtmContainerId.trim().toUpperCase();
  const gsc = input.gscVerificationToken.trim();

  if (ga4 && !/^G-[A-Z0-9]+$/.test(ga4)) {
    throw new Error('GA4 Measurement ID must match format G-XXXXXXXXXX.');
  }
  if (gtm && !/^GTM-[A-Z0-9]+$/.test(gtm)) {
    throw new Error('GTM Container ID must match format GTM-XXXXXXX.');
  }
  if (gsc && !/^[a-zA-Z0-9_-]+$/.test(gsc)) {
    throw new Error('Google Search Console verification token may only contain letters, numbers, hyphens, and underscores.');
  }

  try {
    await setDoc(doc(db, 'site_settings', 'default'), {
      siteName: input.siteName.trim().slice(0, 100),
      tagline: input.tagline.trim().slice(0, 200),
      publisherUrl: input.publisherUrl.trim().slice(0, 1000),
      logoUrl: input.logoUrl.trim().slice(0, 1000),
      defaultAuthorId: input.defaultAuthorId.trim(),
      postsPerPage: Math.min(50, Math.max(3, Number(input.postsPerPage) || 9)),
      ga4MeasurementId: ga4.slice(0, 32),
      gtmContainerId: gtm.slice(0, 32),
      gscVerificationToken: gsc.slice(0, 128),
      consentRequired: Boolean(input.consentRequired),
      consentBannerText: input.consentBannerText.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site_settings/default');
  }
}

export async function saveSeoConfig(input: Omit<SeoConfig, 'id' | 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'seo_config', 'default'), {
      titleTemplate: input.titleTemplate.trim().slice(0, 120),
      defaultTitle: input.defaultTitle.trim().slice(0, 140),
      defaultDescription: input.defaultDescription.trim().slice(0, 300),
      defaultOgImage: input.defaultOgImage.trim().slice(0, 1000),
      defaultRobots: input.defaultRobots.trim().slice(0, 80),
      twitterHandle: input.twitterHandle.trim().slice(0, 60),
      enableOrganizationSchema: Boolean(input.enableOrganizationSchema),
      enableWebsiteSchema: Boolean(input.enableWebsiteSchema),
      sitemapChangeFreq: input.sitemapChangeFreq,
      updatedAt: serverTimestamp(),
    });
    await invalidateServerCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seo_config/default');
  }
}
