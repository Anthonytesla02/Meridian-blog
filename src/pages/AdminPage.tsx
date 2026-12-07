import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  LayoutDashboard,
  Link as LinkIcon,
  LogOut,
  Mail,
  Plus,
  Settings,
  ShieldCheck,
  Tags,
  Trash2,
  Users,
} from 'lucide-react';
import { formatDisplayDate } from '../components/ArticleCard';
import { ArticleEditorPanel } from '../components/admin/ArticleEditorPanel';
import { SeoAuditPanel } from '../components/admin/SeoAuditPanel';
import { SiteSettingsPanel } from '../components/admin/SiteSettingsPanel';
import {
  AuthorsManager,
  CategoriesManager,
  RedirectsManager,
  TagsManager,
} from '../components/admin/TaxonomyManagers';
import { getClientAuth, signInWithGoogleAdmin, signOutAdmin } from '../lib/firebase';
import {
  checkIsVerifiedAdmin,
  deleteAdminArticle,
  listAllAdminArticles,
  listMediaAssets,
  listSubscribersAndMessages,
  publishStarterCatalogToFirestore,
  saveAdminArticle,
  syncAdminProfile,
} from '../lib/firestoreAdmin';
import { fetchPublicCatalog } from '../lib/firestorePublic';
import { AppLink, useRouter } from '../lib/router';
import { SEED_SEO_CONFIG, SEED_SITE_SETTINGS } from '../lib/seedData';
import { SITE_NAME } from '../lib/seo';
import { runTechnicalSeoAudit } from '../lib/seoAudit';
import type {
  Article,
  Author,
  Category,
  ContactMessage,
  MediaAsset,
  NewsletterSubscriber,
  PublishingCatalog,
  RedirectRule,
  SeoConfig,
  SiteSettings,
  Tag,
} from '../types/publishing';

type AdminTab =
  | 'overview'
  | 'articles'
  | 'audit'
  | 'settings'
  | 'categories'
  | 'tags'
  | 'authors'
  | 'redirects'
  | 'media'
  | 'audience';

export default function AdminPage() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('overview');
  const [statusFilter, setStatusFilter] = useState<'all' | Article['status']>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingArticle, setEditingArticle] = useState<Article | null | undefined>(undefined);

  const { baseUrl } = useRouter();
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [authors, setAuthors] = useState<Author[]>([]);
  const [redirects, setRedirects] = useState<RedirectRule[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(SEED_SITE_SETTINGS);
  const [seoConfig, setSeoConfig] = useState<SeoConfig>(SEED_SEO_CONFIG);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    const authInstance = getClientAuth();
    const unsub = onAuthStateChanged(authInstance, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const verified = await checkIsVerifiedAdmin(nextUser);
        setIsAdmin(verified);
        if (verified) {
          await syncAdminProfile(nextUser).catch(() => {});
        }
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const [allArts, pubCatalog, mediaList, inbox] = await Promise.all([
        listAllAdminArticles(),
        fetchPublicCatalog(),
        listMediaAssets(),
        listSubscribersAndMessages(),
      ]);
      setArticles(allArts);
      setCategories(pubCatalog.categories);
      setTags(pubCatalog.tags);
      setAuthors(pubCatalog.authors);
      setRedirects(pubCatalog.redirects);
      if (pubCatalog.siteSettings) setSiteSettings(pubCatalog.siteSettings);
      if (pubCatalog.seoConfig) setSeoConfig(pubCatalog.seoConfig);
      setMediaAssets(mediaList);
      setSubscribers(inbox.subscribers);
      setMessages(inbox.messages);
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      loadAdminData();
    }
  }, [authReady, isAdmin, loadAdminData]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogleAdmin();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to complete Google sign-in.');
    }
  };

  const handleQuickStatus = async (art: Article, nextStatus: Article['status']) => {
    if (!user) return;
    await saveAdminArticle(
      {
        ...art,
        status: nextStatus,
        publishedAt: nextStatus === 'published' ? art.publishedAt || new Date().toISOString() : art.publishedAt,
      },
      user,
      `Changed status to ${nextStatus}`
    );
    await loadAdminData();
  };

  const handleSeedStarter = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await publishStarterCatalogToFirestore(user);
      await loadAdminData();
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <main className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
        <p className="text-sm text-[#57534E]">Verifying editorial session...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E5E0D8] p-8">
          <p className="text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2">
            Restricted Newsroom Workspace
          </p>
          <h1 className="font-serif text-3xl font-bold text-[#141413] mb-3">
            {SITE_NAME} Admin Studio
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed mb-6">
            Sign in with your verified Google editor account to publish articles, manage SEO metadata, configure redirects, and review reader correspondence. This console is excluded from search indexing.
          </p>
          {authError ? (
            <p role="alert" className="text-xs text-[#B91C1C] mb-4">{authError}</p>
          ) : null}
          <button
            type="button"
            onClick={handleSignIn}
            className="w-full py-2.5 px-4 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] transition-colors cursor-pointer"
          >
            Sign in with Google
          </button>
          <div className="mt-6 pt-4 border-t border-[#E5E0D8]">
            <AppLink href="/" className="inline-flex items-center gap-1.5 text-xs text-[#57534E] hover:text-[#141413]">
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Return to Public Website
            </AppLink>
          </div>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E5E0D8] p-8">
          <h1 className="font-serif text-2xl font-bold text-[#141413] mb-2">Access Restricted</h1>
          <p className="text-sm text-[#57534E] mb-6">
            Signed in as <span className="font-mono text-xs">{user.email}</span>, which does not have administrator privileges on this publication.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => signOutAdmin()}
              className="px-4 py-2 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer"
            >
              Sign Out
            </button>
            <AppLink href="/" className="px-4 py-2 text-xs font-medium border border-[#D6CEBE]">
              Public Site
            </AppLink>
          </div>
        </div>
      </main>
    );
  }

  const filteredArticles = articles.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return a.title.toLowerCase().includes(q) || a.slug.toLowerCase().includes(q);
    }
    return true;
  });

  const publishedCount = articles.filter((a) => a.status === 'published').length;
  const scheduledCount = articles.filter((a) => a.status === 'scheduled').length;
  const draftCount = articles.filter((a) => a.status === 'draft').length;

  const adminCatalog: PublishingCatalog = {
    articles,
    categories,
    tags,
    authors,
    redirects,
    siteSettings,
    seoConfig,
  };
  const seoAuditSummary = runTechnicalSeoAudit(adminCatalog, baseUrl);

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'articles', label: 'Articles', icon: FileText },
    { id: 'audit', label: 'SEO Audit', icon: ShieldCheck },
    { id: 'settings', label: 'Site & Analytics', icon: Settings },
    { id: 'categories', label: 'Categories', icon: FolderOpen },
    { id: 'tags', label: 'Tags', icon: Tags },
    { id: 'authors', label: 'Authors', icon: Users },
    { id: 'redirects', label: 'Redirects', icon: LinkIcon },
    { id: 'media', label: 'Media Library', icon: ImageIcon },
    { id: 'audience', label: 'Subscribers & Inbox', icon: Mail },
  ];

  return (
    <div className="min-h-screen bg-[#F5F2EC] text-[#141413] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#141413] text-[#E7E5E4] shrink-0 flex flex-col">
        <div className="p-5 border-b border-[#292524]">
          <p className="font-serif text-lg font-bold text-white">{SITE_NAME}</p>
          <p className="text-[11px] uppercase tracking-widest text-[#A8A29E] mt-0.5">Editorial Admin</p>
        </div>

        <nav aria-label="Admin sections" className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id && editingArticle === undefined;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setEditingArticle(undefined);
                  setTab(item.id);
                }}
                className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'bg-[#9A3412] text-white' : 'text-[#D6D3D1] hover:bg-[#292524] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto p-4 border-t border-[#292524] space-y-2 text-xs">
          <p className="text-[#A8A29E] truncate">{user.email}</p>
          <div className="flex items-center justify-between gap-2">
            <AppLink href="/" className="text-white hover:underline">View Site</AppLink>
            <button
              type="button"
              onClick={() => signOutAdmin()}
              className="inline-flex items-center gap-1 text-[#A8A29E] hover:text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        <header className="bg-white border-b border-[#E5E0D8] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs font-mono text-[#57534E]">
            Admin Studio / <span className="text-[#141413] font-semibold capitalize">{editingArticle !== undefined ? 'Article Editor' : tab}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setTab('articles');
              setEditingArticle(null);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Article
          </button>
        </header>

        <main className="p-6 max-w-7xl mx-auto">
          {editingArticle !== undefined ? (
            <ArticleEditorPanel
              initialArticle={editingArticle}
              allArticles={articles}
              categories={categories}
              tags={tags}
              authors={authors}
              mediaAssets={mediaAssets}
              user={user}
              onSaved={async () => {
                setEditingArticle(undefined);
                setTab('articles');
                await loadAdminData();
              }}
              onCancel={() => setEditingArticle(undefined)}
            />
          ) : null}

          {editingArticle === undefined && tab === 'overview' ? (
            <div className="space-y-8">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Published Articles', val: publishedCount },
                  { label: 'Scheduled Queue', val: scheduledCount },
                  { label: 'Drafts in Progress', val: draftCount },
                  { label: 'Active Redirects', val: redirects.filter((r) => r.active).length },
                  { label: 'Coverage Categories', val: categories.length },
                  { label: 'Editorial Authors', val: authors.length },
                  { label: 'Newsletter Subscribers', val: subscribers.length },
                  { label: 'Reader Messages', val: messages.length },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white border border-[#E5E0D8] p-5">
                    <p className="text-xs text-[#57534E] mb-1">{stat.label}</p>
                    <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413]">{stat.val}</p>
                  </div>
                ))}
              </div>

              {articles.length === 0 && !loadingData ? (
                <div className="bg-white border border-[#E5E0D8] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-serif text-lg font-semibold">Firestore Editorial Catalog is Empty</h2>
                    <p className="text-sm text-[#57534E]">
                      Import the starter reporting catalog (6 articles, 4 categories, 6 tags, 2 authors, 2 redirects) into Firestore to begin editing live records.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedStarter}
                    className="px-4 py-2 text-xs font-semibold bg-[#9A3412] text-white hover:bg-[#7C2D12] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {seeding ? 'Publishing Catalog...' : 'Publish Starter Catalog'}
                  </button>
                </div>
              ) : null}

              <div className="bg-white border border-[#E5E0D8] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2 className="font-serif text-lg font-semibold">Technical SEO &amp; Analytics Readiness</h2>
                  <button
                    type="button"
                    onClick={() => setTab('audit')}
                    className="text-xs font-semibold text-[#9A3412] hover:underline cursor-pointer"
                  >
                    Open Full SEO Audit ({seoAuditSummary.score}/100) →
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
                  <div className="p-4 bg-[#FBF9F5] border border-[#E5E0D8]">
                    <p className="font-semibold mb-1">Dynamic XML Sitemap</p>
                    <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="font-mono text-[#9A3412] hover:underline">
                      /sitemap.xml
                    </a>
                  </div>
                  <div className="p-4 bg-[#FBF9F5] border border-[#E5E0D8]">
                    <p className="font-semibold mb-1">Crawler Directives</p>
                    <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="font-mono text-[#9A3412] hover:underline">
                      /robots.txt
                    </a>
                  </div>
                  <div className="p-4 bg-[#FBF9F5] border border-[#E5E0D8]">
                    <p className="font-semibold mb-1">Admin Robots Protection</p>
                    <p className="font-mono text-[#14532D]">noindex, nofollow active</p>
                  </div>
                  <div className="p-4 bg-[#FBF9F5] border border-[#E5E0D8]">
                    <p className="font-semibold mb-1">GA4 / Search Console</p>
                    <p className="font-mono text-[#57534E]">
                      {siteSettings.ga4MeasurementId || siteSettings.gtmContainerId || 'Not configured'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {editingArticle === undefined && tab === 'articles' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {(['all', 'published', 'scheduled', 'draft'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 text-xs font-medium capitalize border cursor-pointer ${
                        statusFilter === st
                          ? 'bg-[#141413] text-white border-[#141413]'
                          : 'bg-white text-[#57534E] border-[#D6CEBE]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter articles..."
                  className="px-3 py-1.5 text-xs bg-white border border-[#D6CEBE] w-64"
                />
              </div>

              <div className="bg-white border border-[#E5E0D8] overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F5F1E9] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#57534E]">
                    <tr>
                      <th className="py-3 px-4">Title &amp; Slug</th>
                      <th className="py-3 px-4">Desk</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Updated</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D8]">
                    {filteredArticles.map((art) => (
                      <tr key={art.id} className="hover:bg-[#FBF9F5]">
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#141413]">{art.title}</p>
                          <p className="font-mono text-xs text-[#78716C]">/articles/{art.slug}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">{art.categoryName}</td>
                        <td className="py-3 px-4 text-xs font-mono uppercase">
                          <span
                            className={
                              art.status === 'published'
                                ? 'text-[#14532D]'
                                : art.status === 'scheduled'
                                ? 'text-[#1E3A8A]'
                                : 'text-[#9A3412]'
                            }
                          >
                            {art.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#57534E]">
                          {formatDisplayDate(art.updatedAt)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => setEditingArticle(art)}
                            className="px-2.5 py-1 text-xs border border-[#D6CEBE] hover:border-[#141413] cursor-pointer"
                          >
                            Edit
                          </button>
                          {art.status !== 'published' ? (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(art, 'published')}
                              className="px-2.5 py-1 text-xs bg-[#14532D] text-white cursor-pointer"
                            >
                              Publish
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(art, 'draft')}
                              className="px-2.5 py-1 text-xs border border-[#D6CEBE] text-[#57534E] cursor-pointer"
                            >
                              Unpublish
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteAdminArticle(art.id);
                              await loadAdminData();
                            }}
                            aria-label={`Delete ${art.title}`}
                            className="p-1.5 text-[#78716C] hover:text-[#B91C1C] align-middle cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredArticles.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-sm text-[#57534E]">
                          No articles found in Firestore. Create a new article or publish the starter catalog from Overview.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {editingArticle === undefined && tab === 'audit' ? (
            <SeoAuditPanel
              catalog={adminCatalog}
              baseUrl={baseUrl}
              onEditArticle={(articleId) => {
                const found = articles.find((a) => a.id === articleId);
                if (found) {
                  setTab('articles');
                  setEditingArticle(found);
                }
              }}
              onNavigateTab={(targetTab) => setTab(targetTab)}
            />
          ) : null}

          {editingArticle === undefined && tab === 'settings' ? (
            <SiteSettingsPanel
              siteSettings={siteSettings}
              seoConfig={seoConfig}
              authors={authors}
              onReload={loadAdminData}
            />
          ) : null}

          {editingArticle === undefined && tab === 'categories' ? (
            <CategoriesManager categories={categories} onReload={loadAdminData} />
          ) : null}
          {editingArticle === undefined && tab === 'tags' ? (
            <TagsManager tags={tags} onReload={loadAdminData} />
          ) : null}
          {editingArticle === undefined && tab === 'authors' ? (
            <AuthorsManager authors={authors} onReload={loadAdminData} />
          ) : null}
          {editingArticle === undefined && tab === 'redirects' ? (
            <RedirectsManager redirects={redirects} onReload={loadAdminData} />
          ) : null}

          {editingArticle === undefined && tab === 'media' ? (
            <div className="bg-white border border-[#E5E0D8] p-6">
              <h2 className="font-serif text-xl font-semibold mb-4">Uploaded Media Assets ({mediaAssets.length})</h2>
              {mediaAssets.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {mediaAssets.map((m) => (
                    <div key={m.id} className="border border-[#E5E0D8] p-3">
                      <img src={m.url} alt={m.alt} className="w-full aspect-video object-cover mb-2 bg-[#EBE6DF]" />
                      <p className="text-xs font-semibold truncate">{m.title}</p>
                      <p className="text-[11px] font-mono text-[#57534E] truncate">{m.url}</p>
                      <p className="text-[11px] font-mono tabular-nums text-[#78716C] mt-1">
                        {m.width}×{m.height} · {Math.round(m.sizeBytes / 1024)} KB
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#57534E]">Upload featured images inside the Article Editor to populate your WebP media library.</p>
              )}
            </div>
          ) : null}

          {editingArticle === undefined && tab === 'audience' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white border border-[#E5E0D8] p-6">
                <h2 className="font-serif text-xl font-semibold mb-4">Newsletter Subscribers ({subscribers.length})</h2>
                <ul className="divide-y divide-[#E5E0D8] text-xs">
                  {subscribers.map((s) => (
                    <li key={s.id} className="py-2.5 flex justify-between gap-2">
                      <span className="font-mono">{s.email}</span>
                      <span className="text-[#78716C]">{s.sourcePage}</span>
                    </li>
                  ))}
                  {subscribers.length === 0 ? <li className="py-4 text-[#57534E]">No subscribers yet.</li> : null}
                </ul>
              </div>

              <div className="bg-white border border-[#E5E0D8] p-6">
                <h2 className="font-serif text-xl font-semibold mb-4">Contact Messages ({messages.length})</h2>
                <ul className="divide-y divide-[#E5E0D8] text-xs space-y-3">
                  {messages.map((m) => (
                    <li key={m.id} className="pt-3 first:pt-0">
                      <p className="font-semibold">{m.name} ({m.email}) · {m.topic}</p>
                      <p className="text-[#44403C] mt-1">{m.message}</p>
                    </li>
                  ))}
                  {messages.length === 0 ? <li className="py-4 text-[#57534E]">No contact messages yet.</li> : null}
                </ul>
              </div>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
