import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { History, RotateCcw, Upload } from 'lucide-react';
import { getClientAuth } from '../../lib/firebase';
import {
  listArticleRevisions,
  saveAdminArticle,
  saveMediaAssetRecord,
} from '../../lib/firestoreAdmin';
import { buildSlug } from '../../lib/seo';
import type { Article, ArticleRevision, Author, Category, MediaAsset, Tag } from '../../types/publishing';
import { AiSeoAssistantPanel } from './AiSeoAssistantPanel';
import { RichTextEditor } from './RichTextEditor';

interface ArticleEditorPanelProps {
  initialArticle: Article | null;
  allArticles: Article[];
  categories: Category[];
  tags: Tag[];
  authors: Author[];
  mediaAssets: MediaAsset[];
  user: User;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}

async function convertFileToWebpBlob(file: File): Promise<{ blob: Blob; width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      const maxWidth = 1600;
      const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
      const width = Math.round(img.naturalWidth * scale);
      const height = Math.round(img.naturalHeight * scale);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(objectUrl);
          if (blob) resolve({ blob, width, height });
          else resolve(null);
        },
        'image/webp',
        0.84
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

export function ArticleEditorPanel({
  initialArticle,
  allArticles,
  categories,
  tags,
  authors,
  mediaAssets,
  user,
  onSaved,
  onCancel,
}: ArticleEditorPanelProps) {
  const defaultCategory = categories[0];
  const defaultAuthor = authors[0];

  const [title, setTitle] = useState(initialArticle?.title || '');
  const [slug, setSlug] = useState(initialArticle?.slug || '');
  const [excerpt, setExcerpt] = useState(initialArticle?.excerpt || '');
  const [contentHtml, setContentHtml] = useState(
    initialArticle?.contentHtml || '<p>Begin reporting your dispatch here.</p>'
  );
  const [status, setStatus] = useState<Article['status']>(initialArticle?.status || 'draft');
  const [scheduledFor, setScheduledFor] = useState(
    initialArticle?.scheduledFor ? initialArticle.scheduledFor.slice(0, 16) : ''
  );
  const [featured, setFeatured] = useState(Boolean(initialArticle?.featured));
  const [categorySlug, setCategorySlug] = useState(
    initialArticle?.categorySlug || defaultCategory?.slug || 'technology'
  );
  const [authorId, setAuthorId] = useState(
    initialArticle?.authorId || defaultAuthor?.id || 'author-elena-rostova'
  );
  const [tagSlugs, setTagSlugs] = useState<string[]>(initialArticle?.tagSlugs || []);
  const [featuredImageUrl, setFeaturedImageUrl] = useState(
    initialArticle?.featuredImageUrl || '/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg'
  );
  const [featuredImageWebpUrl, setFeaturedImageWebpUrl] = useState(
    initialArticle?.featuredImageWebpUrl || ''
  );
  const [featuredImageAlt, setFeaturedImageAlt] = useState(initialArticle?.featuredImageAlt || '');
  const [featuredImageCaption, setFeaturedImageCaption] = useState(
    initialArticle?.featuredImageCaption || ''
  );
  const [seoTitle, setSeoTitle] = useState(initialArticle?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(initialArticle?.seoDescription || '');
  const [canonicalUrl, setCanonicalUrl] = useState(initialArticle?.canonicalUrl || '');
  const [noIndex, setNoIndex] = useState(Boolean(initialArticle?.noIndex));
  const [internalLinks, setInternalLinks] = useState<string[]>(initialArticle?.internalLinks || []);
  const [changeSummary, setChangeSummary] = useState('');

  const [revisions, setRevisions] = useState<ArticleRevision[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (initialArticle?.id) {
      listArticleRevisions(initialArticle.id)
        .then(setRevisions)
        .catch(() => setRevisions([]));
    }
  }, [initialArticle?.id]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const token = await getClientAuth().currentUser?.getIdToken();
      if (!token) throw new Error('Authentication token unavailable.');

      const webpResult = await convertFileToWebpBlob(file);
      const uploadPayload = webpResult
        ? new File([webpResult.blob], `${buildSlug(file.name.replace(/\.[^.]+$/, ''))}.webp`, {
            type: 'image/webp',
          })
        : file;

      const buffer = await uploadPayload.arrayBuffer();
      const base64 = btoa(
        new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
      );

      const resp = await fetch('/api/media/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          filename: uploadPayload.name,
          mimeType: uploadPayload.type || 'image/webp',
          dataBase64: base64,
        }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Image upload failed');

      setFeaturedImageUrl(json.url);
      if (uploadPayload.type === 'image/webp') {
        setFeaturedImageWebpUrl(json.url);
      }
      if (!featuredImageAlt) {
        setFeaturedImageAlt(title || file.name.replace(/\.[^.]+$/, ''));
      }

      await saveMediaAssetRecord(
        {
          title: (title || file.name).slice(0, 120),
          url: json.url,
          webpUrl: uploadPayload.type === 'image/webp' ? json.url : undefined,
          alt: (featuredImageAlt || title || 'Editorial image').slice(0, 220),
          width: webpResult?.width || 1200,
          height: webpResult?.height || 800,
          mimeType: uploadPayload.type || 'image/webp',
          sizeBytes: uploadPayload.size,
        },
        user
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const toggleTag = (tSlug: string) => {
    setTagSlugs((prev) =>
      prev.includes(tSlug) ? prev.filter((s) => s !== tSlug) : [...prev, tSlug].slice(0, 10)
    );
  };

  const toggleInternalLink = (aSlug: string) => {
    setInternalLinks((prev) =>
      prev.includes(aSlug) ? prev.filter((s) => s !== aSlug) : [...prev, aSlug].slice(0, 20)
    );
  };

  const handleSave = async (targetStatus: Article['status']) => {
    setErrorMsg('');
    if (title.trim().length < 3) {
      setErrorMsg('Headline must be at least 3 characters.');
      return;
    }
    if (excerpt.trim().length < 10) {
      setErrorMsg('Excerpt must be at least 10 characters.');
      return;
    }
    if (targetStatus === 'scheduled' && !scheduledFor) {
      setErrorMsg('Please choose a future publication date and time for scheduled articles.');
      return;
    }

    const cat = categories.find((c) => c.slug === categorySlug) || defaultCategory;
    const authObj = authors.find((a) => a.id === authorId) || defaultAuthor;

    setSaving(true);
    try {
      await saveAdminArticle(
        {
          id: initialArticle?.id,
          title: title.trim(),
          slug: slug.trim() || buildSlug(title),
          excerpt: excerpt.trim(),
          contentHtml,
          status: targetStatus,
          scheduledFor: targetStatus === 'scheduled' ? new Date(scheduledFor).toISOString() : undefined,
          publishedAt:
            targetStatus === 'published'
              ? initialArticle?.publishedAt || new Date().toISOString()
              : initialArticle?.publishedAt,
          featured,
          categorySlug: cat?.slug || 'technology',
          categoryName: cat?.name || 'Technology',
          tagSlugs,
          authorId: authObj?.id || 'author-elena-rostova',
          authorName: authObj?.name || 'Elena Rostova',
          authorSlug: authObj?.slug || 'elena-rostova',
          featuredImageUrl,
          featuredImageWebpUrl: featuredImageWebpUrl || undefined,
          featuredImageAlt: featuredImageAlt.trim() || title.trim(),
          featuredImageCaption: featuredImageCaption.trim() || undefined,
          seoTitle: seoTitle.trim() || title.trim(),
          seoDescription: seoDescription.trim() || excerpt.trim(),
          canonicalUrl: canonicalUrl.trim() || undefined,
          noIndex,
          internalLinks,
        },
        user,
        changeSummary.trim() || (targetStatus === 'published' ? 'Published update' : 'Saved draft')
      );
      await onSaved();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save article.');
    } finally {
      setSaving(false);
    }
  };

  const restoreRevision = (rev: ArticleRevision) => {
    setTitle(rev.title);
    setExcerpt(rev.excerpt);
    setContentHtml(rev.contentHtml);
    if (rev.seoTitle) setSeoTitle(rev.seoTitle);
    if (rev.seoDescription) setSeoDescription(rev.seoDescription);
    setChangeSummary(`Restored from v${rev.versionNumber}`);
  };

  const effectiveSeoTitle = (seoTitle || title || 'Article Headline').slice(0, 60);
  const effectiveSeoDesc = (seoDescription || excerpt || 'Article meta description preview.').slice(0, 160);
  const effectiveSlug = slug || buildSlug(title) || 'article-slug';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E0D8]">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#141413]">
            {initialArticle ? 'Edit Article' : 'Compose New Article'}
          </h2>
          <p className="text-xs text-[#57534E]">
            Saves directly to Firestore with automatic revision snapshots and sitemap updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium border border-[#D6CEBE] bg-white hover:border-[#141413] cursor-pointer"
          >
            Back to Articles
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('draft')}
            className="px-4 py-2 text-xs font-medium border border-[#141413] bg-white text-[#141413] hover:bg-[#F5F1E9] cursor-pointer"
          >
            Save Draft
          </button>
          {status === 'scheduled' ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('scheduled')}
              className="px-4 py-2 text-xs font-semibold bg-[#1E3A8A] text-white hover:bg-[#1E40AF] cursor-pointer"
            >
              Save Schedule
            </button>
          ) : null}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('published')}
            className="px-5 py-2 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer"
          >
            {saving ? 'Saving...' : 'Publish Live'}
          </button>
        </div>
      </div>

      {errorMsg ? (
        <div role="alert" className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#B91C1C]">
          {errorMsg}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Main Editor (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-[#E5E0D8] p-6 space-y-4">
            <div>
              <label htmlFor="art-title" className="block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1.5">
                Headline
              </label>
              <input
                id="art-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!initialArticle && !slug) setSlug(buildSlug(e.target.value));
                }}
                placeholder="Enter authoritative editorial headline..."
                className="w-full px-3.5 py-2.5 text-lg font-serif font-semibold border border-[#D6CEBE] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-9">
                <label htmlFor="art-slug" className="block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1.5">
                  Canonical URL Slug
                </label>
                <input
                  id="art-slug"
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(buildSlug(e.target.value))}
                  placeholder="clean-descriptive-slug"
                  className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
                />
              </div>
              <button
                type="button"
                onClick={() => setSlug(buildSlug(title))}
                className="sm:col-span-3 px-3 py-2 text-xs font-medium border border-[#D6CEBE] bg-[#FBF9F5] hover:border-[#141413] cursor-pointer"
              >
                Auto-Slugify
              </button>
            </div>

            <div>
              <label htmlFor="art-excerpt" className="block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1.5">
                Deck / Summary Excerpt
              </label>
              <textarea
                id="art-excerpt"
                rows={2}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Concise 1-2 sentence summary for front-page cards and RSS/meta..."
                className="w-full px-3.5 py-2 text-sm border border-[#D6CEBE]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1.5">
                Article Body (Rich Text)
              </span>
              <RichTextEditor
                value={contentHtml}
                onChange={setContentHtml}
                availableArticles={allArticles.filter((a) => a.id !== initialArticle?.id)}
              />
            </div>

            <div>
              <label htmlFor="art-change-summary" className="block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1.5">
                Revision Note
              </label>
              <input
                id="art-change-summary"
                type="text"
                value={changeSummary}
                onChange={(e) => setChangeSummary(e.target.value)}
                placeholder="Describe what changed in this revision (e.g., Added procurement figures)"
                className="w-full px-3 py-2 text-xs border border-[#D6CEBE]"
              />
            </div>
          </div>

          {/* SEO Metadata Editor */}
          <div className="bg-white border border-[#E5E0D8] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-[#141413]">SEO &amp; Social Metadata</h3>
              <span className="text-xs font-mono text-[#57534E]">Schema: NewsArticle + BreadcrumbList</span>
            </div>

            <div className="p-4 bg-[#FBF9F5] border border-[#E5E0D8]">
              <p className="text-[11px] uppercase tracking-wider text-[#78716C] mb-1">Google Search Snippet Preview</p>
              <p className="text-xs text-[#14532D] font-mono truncate">meridianreview.org/articles/{effectiveSlug}</p>
              <p className="text-base font-medium text-[#1E3A8A] leading-snug mt-0.5">{effectiveSeoTitle}</p>
              <p className="text-xs text-[#44403C] mt-1 line-clamp-2">{effectiveSeoDesc}</p>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="seo-title" className="font-medium">SEO Title</label>
                <span className={`font-mono tabular-nums ${(seoTitle || title).length > 60 ? 'text-[#D97706]' : 'text-[#57534E]'}`}>
                  {(seoTitle || title).length} / 60
                </span>
              </div>
              <input
                id="seo-title"
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="Defaults to article headline"
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="seo-desc" className="font-medium">Meta Description</label>
                <span className={`font-mono tabular-nums ${(seoDescription || excerpt).length > 160 ? 'text-[#D97706]' : 'text-[#57534E]'}`}>
                  {(seoDescription || excerpt).length} / 160
                </span>
              </div>
              <textarea
                id="seo-desc"
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="Defaults to article excerpt (120–160 characters recommended)"
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label htmlFor="seo-canonical" className="block text-xs font-medium mb-1">
                  Canonical URL Override (optional)
                </label>
                <input
                  id="seo-canonical"
                  type="url"
                  value={canonicalUrl}
                  onChange={(e) => setCanonicalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={noIndex}
                  onChange={(e) => setNoIndex(e.target.checked)}
                />
                Exclude from search indexing &amp; sitemap (noindex)
              </label>
            </div>
          </div>

          <AiSeoAssistantPanel
            title={title}
            excerpt={excerpt}
            contentHtml={contentHtml}
            categoryName={categories.find((c) => c.slug === categorySlug)?.name || ''}
            featuredImageCaption={featuredImageCaption}
            featuredImageAlt={featuredImageAlt}
            otherArticles={allArticles.filter((a) => a.id !== initialArticle?.id)}
            onApplyHeadline={(val) => {
              setTitle(val);
              if (!initialArticle && !slug) setSlug(buildSlug(val));
            }}
            onApplyExcerpt={(val) => setExcerpt(val)}
            onInsertOutlineHtml={(html) => setContentHtml((prev) => `${prev}\n${html}`)}
            onApplySeoTitle={(val) => setSeoTitle(val)}
            onApplyMetaDescription={(val) => setSeoDescription(val)}
            onApplyImageAlt={(val) => setFeaturedImageAlt(val)}
            onAddInternalLink={(targetSlug, anchorText) => {
              setInternalLinks((prev) => (prev.includes(targetSlug) ? prev : [...prev, targetSlug].slice(0, 20)));
              setContentHtml((prev) => `${prev}\n<p>Related reading: <a href="/articles/${targetSlug}">${anchorText}</a>.</p>`);
            }}
          />
        </div>

        {/* Right Sidebar Metadata, Media, Internal Links & Revisions (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-[#E5E0D8] p-5 space-y-4">
            <h3 className="font-serif text-base font-semibold text-[#141413]">Publication &amp; Taxonomy</h3>
            <div>
              <label htmlFor="art-status" className="block text-xs font-medium mb-1">Status</label>
              <select
                id="art-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as Article['status'])}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
              >
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled Publication</option>
                <option value="published">Published</option>
              </select>
            </div>

            {status === 'scheduled' ? (
              <div>
                <label htmlFor="art-schedule" className="block text-xs font-medium mb-1">Schedule Date &amp; Time</label>
                <input
                  id="art-schedule"
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
                />
              </div>
            ) : null}

            <div>
              <label htmlFor="art-category" className="block text-xs font-medium mb-1">Category</label>
              <select
                id="art-category"
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="art-author" className="block text-xs font-medium mb-1">Author</label>
              <select
                id="art-author"
                value={authorId}
                onChange={(e) => setAuthorId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
              >
                {authors.map((au) => (
                  <option key={au.id} value={au.id}>{au.name}</option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
              Feature on Front Page
            </label>

            <div>
              <p className="text-xs font-medium mb-1.5">Tags (up to 10)</p>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => {
                  const selected = tagSlugs.includes(tag.slug);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.slug)}
                      className={`px-2.5 py-1 text-xs border cursor-pointer ${
                        selected
                          ? 'bg-[#141413] text-white border-[#141413]'
                          : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE]'
                      }`}
                    >
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Featured Image Upload & Alt Metadata */}
          <div className="bg-white border border-[#E5E0D8] p-5 space-y-3">
            <h3 className="font-serif text-base font-semibold text-[#141413]">Featured Image (WebP)</h3>
            {featuredImageUrl ? (
              <img
                src={featuredImageUrl}
                alt={featuredImageAlt || 'Featured preview'}
                className="w-full aspect-video object-cover border border-[#E5E0D8]"
              />
            ) : null}

            <label className="flex items-center justify-center gap-2 w-full px-3 py-2 text-xs font-semibold border border-dashed border-[#A8A29E] bg-[#FBF9F5] hover:border-[#141413] cursor-pointer">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              {uploading ? 'Optimizing WebP & Uploading...' : 'Upload Image (Auto-WebP)'}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" onChange={handleImageUpload} className="sr-only" />
            </label>

            <div>
              <label className="block text-xs font-medium mb-1">Image URL</label>
              <input
                type="text"
                value={featuredImageUrl}
                onChange={(e) => setFeaturedImageUrl(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono border border-[#D6CEBE]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Descriptive Alt Text (SEO/Accessibility)</label>
              <input
                type="text"
                value={featuredImageAlt}
                onChange={(e) => setFeaturedImageAlt(e.target.value)}
                placeholder="Describe image subject accurately..."
                className="w-full px-2.5 py-1.5 text-xs border border-[#D6CEBE]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Caption (optional)</label>
              <input
                type="text"
                value={featuredImageCaption}
                onChange={(e) => setFeaturedImageCaption(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-[#D6CEBE]"
              />
            </div>
            {mediaAssets.length > 0 ? (
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#57534E] mb-1">Select from Media Library</p>
                <select
                  onChange={(e) => {
                    const picked = mediaAssets.find((m) => m.id === e.target.value);
                    if (picked) {
                      setFeaturedImageUrl(picked.url);
                      setFeaturedImageWebpUrl(picked.webpUrl || '');
                      setFeaturedImageAlt(picked.alt);
                    }
                  }}
                  defaultValue=""
                  className="w-full px-2.5 py-1.5 text-xs border border-[#D6CEBE]"
                >
                  <option value="">Choose uploaded asset...</option>
                  {mediaAssets.map((m) => (
                    <option key={m.id} value={m.id}>{m.title}</option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          {/* Internal Link Management */}
          <div className="bg-white border border-[#E5E0D8] p-5 space-y-3">
            <h3 className="font-serif text-base font-semibold text-[#141413]">Related Internal Links</h3>
            <p className="text-xs text-[#57534E]">
              Prioritize crawlable links to these articles in the Related Dispatches section.
            </p>
            <div className="max-h-40 overflow-y-auto space-y-1.5">
              {allArticles
                .filter((a) => a.id !== initialArticle?.id)
                .map((art) => (
                  <label key={art.id} className="flex items-start gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={internalLinks.includes(art.slug)}
                      onChange={() => toggleInternalLink(art.slug)}
                      className="mt-0.5"
                    />
                    <span className="text-[#292524]">{art.title}</span>
                  </label>
                ))}
            </div>
          </div>

          {/* Article Revision History */}
          {initialArticle ? (
            <div className="bg-white border border-[#E5E0D8] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#9A3412]" aria-hidden="true" />
                <h3 className="font-serif text-base font-semibold text-[#141413]">Revision History</h3>
              </div>
              {revisions.length > 0 ? (
                <ul className="divide-y divide-[#E5E0D8] max-h-60 overflow-y-auto">
                  {revisions.map((rev) => (
                    <li key={rev.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                      <div>
                        <p className="font-semibold font-mono">v{rev.versionNumber} · {rev.status}</p>
                        <p className="text-[#57534E]">{rev.changeSummary}</p>
                        <p className="text-[11px] text-[#78716C]">{rev.editorName} · {rev.createdAt.slice(0, 10)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => restoreRevision(rev)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] border border-[#D6CEBE] hover:border-[#141413] shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        Restore
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#78716C]">Revisions appear automatically on each save.</p>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
