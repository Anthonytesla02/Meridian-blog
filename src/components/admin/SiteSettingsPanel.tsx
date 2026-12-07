import React, { useState } from 'react';
import { saveSeoConfig, saveSiteSettings } from '../../lib/firestoreAdmin';
import type { Author, SeoConfig, SiteSettings } from '../../types/publishing';

interface SiteSettingsPanelProps {
  siteSettings: SiteSettings;
  seoConfig: SeoConfig;
  authors: Author[];
  onReload: () => Promise<void>;
}

export function SiteSettingsPanel({
  siteSettings,
  seoConfig,
  authors,
  onReload,
}: SiteSettingsPanelProps) {
  const [siteName, setSiteName] = useState(siteSettings.siteName);
  const [tagline, setTagline] = useState(siteSettings.tagline);
  const [publisherUrl, setPublisherUrl] = useState(siteSettings.publisherUrl);
  const [logoUrl, setLogoUrl] = useState(siteSettings.logoUrl);
  const [defaultAuthorId, setDefaultAuthorId] = useState(siteSettings.defaultAuthorId);
  const [postsPerPage, setPostsPerPage] = useState(String(siteSettings.postsPerPage));

  const [ga4MeasurementId, setGa4MeasurementId] = useState(siteSettings.ga4MeasurementId);
  const [gtmContainerId, setGtmContainerId] = useState(siteSettings.gtmContainerId);
  const [gscVerificationToken, setGscVerificationToken] = useState(siteSettings.gscVerificationToken);
  const [consentRequired, setConsentRequired] = useState(siteSettings.consentRequired);
  const [consentBannerText, setConsentBannerText] = useState(siteSettings.consentBannerText);

  const [titleTemplate, setTitleTemplate] = useState(seoConfig.titleTemplate);
  const [defaultTitle, setDefaultTitle] = useState(seoConfig.defaultTitle);
  const [defaultDescription, setDefaultDescription] = useState(seoConfig.defaultDescription);
  const [defaultOgImage, setDefaultOgImage] = useState(seoConfig.defaultOgImage);
  const [defaultRobots, setDefaultRobots] = useState(seoConfig.defaultRobots);
  const [twitterHandle, setTwitterHandle] = useState(seoConfig.twitterHandle);
  const [enableOrganizationSchema, setEnableOrganizationSchema] = useState(seoConfig.enableOrganizationSchema);
  const [enableWebsiteSchema, setEnableWebsiteSchema] = useState(seoConfig.enableWebsiteSchema);
  const [sitemapChangeFreq, setSitemapChangeFreq] = useState<SeoConfig['sitemapChangeFreq']>(
    seoConfig.sitemapChangeFreq
  );

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');

    try {
      await Promise.all([
        saveSiteSettings({
          siteName,
          tagline,
          publisherUrl,
          logoUrl,
          defaultAuthorId,
          postsPerPage: Number(postsPerPage) || 9,
          ga4MeasurementId,
          gtmContainerId,
          gscVerificationToken,
          consentRequired,
          consentBannerText,
        }),
        saveSeoConfig({
          titleTemplate,
          defaultTitle,
          defaultDescription,
          defaultOgImage,
          defaultRobots,
          twitterHandle,
          enableOrganizationSchema,
          enableWebsiteSchema,
          sitemapChangeFreq,
        }),
      ]);
      await onReload();
      setStatusMsg('Site settings, SEO defaults, and analytics integrations saved to Firestore.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-8">
      {errorMsg ? (
        <div role="alert" className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
          {errorMsg}
        </div>
      ) : null}
      {statusMsg ? (
        <div role="status" className="p-3.5 bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#14532D] font-medium">
          {statusMsg}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Site Settings & Analytics Integration */}
        <div className="bg-white border border-[#E5E0D8] p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-[#141413]">Site Settings &amp; Analytics</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Publication Name</label>
            <input
              type="text"
              required
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Editorial Tagline</label>
            <input
              type="text"
              required
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Publisher Canonical Origin</label>
              <input
                type="url"
                value={publisherUrl}
                onChange={(e) => setPublisherUrl(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Articles Per Page</label>
              <input
                type="number"
                min={3}
                max={50}
                value={postsPerPage}
                onChange={(e) => setPostsPerPage(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Default Author</label>
              <select
                value={defaultAuthorId}
                onChange={(e) => setDefaultAuthorId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#D6CEBE]"
              >
                {authors.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Organization Logo URL</label>
              <input
                type="text"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E0D8] space-y-3">
            <h3 className="font-serif text-base font-semibold text-[#141413]">
              Google Analytics 4, Tag Manager &amp; Search Console
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ga4-id" className="block text-xs font-medium mb-1">
                  GA4 Measurement ID
                </label>
                <input
                  id="ga4-id"
                  type="text"
                  value={ga4MeasurementId}
                  onChange={(e) => setGa4MeasurementId(e.target.value)}
                  placeholder="G-XXXXXXXXXX"
                  className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
                />
              </div>
              <div>
                <label htmlFor="gtm-id" className="block text-xs font-medium mb-1">
                  Google Tag Manager ID (optional)
                </label>
                <input
                  id="gtm-id"
                  type="text"
                  value={gtmContainerId}
                  onChange={(e) => setGtmContainerId(e.target.value)}
                  placeholder="GTM-XXXXXXX"
                  className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="gsc-token" className="block text-xs font-medium mb-1">
                Google Search Console Verification Meta Content
              </label>
              <input
                id="gsc-token"
                type="text"
                value={gscVerificationToken}
                onChange={(e) => setGscVerificationToken(e.target.value)}
                placeholder="Paste content token from Google Search Console HTML tag method"
                className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={consentRequired}
                onChange={(e) => setConsentRequired(e.target.checked)}
              />
              Require explicit visitor consent before loading GA4 / GTM tracking scripts
            </label>
            <div>
              <label className="block text-xs font-medium mb-1">Consent Notice Text</label>
              <textarea
                rows={2}
                value={consentBannerText}
                onChange={(e) => setConsentBannerText(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#D6CEBE]"
              />
            </div>
          </div>
        </div>

        {/* Global SEO Configuration */}
        <div className="bg-white border border-[#E5E0D8] p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-[#141413]">Global SEO Configuration</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Title Template</label>
            <input
              type="text"
              value={titleTemplate}
              onChange={(e) => setTitleTemplate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Homepage Default Title</label>
            <input
              type="text"
              value={defaultTitle}
              onChange={(e) => setDefaultTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Default Meta Description</label>
            <textarea
              rows={3}
              value={defaultDescription}
              onChange={(e) => setDefaultDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Default Open Graph Image URL</label>
            <input
              type="text"
              value={defaultOgImage}
              onChange={(e) => setDefaultOgImage(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Default Robots Directive</label>
              <input
                type="text"
                value={defaultRobots}
                onChange={(e) => setDefaultRobots(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">X / Twitter Handle</label>
              <input
                type="text"
                value={twitterHandle}
                onChange={(e) => setTwitterHandle(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Sitemap Article Change Frequency</label>
            <select
              value={sitemapChangeFreq}
              onChange={(e) => setSitemapChangeFreq(e.target.value as SeoConfig['sitemapChangeFreq'])}
              className="w-full px-3 py-2 text-xs border border-[#D6CEBE]"
            >
              <option value="hourly">hourly</option>
              <option value="daily">daily</option>
              <option value="weekly">weekly</option>
              <option value="monthly">monthly</option>
            </select>
          </div>
          <div className="space-y-2 pt-2">
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={enableOrganizationSchema}
                onChange={(e) => setEnableOrganizationSchema(e.target.checked)}
              />
              Emit Organization JSON-LD Schema across public pages
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={enableWebsiteSchema}
                onChange={(e) => setEnableWebsiteSchema(e.target.checked)}
              />
              Emit WebSite SearchAction JSON-LD Schema on Homepage
            </label>
          </div>

          <div className="pt-4 border-t border-[#E5E0D8]">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer"
            >
              {saving ? 'Saving Configuration...' : 'Save Site & SEO Settings'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
