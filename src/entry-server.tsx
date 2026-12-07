import { renderToString } from 'react-dom/server';
import App from './App';
import { renderHeadTagsHtml, resolvePageSeoMeta } from './lib/seo';
import type { PublishingCatalog } from './types/publishing';

export interface SsrRenderResult {
  html: string;
  headTags: string;
  statusCode: number;
  robotsHeader: string;
}

export function render(url: string, catalog: PublishingCatalog, baseUrl: string): SsrRenderResult {
  const { meta, statusCode } = resolvePageSeoMeta(url, catalog, baseUrl);
  const headTags = renderHeadTagsHtml(meta);
  const html = renderToString(<App initialUrl={url} initialBaseUrl={baseUrl} initialCatalog={catalog} />);
  return {
    html,
    headTags,
    statusCode,
    robotsHeader: meta.robots,
  };
}
