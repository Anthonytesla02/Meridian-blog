import { useEffect, useState } from 'react';
import { useRouter } from '../lib/router';
import { normalizePathname } from '../lib/seo';
import type { SiteSettings } from '../types/publishing';

const CONSENT_STORAGE_KEY = 'meridian_analytics_consent';

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown> | unknown[]>;
    gtag?: (...args: unknown[]) => void;
  }
}

export function AnalyticsManager({ siteSettings }: { siteSettings?: SiteSettings }) {
  const { pathname, search } = useRouter();
  const cleanPath = normalizePathname(pathname);
  const isAdminRoute = cleanPath === '/admin' || cleanPath.startsWith('/admin/');

  const [consent, setConsent] = useState<'granted' | 'denied' | 'unset'>('unset');
  const [hydrated, setHydrated] = useState(false);

  const ga4Id =
    siteSettings?.ga4MeasurementId && /^G-[A-Z0-9]+$/.test(siteSettings.ga4MeasurementId)
      ? siteSettings.ga4MeasurementId
      : '';
  const gtmId =
    siteSettings?.gtmContainerId && /^GTM-[A-Z0-9]+$/.test(siteSettings.gtmContainerId)
      ? siteSettings.gtmContainerId
      : '';
  const hasAnalyticsConfigured = Boolean(ga4Id || gtmId);
  const consentRequired = siteSettings?.consentRequired ?? true;

  useEffect(() => {
    setHydrated(true);
    try {
      const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (saved === 'granted' || saved === 'denied') {
        setConsent(saved);
      }
    } catch {
      // Ignore storage failures in restricted browsers
    }
  }, []);

  const trackingAllowed = hasAnalyticsConfigured && (!consentRequired || consent === 'granted');

  useEffect(() => {
    if (!hydrated || isAdminRoute || !trackingAllowed) return;

    if (ga4Id && !document.getElementById('mr-ga4-script')) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer?.push(args);
      };
      window.gtag('js', new Date());
      window.gtag('config', ga4Id, { anonymize_ip: true });

      const script = document.createElement('script');
      script.id = 'mr-ga4-script';
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
      document.head.appendChild(script);
    }

    if (gtmId && !document.getElementById('mr-gtm-script')) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

      const script = document.createElement('script');
      script.id = 'mr-gtm-script';
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
      document.head.appendChild(script);
    }
  }, [hydrated, isAdminRoute, trackingAllowed, ga4Id, gtmId]);

  useEffect(() => {
    if (!hydrated || isAdminRoute || !trackingAllowed) return;
    const pagePath = `${pathname}${search || ''}`;
    if (ga4Id && typeof window.gtag === 'function') {
      window.gtag('config', ga4Id, { page_path: pagePath });
    }
    if (gtmId && Array.isArray(window.dataLayer)) {
      window.dataLayer.push({ event: 'virtual_pageview', page_path: pagePath });
    }
  }, [hydrated, isAdminRoute, trackingAllowed, ga4Id, gtmId, pathname, search]);

  const handleDecision = (choice: 'granted' | 'denied') => {
    setConsent(choice);
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
    } catch {
      // Ignore storage error
    }
  };

  if (!hydrated || isAdminRoute || !hasAnalyticsConfigured || !consentRequired || consent !== 'unset') {
    return null;
  }

  return (
    <aside
      role="dialog"
      aria-label="Analytics privacy consent"
      className="fixed bottom-0 inset-x-0 z-40 bg-[#141413] text-[#FBF9F5] border-t border-[#44403C] px-4 py-3"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <p className="text-[#E7E5E4] leading-snug max-w-3xl">
          {siteSettings?.consentBannerText ||
            'Meridian Review uses privacy-respecting analytics only with your consent.'}
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleDecision('denied')}
            className="px-3 py-1.5 border border-[#78716C] text-[#E7E5E4] hover:border-white cursor-pointer"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => handleDecision('granted')}
            className="px-3.5 py-1.5 bg-[#9A3412] text-white font-semibold hover:bg-[#7C2D12] cursor-pointer"
          >
            Accept Analytics
          </button>
        </div>
      </div>
    </aside>
  );
}
