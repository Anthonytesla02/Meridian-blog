export type ArticleStatus = 'draft' | 'scheduled' | 'published';

export interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  contentHtml: string;
  status: ArticleStatus;
  featured: boolean;
  categorySlug: string;
  categoryName: string;
  tagSlugs: string[];
  authorId: string;
  authorName: string;
  authorSlug: string;
  featuredImageUrl: string;
  featuredImageWebpUrl?: string;
  featuredImageAvifUrl?: string;
  featuredImageAlt: string;
  featuredImageCaption?: string;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl?: string;
  noIndex: boolean;
  internalLinks: string[];
  readingTimeMinutes: number;
  publishedAt?: string;
  scheduledFor?: string;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface ArticleRevision {
  id: string;
  articleId: string;
  versionNumber: number;
  title: string;
  excerpt: string;
  contentHtml: string;
  seoTitle?: string;
  seoDescription?: string;
  status: ArticleStatus;
  editorUid: string;
  editorName: string;
  changeSummary: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Author {
  id: string;
  name: string;
  slug: string;
  role: string;
  bio: string;
  avatarUrl: string;
  avatarAlt: string;
  expertise?: string;
  socialX?: string;
  socialLinkedin?: string;
  websiteUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RedirectRule {
  id: string;
  sourcePath: string;
  targetPath: string;
  statusCode: 301 | 302;
  active: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  title: string;
  url: string;
  webpUrl?: string;
  avifUrl?: string;
  alt: string;
  width: number;
  height: number;
  mimeType: string;
  sizeBytes: number;
  uploadedByUid: string;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  sourcePage: string;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  createdAt: string;
}

export interface SiteSettings {
  id: string;
  siteName: string;
  tagline: string;
  publisherUrl: string;
  logoUrl: string;
  defaultAuthorId: string;
  postsPerPage: number;
  ga4MeasurementId: string;
  gtmContainerId: string;
  gscVerificationToken: string;
  consentRequired: boolean;
  consentBannerText: string;
  updatedAt: string;
}

export interface SeoConfig {
  id: string;
  titleTemplate: string;
  defaultTitle: string;
  defaultDescription: string;
  defaultOgImage: string;
  defaultRobots: string;
  twitterHandle: string;
  enableOrganizationSchema: boolean;
  enableWebsiteSchema: boolean;
  sitemapChangeFreq: 'hourly' | 'daily' | 'weekly' | 'monthly';
  updatedAt: string;
}

export interface PublishingCatalog {
  articles: Article[];
  categories: Category[];
  tags: Tag[];
  authors: Author[];
  redirects: RedirectRule[];
  siteSettings?: SiteSettings;
  seoConfig?: SeoConfig;
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface PageSeoMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType: 'website' | 'article' | 'profile';
  ogImage: string;
  ogImageAlt: string;
  publishedTime?: string;
  modifiedTime?: string;
  authorName?: string;
  sectionName?: string;
  gscVerificationToken?: string;
  jsonLd: Record<string, unknown>[];
}
