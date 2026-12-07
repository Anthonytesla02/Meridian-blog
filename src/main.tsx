import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App';
import { testFirestoreConnection } from './lib/firebase';
import { SEED_CATALOG } from './lib/seedData';
import type { PublishingCatalog } from './types/publishing';
import './index.css';

declare global {
  interface Window {
    __INITIAL_CATALOG__?: PublishingCatalog;
    __INITIAL_BASE_URL__?: string;
  }
}

testFirestoreConnection();

const rootElement = document.getElementById('root')!;
const initialUrl = window.location.pathname + window.location.search;
const initialCatalog = window.__INITIAL_CATALOG__ || SEED_CATALOG;
const initialBaseUrl = window.__INITIAL_BASE_URL__ || window.location.origin;

if (rootElement.hasChildNodes() && !rootElement.innerHTML.includes('<!--SSR_OUTLET-->')) {
  hydrateRoot(
    rootElement,
    <App initialUrl={initialUrl} initialBaseUrl={initialBaseUrl} initialCatalog={initialCatalog} />
  );
} else {
  createRoot(rootElement).render(
    <App initialUrl={initialUrl} initialBaseUrl={initialBaseUrl} initialCatalog={initialCatalog} />
  );
}
