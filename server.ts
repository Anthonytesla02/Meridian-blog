import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { fetchPublicCatalog } from './src/lib/firestorePublic';
import {
  buildRobotsTxt,
  buildXmlSitemap,
  matchRedirect,
  resolveBaseUrl,
} from './src/lib/seo';
import { runAiSeoAssist, type AiSeoAssistMode } from './src/lib/geminiServer';
import type { PublishingCatalog } from './src/types/publishing';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';
const PORT = 3000;
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// --- In-memory SSR Catalog Cache (30s TTL, immediately invalidated on admin edits) ---
let cachedCatalog: { data: PublishingCatalog; expiresAt: number } | null = null;
async function getCatalogCached(): Promise<PublishingCatalog> {
  const now = Date.now();
  if (cachedCatalog && cachedCatalog.expiresAt > now) {
    return cachedCatalog.data;
  }
  const fresh = await fetchPublicCatalog();
  cachedCatalog = { data: fresh, expiresAt: now + 30_000 };
  return fresh;
}

// --- Firebase ID Token Verification (using Google public X.509 certs, zero IAM required) ---
let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;
async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase token verification certificates');
  }
  const certs = (await resp.json()) as Record<string, string>;
  certCache = { certs, expiresAt: now + 3_600_000 };
  return certs;
}

async function verifyFirebaseAdminBearer(authHeader: string | undefined): Promise<{ uid: string; email: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing Bearer token');
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed JWT');

  const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    exp?: number;
    sub?: string;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) throw new Error('Invalid JWT header');
  const certs = await getGooglePublicCerts();
  const pem = certs[header.kid];
  if (!pem) throw new Error('Unknown signing key');

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  const validSig = verifier.verify(pem, Buffer.from(parts[2], 'base64url'));
  if (!validSig) throw new Error('Invalid token signature');

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== firebaseConfig.projectId) throw new Error('Invalid audience');
  if (payload.iss !== `https://securetoken.google.com/${firebaseConfig.projectId}`) {
    throw new Error('Invalid issuer');
  }
  if (!payload.exp || payload.exp < nowSec) throw new Error('Token expired');
  if (!payload.sub || !payload.email || payload.email_verified !== true) {
    throw new Error('Verified email required');
  }
  if (payload.email !== 'marywayo70@gmail.com') {
    throw new Error('Administrator privileges required');
  }

  return { uid: payload.sub, email: payload.email };
}

function getRequestBaseUrl(req: express.Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return resolveBaseUrl(process.env.APP_URL);
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
  return resolveBaseUrl(`${proto}://${host}`);
}

function detectImageExtension(buf: Buffer, mimeType: string): string | null {
  // Check magic bytes to avoid trusting client-supplied MIME or extension alone
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return '.webp';
  }
  if (buf.length >= 12 && buf.subarray(4, 12).toString('ascii') === 'ftypavif') {
    return '.avif';
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return '.jpg';
  }
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return '.png';
  }
  if (mimeType === 'image/webp' || mimeType === 'image/avif' || mimeType === 'image/jpeg' || mimeType === 'image/png') {
    return null;
  }
  return null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));

  // Static uploads with immutable caching & nosniff
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '365d',
      immutable: true,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Cache invalidation after admin writes
  app.post('/api/cache/invalidate', async (req, res) => {
    try {
      await verifyFirebaseAdminBearer(req.headers.authorization);
      cachedCatalog = null;
      res.json({ cleared: true });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Unauthorized' });
    }
  });

  // Authenticated featured image upload (supports WebP, AVIF, JPEG, PNG)
  app.post('/api/media/upload', async (req, res) => {
    try {
      await verifyFirebaseAdminBearer(req.headers.authorization);
      const { filename, mimeType, dataBase64 } = req.body as {
        filename?: string;
        mimeType?: string;
        dataBase64?: string;
      };
      if (!dataBase64 || typeof dataBase64 !== 'string') {
        res.status(400).json({ error: 'Missing image payload' });
        return;
      }
      const buf = Buffer.from(dataBase64, 'base64');
      if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'Image must be between 1 byte and 5 MB' });
        return;
      }
      const ext = detectImageExtension(buf, String(mimeType || ''));
      if (!ext) {
        res.status(400).json({ error: 'Unsupported or invalid image file signature (WebP, AVIF, JPEG, PNG only)' });
        return;
      }
      const safeStem = (filename || 'editorial-media')
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || 'media';
      const finalName = `${safeStem}-${Date.now()}${ext}`;
      const resolvedPath = path.resolve(UPLOADS_DIR, finalName);
      if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload path' });
        return;
      }
      fs.writeFileSync(resolvedPath, buf);
      res.json({ url: `/uploads/${finalName}`, sizeBytes: buf.length });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Upload unauthorized' });
    }
  });

  // Authenticated server-side Gemini AI SEO & Writing Assistant
  app.post('/api/ai/seo-assist', async (req, res) => {
    try {
      await verifyFirebaseAdminBearer(req.headers.authorization);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Unauthorized' });
      return;
    }

    try {
      const body = req.body as {
        mode?: AiSeoAssistMode;
        topicOrTitle?: string;
        excerpt?: string;
        contentHtml?: string;
        categoryName?: string;
        featuredImageCaption?: string;
        currentImageAlt?: string;
        existingArticles?: Array<{
          slug: string;
          title: string;
          categoryName: string;
          excerpt: string;
        }>;
      };

      const mode = body.mode;
      if (mode !== 'outline' && mode !== 'keywords' && mode !== 'optimize_seo') {
        res.status(400).json({ error: 'Invalid assistant mode. Expected outline, keywords, or optimize_seo.' });
        return;
      }
      if (!body.topicOrTitle || typeof body.topicOrTitle !== 'string' || body.topicOrTitle.trim().length < 3) {
        res.status(400).json({ error: 'Please provide an article topic or headline (at least 3 characters).' });
        return;
      }

      const result = await runAiSeoAssist({
        mode,
        topicOrTitle: body.topicOrTitle.trim().slice(0, 200),
        excerpt: typeof body.excerpt === 'string' ? body.excerpt.slice(0, 500) : '',
        contentHtml: typeof body.contentHtml === 'string' ? body.contentHtml.slice(0, 30000) : '',
        categoryName: typeof body.categoryName === 'string' ? body.categoryName.slice(0, 80) : '',
        featuredImageCaption:
          typeof body.featuredImageCaption === 'string' ? body.featuredImageCaption.slice(0, 300) : '',
        currentImageAlt: typeof body.currentImageAlt === 'string' ? body.currentImageAlt.slice(0, 240) : '',
        existingArticles: Array.isArray(body.existingArticles) ? body.existingArticles.slice(0, 30) : [],
      });

      res.json({ ok: true, mode, result });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI SEO Assistant request failed';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  // Dynamic robots.txt
  app.get('/robots.txt', (req, res) => {
    const baseUrl = getRequestBaseUrl(req);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildRobotsTxt(baseUrl));
  });

  // Dynamic XML Sitemap (updates whenever articles are published, updated, or deleted)
  app.get('/sitemap.xml', async (req, res) => {
    try {
      const baseUrl = getRequestBaseUrl(req);
      const catalog = await getCatalogCached();
      const xml = buildXmlSitemap(
        catalog.articles,
        catalog.categories,
        catalog.authors,
        baseUrl,
        new Date().toISOString(),
        catalog.seoConfig?.sitemapChangeFreq || 'weekly'
      );
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      res.send(xml);
    } catch {
      res.status(500).send('Unable to generate sitemap');
    }
  });

  let vite: Awaited<ReturnType<typeof import('vite')['createServer']>> | null = null;
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      '/assets',
      express.static(path.resolve(__dirname, 'dist/assets'), {
        maxAge: '365d',
        immutable: true,
      })
    );
    app.use(
      '/src/assets',
      express.static(path.resolve(__dirname, 'dist/src/assets'), {
        maxAge: '365d',
        immutable: true,
      })
    );
  }

  // SSR Catch-All Handler
  app.use('*', async (req, res, next) => {
    try {
      const url = req.originalUrl || '/';
      const reqPath = url.split('?')[0] || '/';

      // Trailing slash normalization to prevent duplicate indexable URLs
      if (reqPath.length > 1 && reqPath.endsWith('/')) {
        const querySuffix = url.includes('?') ? url.slice(url.indexOf('?')) : '';
        res.redirect(301, `${reqPath.slice(0, -1)}${querySuffix}`);
        return;
      }

      const catalog = await getCatalogCached();

      // Active SEO Redirect Rules (301/302)
      const redirectRule = matchRedirect(reqPath, catalog.redirects);
      if (redirectRule) {
        res.redirect(redirectRule.statusCode, redirectRule.targetPath);
        return;
      }

      const baseUrl = getRequestBaseUrl(req);
      let template: string;
      let renderFn: (
        url: string,
        catalog: PublishingCatalog,
        baseUrl: string
      ) => { html: string; headTags: string; statusCode: number; robotsHeader: string };

      if (!isProd && vite) {
        template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        template = await vite.transformIndexHtml(url, template);
        const mod = await vite.ssrLoadModule('/src/entry-server.tsx');
        renderFn = mod.render;
      } else {
        template = fs.readFileSync(path.resolve(__dirname, 'dist/index.html'), 'utf8');
        const mod = await import(path.resolve(__dirname, 'dist-ssr/entry-server.js'));
        renderFn = mod.render;
      }

      const { html, headTags, statusCode, robotsHeader } = renderFn(url, catalog, baseUrl);
      const safeCatalogJson = JSON.stringify(catalog).replace(/</g, '\\u003c');
      const safeBaseUrlJson = JSON.stringify(baseUrl).replace(/</g, '\\u003c');
      const stateScript = `<script>window.__INITIAL_CATALOG__=${safeCatalogJson};window.__INITIAL_BASE_URL__=${safeBaseUrlJson};</script>`;

      const fullHtml = template
        .replace('<!--SSR_HEAD-->', headTags)
        .replace('<!--SSR_OUTLET-->', html)
        .replace('<!--SSR_STATE-->', stateScript);

      if (reqPath.startsWith('/admin')) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
        res.setHeader('Cache-Control', 'no-store');
      } else {
        res.setHeader('X-Robots-Tag', robotsHeader);
        res.setHeader('Cache-Control', statusCode === 200 ? 'public, max-age=60, stale-while-revalidate=300' : 'no-store');
      }

      res.status(statusCode).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(fullHtml);
    } catch (err) {
      if (vite && err instanceof Error) {
        vite.ssrFixStacktrace(err);
      }
      next(err);
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian Review server listening on http://localhost:${PORT}`);
  });
}

startServer();
