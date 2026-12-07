import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { PublishingCatalog } from '../types/publishing';
import { resolveBaseUrl, resolvePageSeoMeta } from './seo';

interface RouterContextValue {
  currentUrl: string;
  pathname: string;
  search: string;
  baseUrl: string;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue>({
  currentUrl: '/',
  pathname: '/',
  search: '',
  baseUrl: 'http://localhost:3000',
  navigate: () => {},
});

export function parseUrlParts(url: string): { pathname: string; search: string } {
  const idx = url.indexOf('?');
  if (idx === -1) {
    return { pathname: url || '/', search: '' };
  }
  return {
    pathname: url.slice(0, idx) || '/',
    search: url.slice(idx),
  };
}

export function RouterProvider({
  initialUrl,
  initialBaseUrl = 'http://localhost:3000',
  catalog,
  children,
}: {
  initialUrl: string;
  initialBaseUrl?: string;
  catalog: PublishingCatalog;
  children: React.ReactNode;
}) {
  const [currentUrl, setCurrentUrl] = useState<string>(initialUrl || '/');

  useEffect(() => {
    const onPopState = () => {
      setCurrentUrl(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const baseUrl = resolveBaseUrl(window.location.origin);
    const { meta } = resolvePageSeoMeta(currentUrl, catalog, baseUrl);
    document.title = meta.title;

    const updateMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    updateMeta('meta[name="description"]', 'name', 'description', meta.description);
    updateMeta('meta[name="robots"]', 'name', 'robots', meta.robots);
    updateMeta('meta[property="og:title"]', 'property', 'og:title', meta.title);
    updateMeta('meta[property="og:description"]', 'property', 'og:description', meta.description);
    updateMeta('meta[property="og:url"]', 'property', 'og:url', meta.canonicalUrl);
    updateMeta('meta[name="twitter:title"]', 'name', 'twitter:title', meta.title);
    updateMeta('meta[name="twitter:description"]', 'name', 'twitter:description', meta.description);
    if (meta.gscVerificationToken) {
      updateMeta(
        'meta[name="google-site-verification"]',
        'name',
        'google-site-verification',
        meta.gscVerificationToken
      );
    }

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', meta.canonicalUrl);
  }, [currentUrl, catalog]);

  const navigate = useCallback((to: string) => {
    if (typeof window === 'undefined') return;
    if (to.startsWith('http://') || to.startsWith('https://')) {
      window.location.assign(to);
      return;
    }
    if (to === window.location.pathname + window.location.search) return;
    window.history.pushState({}, '', to);
    setCurrentUrl(to);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const { pathname, search } = parseUrlParts(currentUrl);

  return (
    <RouterContext.Provider value={{ currentUrl, pathname, search, baseUrl: initialBaseUrl, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  return useContext(RouterContext);
}

export function AppLink({
  href,
  className,
  children,
  onClick,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const { navigate } = useRouter();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onClick) onClick(e);
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0 ||
      href.startsWith('http://') ||
      href.startsWith('https://') ||
      href.startsWith('mailto:') ||
      href.startsWith('#')
    ) {
      return;
    }
    e.preventDefault();
    navigate(href);
  };

  return (
    <a href={href} onClick={handleClick} className={className} {...rest}>
      {children}
    </a>
  );
}
