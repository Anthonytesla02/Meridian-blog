import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import { AppLink } from '../../lib/router';
import { runTechnicalSeoAudit, type SeoAuditCategory, type SeoAuditSeverity } from '../../lib/seoAudit';
import type { Article, PublishingCatalog } from '../../types/publishing';

interface SeoAuditPanelProps {
  catalog: PublishingCatalog;
  baseUrl: string;
  onEditArticle: (articleId: string) => void;
  onNavigateTab: (tab: 'categories' | 'redirects' | 'settings') => void;
}

const CATEGORY_LABELS: Record<SeoAuditCategory, string> = {
  missing_seo_title: 'SEO Titles',
  missing_meta_description: 'Meta Descriptions',
  duplicate_metadata: 'Duplicate Metadata',
  missing_canonical: 'Canonical URLs',
  broken_link: 'Broken Links',
  missing_image_alt: 'Image Alt Text',
  orphaned_article: 'Orphaned Articles',
  indexing_directive: 'Indexing Directives',
  missing_structured_data: 'Structured Data',
  invalid_sitemap_entry: 'Sitemap Integrity',
  broken_redirect: 'Redirects',
};

export function SeoAuditPanel({
  catalog,
  baseUrl,
  onEditArticle,
  onNavigateTab,
}: SeoAuditPanelProps) {
  const [auditNonce, setAuditNonce] = useState(0);
  const [severityFilter, setSeverityFilter] = useState<'all' | SeoAuditSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SeoAuditCategory>('all');

  const report = useMemo(() => {
    void auditNonce;
    return runTechnicalSeoAudit(catalog, baseUrl);
  }, [catalog, baseUrl, auditNonce]);

  const filteredIssues = report.issues.filter((issue) => {
    if (severityFilter !== 'all' && issue.severity !== severityFilter) return false;
    if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E0D8] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#141413]">Technical SEO Audit</h2>
          <p className="text-sm text-[#57534E]">
            Live inspection of metadata completeness, canonical URLs, internal links, alt attributes, structured data, redirects, and XML sitemap entries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAuditNonce((n) => n + 1)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Re-run Audit
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#E5E0D8] p-5">
          <p className="text-xs text-[#57534E] mb-1">SEO Health Score</p>
          <p
            className={`text-3xl font-mono font-bold tabular-nums ${
              report.score >= 85 ? 'text-[#14532D]' : report.score >= 60 ? 'text-[#D97706]' : 'text-[#B91C1C]'
            }`}
          >
            {report.score}/100
          </p>
        </div>
        <div className="bg-white border border-[#E5E0D8] p-5">
          <p className="text-xs text-[#57534E] mb-1">URLs &amp; Rules Audited</p>
          <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413]">{report.totalCheckedUrls}</p>
        </div>
        <div className="bg-white border border-[#E5E0D8] p-5">
          <p className="text-xs text-[#B91C1C] mb-1">Critical Issues</p>
          <p className="text-2xl font-mono font-semibold tabular-nums text-[#B91C1C]">{report.criticalCount}</p>
        </div>
        <div className="bg-white border border-[#E5E0D8] p-5">
          <p className="text-xs text-[#B45309] mb-1">Warnings</p>
          <p className="text-2xl font-mono font-semibold tabular-nums text-[#B45309]">{report.warningCount}</p>
        </div>
        <div className="bg-white border border-[#E5E0D8] p-5">
          <p className="text-xs text-[#57534E] mb-1">Notices</p>
          <p className="text-2xl font-mono font-semibold tabular-nums text-[#141413]">{report.infoCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'critical', 'warning', 'info'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`px-3 py-1.5 text-xs font-medium capitalize border cursor-pointer ${
                severityFilter === sev
                  ? 'bg-[#141413] text-white border-[#141413]'
                  : 'bg-white text-[#57534E] border-[#D6CEBE]'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by SEO check category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | SeoAuditCategory)}
          className="px-3 py-1.5 text-xs bg-white border border-[#D6CEBE]"
        >
          <option value="all">All Audit Categories ({report.issues.length})</option>
          {(Object.keys(CATEGORY_LABELS) as SeoAuditCategory[]).map((cat) => (
            <option key={cat} value={cat}>
              {CATEGORY_LABELS[cat]} ({report.issues.filter((i) => i.category === cat).length})
            </option>
          ))}
        </select>
      </div>

      {/* Issues List */}
      <div className="bg-white border border-[#E5E0D8] divide-y divide-[#E5E0D8]">
        {filteredIssues.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-[#14532D] mx-auto" aria-hidden="true" />
            <p className="font-serif text-lg font-semibold text-[#141413]">No issues match this filter</p>
            <p className="text-xs text-[#57534E]">
              Checked {report.totalCheckedUrls} sitemap URLs and redirect rules at {report.auditedAt.slice(0, 19).replace('T', ' ')} UTC.
            </p>
          </div>
        ) : (
          filteredIssues.map((issue) => {
            const firstAffectedPath = issue.affectedUrl.split(',')[0].trim();
            const matchedArticle: Article | undefined =
              issue.entityType === 'article' && issue.entityId
                ? catalog.articles.find((a) => a.id === issue.entityId)
                : undefined;

            return (
              <div key={issue.id} className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        issue.severity === 'critical'
                          ? 'text-[#B91C1C]'
                          : issue.severity === 'warning'
                          ? 'text-[#B45309]'
                          : 'text-[#1E3A8A]'
                      }`}
                    >
                      {issue.severity === 'critical' ? (
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {issue.severity}
                    </span>
                    <span className="text-[#78716C]">·</span>
                    <span className="text-[#57534E]">{CATEGORY_LABELS[issue.category]}</span>
                    <span className="text-[#78716C]">·</span>
                    <span className="text-[#141413] break-all">{issue.affectedUrl}</span>
                  </div>
                  <h3 className="font-serif text-base font-semibold text-[#141413]">{issue.title}</h3>
                  <p className="text-xs text-[#44403C]">{issue.detail}</p>
                  <p className="text-xs text-[#14532D] font-medium">
                    Action: {issue.recommendation}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {matchedArticle ? (
                    <button
                      type="button"
                      onClick={() => onEditArticle(matchedArticle.id)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer"
                    >
                      Fix in Editor
                    </button>
                  ) : null}
                  {issue.entityType === 'category' ? (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('categories')}
                      className="px-3 py-1.5 text-xs font-semibold border border-[#141413] cursor-pointer"
                    >
                      Edit Category
                    </button>
                  ) : null}
                  {issue.entityType === 'redirect' ? (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('redirects')}
                      className="px-3 py-1.5 text-xs font-semibold border border-[#141413] cursor-pointer"
                    >
                      Inspect Redirects
                    </button>
                  ) : null}
                  {issue.entityType === 'site' ? (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('settings')}
                      className="px-3 py-1.5 text-xs font-semibold border border-[#141413] cursor-pointer"
                    >
                      Open SEO Settings
                    </button>
                  ) : null}
                  {firstAffectedPath.startsWith('/') && issue.entityType !== 'redirect' ? (
                    <AppLink
                      href={firstAffectedPath}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-[#D6CEBE] hover:border-[#141413]"
                    >
                      Inspect URL
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </AppLink>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
