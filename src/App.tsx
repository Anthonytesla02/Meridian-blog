import React, { Suspense, useEffect, useState } from 'react';
import { AnalyticsManager } from './components/AnalyticsManager';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader } from './components/SiteHeader';
import { fetchPublicCatalog } from './lib/firestorePublic';
import { RouterProvider, useRouter } from './lib/router';
import { normalizePathname } from './lib/seo';
import { SEED_CATALOG } from './lib/seedData';
import { ArticlePage } from './pages/ArticlePage';
import { AuthorPage } from './pages/AuthorPage';
import { CategoryPage } from './pages/CategoryPage';
import { HomePage } from './pages/HomePage';
import {
  AboutPage,
  ContactPage,
  EditorialPolicyPage,
  NotFoundPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/InstitutionalPages';
import { SearchPage } from './pages/SearchPage';
import type { PublishingCatalog } from './types/publishing';

const LazyAdminPage = React.lazy(() => import('./pages/AdminPage'));

function RouteView({ catalog }: { catalog: PublishingCatalog }) {
  const { pathname } = useRouter();
  const cleanPath = normalizePathname(pathname);
  const [clientMounted, setClientMounted] = useState(false);

  useEffect(() => {
    setClientMounted(true);
  }, []);

  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
    if (!clientMounted) {
      return (
        <main className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
          <p className="text-sm text-[#57534E]">Loading Editorial Admin Studio...</p>
        </main>
      );
    }
    return (
      <Suspense
        fallback={
          <main className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
            <p className="text-sm text-[#57534E]">Loading Editorial Admin Studio...</p>
          </main>
        }
      >
        <LazyAdminPage />
      </Suspense>
    );
  }

  let pageNode: React.ReactNode;

  if (cleanPath === '/') {
    pageNode = <HomePage catalog={catalog} />;
  } else if (cleanPath.startsWith('/category/')) {
    const slug = cleanPath.replace('/category/', '');
    pageNode = <CategoryPage slug={slug} catalog={catalog} />;
  } else if (cleanPath.startsWith('/articles/')) {
    const slug = cleanPath.replace('/articles/', '');
    pageNode = <ArticlePage slug={slug} catalog={catalog} />;
  } else if (cleanPath.startsWith('/author/')) {
    const slug = cleanPath.replace('/author/', '');
    pageNode = <AuthorPage slug={slug} catalog={catalog} />;
  } else if (cleanPath === '/search') {
    pageNode = <SearchPage catalog={catalog} />;
  } else if (cleanPath === '/about') {
    pageNode = <AboutPage catalog={catalog} />;
  } else if (cleanPath === '/contact') {
    pageNode = <ContactPage />;
  } else if (cleanPath === '/editorial-policy') {
    pageNode = <EditorialPolicyPage />;
  } else if (cleanPath === '/privacy-policy') {
    pageNode = <PrivacyPolicyPage />;
  } else if (cleanPath === '/terms') {
    pageNode = <TermsPage />;
  } else {
    pageNode = <NotFoundPage requestedPath={cleanPath} catalog={catalog} />;
  }

  return (
    <>
      <SiteHeader />
      {pageNode}
      <SiteFooter />
    </>
  );
}

export default function App({
  initialUrl = '/',
  initialBaseUrl = 'http://localhost:3000',
  initialCatalog = SEED_CATALOG,
}: {
  initialUrl?: string;
  initialBaseUrl?: string;
  initialCatalog?: PublishingCatalog;
}) {
  const [catalog, setCatalog] = useState<PublishingCatalog>(initialCatalog);

  useEffect(() => {
    let mounted = true;
    fetchPublicCatalog()
      .then((fresh) => {
        if (mounted) setCatalog(fresh);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <ErrorBoundary>
      <RouterProvider initialUrl={initialUrl} initialBaseUrl={initialBaseUrl} catalog={catalog}>
        <RouteView catalog={catalog} />
        <AnalyticsManager siteSettings={catalog.siteSettings} />
      </RouterProvider>
    </ErrorBoundary>
  );
}
