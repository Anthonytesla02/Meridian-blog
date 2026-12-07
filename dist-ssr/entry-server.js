import { renderToString } from "react-dom/server";
import React, { Suspense, createContext, useCallback, useContext, useEffect, useState } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { ArrowRight, Check, ChevronRight, Link2, Mail, Menu, Search, Share2, X } from "lucide-react";
import { Timestamp, collection, doc, getDoc, getDocs, getFirestore, limit, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { getApp, getApps, initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from "firebase/auth";
// src/lib/sanitize.ts
var ALLOWED_TAGS = /* @__PURE__ */ new Set([
	"p",
	"h2",
	"h3",
	"h4",
	"strong",
	"b",
	"em",
	"i",
	"blockquote",
	"ul",
	"ol",
	"li",
	"a",
	"img",
	"figure",
	"figcaption",
	"code",
	"pre",
	"hr",
	"br"
]);
function isSafeHttpOrRelativeUrl(url) {
	const trimmed = (url || "").trim();
	if (!trimmed) return false;
	if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
	try {
		const parsed = new URL(trimmed);
		return parsed.protocol === "https:" || parsed.protocol === "http:";
	} catch {
		return false;
	}
}
function escapeHtml(str) {
	return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
/**
* Pure TypeScript isomorphic HTML allowlist sanitizer.
* Removes script/style/iframe/object blocks, inline event handlers,
* and unsafe URL schemes while preserving structured editorial markup.
*/
function sanitizeEditorialHtml(rawHtml) {
	if (!rawHtml) return "";
	let cleaned = rawHtml.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "").replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "").replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "").replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, "").replace(/<embed\b[^>]*>/gi, "");
	cleaned = cleaned.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (match, rawTagName, rawAttrs) => {
		const tag = rawTagName.toLowerCase();
		if (!ALLOWED_TAGS.has(tag)) return "";
		if (match.startsWith("</")) return `</${tag}>`;
		if (tag === "br" || tag === "hr") return `<${tag} />`;
		if (tag === "a") {
			const hrefMatch = rawAttrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
			const rawHref = hrefMatch ? hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? "" : "";
			const safeHref = isSafeHttpOrRelativeUrl(rawHref) ? rawHref.trim() : "#";
			return safeHref.startsWith("http://") || safeHref.startsWith("https://") ? `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">` : `<a href="${escapeHtml(safeHref)}">`;
		}
		if (tag === "img") {
			const srcMatch = rawAttrs.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
			const altMatch = rawAttrs.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
			const rawSrc = srcMatch ? srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? "" : "";
			if (!isSafeHttpOrRelativeUrl(rawSrc)) return "";
			const alt = altMatch ? altMatch[1] ?? altMatch[2] ?? "" : "";
			return `<img src="${escapeHtml(rawSrc.trim())}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" />`;
		}
		return `<${tag}>`;
	});
	return cleaned.trim();
}
function stripHtmlToText(html) {
	return (html || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}
// src/lib/seo.ts
var SITE_NAME = "Meridian Review";
var DEFAULT_OG_IMAGE = "/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg";
function buildSlug(input) {
	return (input || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
}
function calculateReadingTime(html) {
	const words = stripHtmlToText(html).split(/\s+/).filter(Boolean).length;
	return Math.max(1, Math.round(words / 220));
}
function isArticlePubliclyVisible(article, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
	if (article.status === "published") return true;
	if (article.status === "scheduled" && article.scheduledFor) return article.scheduledFor <= nowIso;
	return false;
}
function normalizePathname(pathname) {
	const clean = (pathname || "/").split("?")[0].split("#")[0] || "/";
	if (clean.length > 1 && clean.endsWith("/")) return clean.slice(0, -1);
	return clean;
}
function buildOrganizationJsonLd(baseUrl, siteSettings, seoConfig) {
	const logoRel = siteSettings?.logoUrl || "/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg";
	const logoAbs = logoRel.startsWith("http") ? logoRel : `${baseUrl}${logoRel}`;
	return {
		"@context": "https://schema.org",
		"@type": "Organization",
		name: siteSettings?.siteName || "Meridian Review",
		url: baseUrl,
		description: seoConfig?.defaultDescription || "Reporting and structural analysis on semiconductors, clean energy grids, urban transit, and digital civic infrastructure.",
		logo: {
			"@type": "ImageObject",
			url: logoAbs
		},
		sameAs: ["https://x.com/meridianreview", "https://www.linkedin.com/company/meridian-review"]
	};
}
function buildWebsiteJsonLd(baseUrl, siteSettings) {
	return {
		"@context": "https://schema.org",
		"@type": "WebSite",
		name: siteSettings?.siteName || "Meridian Review",
		url: baseUrl,
		potentialAction: {
			"@type": "SearchAction",
			target: `${baseUrl}/search?q={search_term_string}`,
			"query-input": "required name=search_term_string"
		}
	};
}
function buildBreadcrumbJsonLd(items, baseUrl) {
	return {
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: items.map((item, idx) => ({
			"@type": "ListItem",
			position: idx + 1,
			name: item.name,
			item: `${baseUrl}${item.path}`
		}))
	};
}
function buildArticleJsonLd(article, author, baseUrl, siteSettings) {
	const imageUrl = article.featuredImageUrl.startsWith("http") ? article.featuredImageUrl : `${baseUrl}${article.featuredImageUrl}`;
	const logoRel = siteSettings?.logoUrl || "/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg";
	const logoAbs = logoRel.startsWith("http") ? logoRel : `${baseUrl}${logoRel}`;
	return {
		"@context": "https://schema.org",
		"@type": "NewsArticle",
		headline: article.seoTitle || article.title,
		description: article.seoDescription || article.excerpt,
		image: [imageUrl],
		datePublished: article.publishedAt || article.createdAt,
		dateModified: article.updatedAt,
		mainEntityOfPage: {
			"@type": "WebPage",
			"@id": article.canonicalUrl || `${baseUrl}/articles/${article.slug}`
		},
		author: {
			"@type": "Person",
			name: author?.name || article.authorName,
			url: `${baseUrl}/author/${author?.slug || article.authorSlug}`
		},
		publisher: {
			"@type": "Organization",
			name: siteSettings?.siteName || "Meridian Review",
			logo: {
				"@type": "ImageObject",
				url: logoAbs
			}
		},
		articleSection: article.categoryName
	};
}
function resolveBaseUrl(origin) {
	return (origin || process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}
function resolvePageSeoMeta(urlPath, catalog, baseUrl) {
	const pathname = normalizePathname(urlPath.split("?")[0] || "/");
	const queryString = urlPath.includes("?") ? urlPath.slice(urlPath.indexOf("?")) : "";
	const searchParams = new URLSearchParams(queryString);
	const siteSettings = catalog.siteSettings;
	const seoConfig = catalog.seoConfig;
	const siteName = siteSettings?.siteName || "Meridian Review";
	const defaultDesc = seoConfig?.defaultDescription || "Reporting and structural analysis on semiconductors, clean energy grids, urban transit, and digital civic infrastructure.";
	const defaultOgRel = seoConfig?.defaultOgImage || "/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg";
	const defaultOgAbs = defaultOgRel.startsWith("http") ? defaultOgRel : `${baseUrl}${defaultOgRel}`;
	const defaultRobots = seoConfig?.defaultRobots || "index, follow, max-image-preview:large";
	const gscVerificationToken = siteSettings?.gscVerificationToken && /^[a-zA-Z0-9_-]+$/.test(siteSettings.gscVerificationToken) ? siteSettings.gscVerificationToken : void 0;
	if (pathname === "/") {
		const homeJsonLd = [];
		if (seoConfig?.enableOrganizationSchema !== false) homeJsonLd.push(buildOrganizationJsonLd(baseUrl, siteSettings, seoConfig));
		if (seoConfig?.enableWebsiteSchema !== false) homeJsonLd.push(buildWebsiteJsonLd(baseUrl, siteSettings));
		return {
			statusCode: 200,
			meta: {
				title: seoConfig?.defaultTitle || `${siteName} – ${siteSettings?.tagline || "Independent Journalism on Technology, Policy & Civic Systems"}`,
				description: defaultDesc,
				canonicalUrl: `${baseUrl}/`,
				robots: defaultRobots,
				ogType: "website",
				ogImage: defaultOgAbs,
				ogImageAlt: `${siteName} lead editorial feature`,
				gscVerificationToken,
				jsonLd: homeJsonLd
			}
		};
	}
	if (pathname.startsWith("/category/")) {
		const slug = pathname.replace("/category/", "");
		const category = catalog.categories.find((c) => c.slug === slug);
		if (!category) return notFoundMeta(pathname, baseUrl, siteName);
		const pageNum = Math.max(1, Number(searchParams.get("page") || "1") || 1);
		const canonical = pageNum > 1 ? `${baseUrl}/category/${category.slug}?page=${pageNum}` : `${baseUrl}/category/${category.slug}`;
		return {
			statusCode: 200,
			meta: {
				title: `${category.seoTitle || category.name} – ${siteName}`,
				description: category.seoDescription || category.description,
				canonicalUrl: canonical,
				robots: defaultRobots,
				ogType: "website",
				ogImage: defaultOgAbs,
				ogImageAlt: `${category.name} coverage at ${siteName}`,
				gscVerificationToken,
				jsonLd: [buildOrganizationJsonLd(baseUrl, siteSettings, seoConfig), buildBreadcrumbJsonLd([{
					name: "Home",
					path: "/"
				}, {
					name: category.name,
					path: `/category/${category.slug}`
				}], baseUrl)]
			}
		};
	}
	if (pathname.startsWith("/articles/")) {
		const slug = pathname.replace("/articles/", "");
		const article = catalog.articles.find((a) => a.slug === slug && isArticlePubliclyVisible(a));
		if (!article) return notFoundMeta(pathname, baseUrl, siteName);
		const author = catalog.authors.find((au) => au.id === article.authorId || au.slug === article.authorSlug);
		const canonicalUrl = article.canonicalUrl && article.canonicalUrl.startsWith("http") ? article.canonicalUrl : `${baseUrl}/articles/${article.slug}`;
		const ogImage = article.featuredImageUrl.startsWith("http") ? article.featuredImageUrl : `${baseUrl}${article.featuredImageUrl || defaultOgRel}`;
		return {
			statusCode: 200,
			meta: {
				title: `${article.seoTitle || article.title} – ${siteName}`,
				description: article.seoDescription || article.excerpt,
				canonicalUrl,
				robots: article.noIndex ? "noindex, nofollow" : defaultRobots,
				ogType: "article",
				ogImage,
				ogImageAlt: article.featuredImageAlt || article.title,
				publishedTime: article.publishedAt || article.createdAt,
				modifiedTime: article.updatedAt,
				authorName: article.authorName,
				sectionName: article.categoryName,
				gscVerificationToken,
				jsonLd: [buildArticleJsonLd(article, author, baseUrl, siteSettings), buildBreadcrumbJsonLd([
					{
						name: "Home",
						path: "/"
					},
					{
						name: article.categoryName,
						path: `/category/${article.categorySlug}`
					},
					{
						name: article.title,
						path: `/articles/${article.slug}`
					}
				], baseUrl)]
			}
		};
	}
	if (pathname.startsWith("/author/")) {
		const slug = pathname.replace("/author/", "");
		const author = catalog.authors.find((a) => a.slug === slug);
		if (!author) return notFoundMeta(pathname, baseUrl, siteName);
		const ogImage = author.avatarUrl.startsWith("http") ? author.avatarUrl : `${baseUrl}${author.avatarUrl}`;
		return {
			statusCode: 200,
			meta: {
				title: `${author.name}, ${author.role} – ${siteName}`,
				description: author.bio.slice(0, 158),
				canonicalUrl: `${baseUrl}/author/${author.slug}`,
				robots: "index, follow",
				ogType: "profile",
				ogImage,
				ogImageAlt: author.avatarAlt || author.name,
				gscVerificationToken,
				jsonLd: [{
					"@context": "https://schema.org",
					"@type": "Person",
					name: author.name,
					jobTitle: author.role,
					description: author.bio,
					url: `${baseUrl}/author/${author.slug}`
				}, buildBreadcrumbJsonLd([{
					name: "Home",
					path: "/"
				}, {
					name: author.name,
					path: `/author/${author.slug}`
				}], baseUrl)]
			}
		};
	}
	if (pathname === "/search") {
		const q = searchParams.get("q")?.trim() || "";
		return {
			statusCode: 200,
			meta: {
				title: q ? `Search results for "${q}" – ${siteName}` : `Search the Archive – ${siteName}`,
				description: `Search investigative reporting, policy briefs, and technology dispatches across ${siteName}.`,
				canonicalUrl: `${baseUrl}/search`,
				robots: q ? "noindex, follow" : "index, follow",
				ogType: "website",
				ogImage: defaultOgAbs,
				ogImageAlt: `${siteName} archive search`,
				gscVerificationToken,
				jsonLd: [buildBreadcrumbJsonLd([{
					name: "Home",
					path: "/"
				}, {
					name: "Search",
					path: "/search"
				}], baseUrl)]
			}
		};
	}
	const staticPages = {
		"/about": {
			title: `About ${siteName} – Editorial Mission & Newsroom`,
			description: `Learn about ${siteName}'s independent reporting standards, newsroom masthead, and public-interest coverage.`
		},
		"/contact": {
			title: `Contact the Newsroom – ${siteName}`,
			description: `Reach ${siteName} editors for story tips, corrections, syndication inquiries, and newsletter support.`
		},
		"/editorial-policy": {
			title: `Editorial Policy & Corrections Standards – ${siteName}`,
			description: `Read ${siteName}'s strict standards on source verification, editorial independence, conflicts of interest, and corrections.`
		},
		"/privacy-policy": {
			title: `Privacy Policy – ${siteName}`,
			description: `How ${siteName} collects, protects, and limits reader data across newsletter subscriptions and editorial inquiries.`
		},
		"/terms": {
			title: `Terms and Conditions – ${siteName}`,
			description: `Terms of access, copyright licensing, and acceptable use governing ${siteName}.`
		}
	};
	if (staticPages[pathname]) {
		const info = staticPages[pathname];
		return {
			statusCode: 200,
			meta: {
				title: info.title,
				description: info.description,
				canonicalUrl: `${baseUrl}${pathname}`,
				robots: "index, follow",
				ogType: "website",
				ogImage: defaultOgAbs,
				ogImageAlt: siteName,
				gscVerificationToken,
				jsonLd: [buildOrganizationJsonLd(baseUrl, siteSettings, seoConfig), buildBreadcrumbJsonLd([{
					name: "Home",
					path: "/"
				}, {
					name: info.title.split("–")[0].trim(),
					path: pathname
				}], baseUrl)]
			}
		};
	}
	if (pathname === "/admin" || pathname.startsWith("/admin/")) return {
		statusCode: 200,
		meta: {
			title: `Editorial Admin Studio – ${siteName}`,
			description: `Private editorial management console for ${siteName}.`,
			canonicalUrl: `${baseUrl}/admin`,
			robots: "noindex, nofollow, noarchive",
			ogType: "website",
			ogImage: defaultOgAbs,
			ogImageAlt: `${siteName} Admin`,
			jsonLd: []
		}
	};
	return notFoundMeta(pathname, baseUrl, siteName);
}
function notFoundMeta(pathname, baseUrl, siteName = SITE_NAME) {
	return {
		statusCode: 404,
		meta: {
			title: `Page Not Found (404) – ${siteName}`,
			description: `The requested page at ${pathname} could not be found on ${siteName}.`,
			canonicalUrl: `${baseUrl}${pathname}`,
			robots: "noindex, follow",
			ogType: "website",
			ogImage: `${baseUrl}${DEFAULT_OG_IMAGE}`,
			ogImageAlt: siteName,
			jsonLd: []
		}
	};
}
function renderHeadTagsHtml(meta) {
	const jsonLdScripts = meta.jsonLd.map((schema) => `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}<\/script>`).join("\n    ");
	const articleTags = meta.ogType === "article" ? [
		meta.publishedTime ? `<meta property="article:published_time" content="${escapeHtml(meta.publishedTime)}" />` : "",
		meta.modifiedTime ? `<meta property="article:modified_time" content="${escapeHtml(meta.modifiedTime)}" />` : "",
		meta.sectionName ? `<meta property="article:section" content="${escapeHtml(meta.sectionName)}" />` : "",
		meta.authorName ? `<meta property="article:author" content="${escapeHtml(meta.authorName)}" />` : ""
	].filter(Boolean).join("\n    ") : "";
	const gscTag = meta.gscVerificationToken && /^[a-zA-Z0-9_-]+$/.test(meta.gscVerificationToken) ? `<meta name="google-site-verification" content="${escapeHtml(meta.gscVerificationToken)}" />` : "";
	return [
		`<title>${escapeHtml(meta.title)}</title>`,
		`<meta name="description" content="${escapeHtml(meta.description)}" />`,
		`<meta name="robots" content="${escapeHtml(meta.robots)}" />`,
		gscTag,
		`<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`,
		`<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
		`<meta property="og:type" content="${escapeHtml(meta.ogType)}" />`,
		`<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
		`<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
		`<meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />`,
		`<meta property="og:image" content="${escapeHtml(meta.ogImage)}" />`,
		`<meta property="og:image:alt" content="${escapeHtml(meta.ogImageAlt)}" />`,
		articleTags,
		`<meta name="twitter:card" content="summary_large_image" />`,
		`<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
		`<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
		`<meta name="twitter:image" content="${escapeHtml(meta.ogImage)}" />`,
		jsonLdScripts
	].filter(Boolean).join("\n    ");
}
function escapeXml(str) {
	return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function buildXmlSitemap(articles, categories, authors, baseUrl, nowIso = (/* @__PURE__ */ new Date()).toISOString(), defaultChangeFreq = "weekly") {
	const urls = [
		{
			loc: `${baseUrl}/`,
			lastmod: nowIso.slice(0, 10),
			changefreq: "daily",
			priority: "1.0"
		},
		{
			loc: `${baseUrl}/about`,
			changefreq: "monthly",
			priority: "0.5"
		},
		{
			loc: `${baseUrl}/contact`,
			changefreq: "monthly",
			priority: "0.5"
		},
		{
			loc: `${baseUrl}/editorial-policy`,
			changefreq: "monthly",
			priority: "0.5"
		},
		{
			loc: `${baseUrl}/privacy-policy`,
			changefreq: "yearly",
			priority: "0.3"
		},
		{
			loc: `${baseUrl}/terms`,
			changefreq: "yearly",
			priority: "0.3"
		}
	];
	for (const cat of categories) urls.push({
		loc: `${baseUrl}/category/${cat.slug}`,
		lastmod: (cat.updatedAt || nowIso).slice(0, 10),
		changefreq: "daily",
		priority: "0.8"
	});
	for (const author of authors) urls.push({
		loc: `${baseUrl}/author/${author.slug}`,
		lastmod: (author.updatedAt || nowIso).slice(0, 10),
		changefreq: "weekly",
		priority: "0.6"
	});
	for (const article of articles) {
		if (!isArticlePubliclyVisible(article, nowIso) || article.noIndex) continue;
		const loc = article.canonicalUrl && article.canonicalUrl.startsWith("http") ? article.canonicalUrl : `${baseUrl}/articles/${article.slug}`;
		urls.push({
			loc,
			lastmod: (article.updatedAt || article.publishedAt || nowIso).slice(0, 10),
			changefreq: defaultChangeFreq,
			priority: article.featured ? "0.9" : "0.8"
		});
	}
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((entry) => {
		const lastmodTag = entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : "";
		return `  <url><loc>${escapeXml(entry.loc)}</loc>${lastmodTag}<changefreq>${escapeXml(entry.changefreq)}</changefreq><priority>${entry.priority}</priority></url>`;
	}).join("\n")}\n</urlset>\n`;
}
// src/lib/router.tsx
var RouterContext = createContext({
	currentUrl: "/",
	pathname: "/",
	search: "",
	baseUrl: "http://localhost:3000",
	navigate: () => {}
});
function parseUrlParts(url) {
	const idx = url.indexOf("?");
	if (idx === -1) return {
		pathname: url || "/",
		search: ""
	};
	return {
		pathname: url.slice(0, idx) || "/",
		search: url.slice(idx)
	};
}
function RouterProvider({ initialUrl, initialBaseUrl = "http://localhost:3000", catalog, children }) {
	const [currentUrl, setCurrentUrl] = useState(initialUrl || "/");
	useEffect(() => {
		const onPopState = () => {
			setCurrentUrl(window.location.pathname + window.location.search);
		};
		window.addEventListener("popstate", onPopState);
		return () => window.removeEventListener("popstate", onPopState);
	}, []);
	useEffect(() => {
		if (typeof document === "undefined") return;
		const baseUrl = resolveBaseUrl(window.location.origin);
		const { meta } = resolvePageSeoMeta(currentUrl, catalog, baseUrl);
		document.title = meta.title;
		const updateMeta = (selector, attr, key, content) => {
			let el = document.head.querySelector(selector);
			if (!el) {
				el = document.createElement("meta");
				el.setAttribute(attr, key);
				document.head.appendChild(el);
			}
			el.setAttribute("content", content);
		};
		updateMeta("meta[name=\"description\"]", "name", "description", meta.description);
		updateMeta("meta[name=\"robots\"]", "name", "robots", meta.robots);
		updateMeta("meta[property=\"og:title\"]", "property", "og:title", meta.title);
		updateMeta("meta[property=\"og:description\"]", "property", "og:description", meta.description);
		updateMeta("meta[property=\"og:url\"]", "property", "og:url", meta.canonicalUrl);
		updateMeta("meta[name=\"twitter:title\"]", "name", "twitter:title", meta.title);
		updateMeta("meta[name=\"twitter:description\"]", "name", "twitter:description", meta.description);
		if (meta.gscVerificationToken) updateMeta("meta[name=\"google-site-verification\"]", "name", "google-site-verification", meta.gscVerificationToken);
		let canonical = document.head.querySelector("link[rel=\"canonical\"]");
		if (!canonical) {
			canonical = document.createElement("link");
			canonical.setAttribute("rel", "canonical");
			document.head.appendChild(canonical);
		}
		canonical.setAttribute("href", meta.canonicalUrl);
	}, [currentUrl, catalog]);
	const navigate = useCallback((to) => {
		if (typeof window === "undefined") return;
		if (to.startsWith("http://") || to.startsWith("https://")) {
			window.location.assign(to);
			return;
		}
		if (to === window.location.pathname + window.location.search) return;
		window.history.pushState({}, "", to);
		setCurrentUrl(to);
		window.scrollTo({
			top: 0,
			behavior: "auto"
		});
	}, []);
	const { pathname, search } = parseUrlParts(currentUrl);
	return /* @__PURE__ */ jsx(RouterContext.Provider, {
		value: {
			currentUrl,
			pathname,
			search,
			baseUrl: initialBaseUrl,
			navigate
		},
		children
	});
}
function useRouter() {
	return useContext(RouterContext);
}
function AppLink({ href, className, children, onClick, ...rest }) {
	const { navigate } = useRouter();
	const handleClick = (e) => {
		if (onClick) onClick(e);
		if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || href.startsWith("http://") || href.startsWith("https://") || href.startsWith("mailto:") || href.startsWith("#")) return;
		e.preventDefault();
		navigate(href);
	};
	return /* @__PURE__ */ jsx("a", {
		href,
		onClick: handleClick,
		className,
		...rest,
		children
	});
}
// src/components/AnalyticsManager.tsx
var CONSENT_STORAGE_KEY = "meridian_analytics_consent";
function AnalyticsManager({ siteSettings }) {
	const { pathname, search } = useRouter();
	const cleanPath = normalizePathname(pathname);
	const isAdminRoute = cleanPath === "/admin" || cleanPath.startsWith("/admin/");
	const [consent, setConsent] = useState("unset");
	const [hydrated, setHydrated] = useState(false);
	const ga4Id = siteSettings?.ga4MeasurementId && /^G-[A-Z0-9]+$/.test(siteSettings.ga4MeasurementId) ? siteSettings.ga4MeasurementId : "";
	const gtmId = siteSettings?.gtmContainerId && /^GTM-[A-Z0-9]+$/.test(siteSettings.gtmContainerId) ? siteSettings.gtmContainerId : "";
	const hasAnalyticsConfigured = Boolean(ga4Id || gtmId);
	const consentRequired = siteSettings?.consentRequired ?? true;
	useEffect(() => {
		setHydrated(true);
		try {
			const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
			if (saved === "granted" || saved === "denied") setConsent(saved);
		} catch {}
	}, []);
	const trackingAllowed = hasAnalyticsConfigured && (!consentRequired || consent === "granted");
	useEffect(() => {
		if (!hydrated || isAdminRoute || !trackingAllowed) return;
		if (ga4Id && !document.getElementById("mr-ga4-script")) {
			window.dataLayer = window.dataLayer || [];
			window.gtag = function gtag(...args) {
				window.dataLayer?.push(args);
			};
			window.gtag("js", /* @__PURE__ */ new Date());
			window.gtag("config", ga4Id, { anonymize_ip: true });
			const script = document.createElement("script");
			script.id = "mr-ga4-script";
			script.async = true;
			script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
			document.head.appendChild(script);
		}
		if (gtmId && !document.getElementById("mr-gtm-script")) {
			window.dataLayer = window.dataLayer || [];
			window.dataLayer.push({
				"gtm.start": Date.now(),
				event: "gtm.js"
			});
			const script = document.createElement("script");
			script.id = "mr-gtm-script";
			script.async = true;
			script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
			document.head.appendChild(script);
		}
	}, [
		hydrated,
		isAdminRoute,
		trackingAllowed,
		ga4Id,
		gtmId
	]);
	useEffect(() => {
		if (!hydrated || isAdminRoute || !trackingAllowed) return;
		const pagePath = `${pathname}${search || ""}`;
		if (ga4Id && typeof window.gtag === "function") window.gtag("config", ga4Id, { page_path: pagePath });
		if (gtmId && Array.isArray(window.dataLayer)) window.dataLayer.push({
			event: "virtual_pageview",
			page_path: pagePath
		});
	}, [
		hydrated,
		isAdminRoute,
		trackingAllowed,
		ga4Id,
		gtmId,
		pathname,
		search
	]);
	const handleDecision = (choice) => {
		setConsent(choice);
		try {
			window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
		} catch {}
	};
	if (!hydrated || isAdminRoute || !hasAnalyticsConfigured || !consentRequired || consent !== "unset") return null;
	return /* @__PURE__ */ jsx("aside", {
		role: "dialog",
		"aria-label": "Analytics privacy consent",
		className: "fixed bottom-0 inset-x-0 z-40 bg-[#141413] text-[#FBF9F5] border-t border-[#44403C] px-4 py-3",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs",
			children: [/* @__PURE__ */ jsx("p", {
				className: "text-[#E7E5E4] leading-snug max-w-3xl",
				children: siteSettings?.consentBannerText || "Meridian Review uses privacy-respecting analytics only with your consent."
			}), /* @__PURE__ */ jsxs("div", {
				className: "flex items-center gap-2 shrink-0",
				children: [/* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: () => handleDecision("denied"),
					className: "px-3 py-1.5 border border-[#78716C] text-[#E7E5E4] hover:border-white cursor-pointer",
					children: "Decline"
				}), /* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: () => handleDecision("granted"),
					className: "px-3.5 py-1.5 bg-[#9A3412] text-white font-semibold hover:bg-[#7C2D12] cursor-pointer",
					children: "Accept Analytics"
				})]
			})]
		})
	});
}
// src/components/ErrorBoundary.tsx
var ErrorBoundary = class extends React.Component {
	constructor(props) {
		super(props);
		this.state = {
			hasError: false,
			errorMessage: ""
		};
	}
	static getDerivedStateFromError(error) {
		return {
			hasError: true,
			errorMessage: error.message || "An unexpected rendering error occurred."
		};
	}
	render() {
		if (this.state.hasError) return /* @__PURE__ */ jsx("div", {
			className: "min-h-screen bg-[#FBF9F5] text-[#141413] flex items-center justify-center px-6 py-16",
			children: /* @__PURE__ */ jsxs("div", {
				className: "max-w-lg w-full border border-[#E5E0D8] bg-white p-8",
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "text-xs uppercase tracking-widest text-[#9A3412] mb-2",
						children: "System Notice"
					}),
					/* @__PURE__ */ jsx("h1", {
						className: "font-serif text-2xl font-semibold mb-3",
						children: "Unable to load this section"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-sm text-[#57534E] leading-relaxed mb-6",
						children: "A data or permission issue interrupted rendering. Reload the page or return to the homepage."
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "flex items-center gap-4",
						children: [/* @__PURE__ */ jsx("a", {
							href: "/",
							className: "px-4 py-2 text-sm font-medium bg-[#141413] text-white hover:bg-[#292524] transition-colors",
							children: "Return Home"
						}), /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => window.location.reload(),
							className: "px-4 py-2 text-sm font-medium border border-[#D6CEBE] text-[#141413] hover:bg-[#F5F2EC] transition-colors",
							children: "Reload"
						})]
					})
				]
			})
		});
		return this.props.children;
	}
};
// src/components/SiteFooter.tsx
function SiteFooter() {
	const year = (/* @__PURE__ */ new Date()).getFullYear();
	return /* @__PURE__ */ jsxs("footer", {
		className: "bg-[#141413] text-[#E7E5E4] py-14 px-4 sm:px-6 mt-16",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-[#292524]",
			children: [
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("p", {
					className: "font-serif text-xl font-semibold text-white mb-3",
					children: SITE_NAME
				}), /* @__PURE__ */ jsx("p", {
					className: "text-sm text-[#A8A29E] leading-relaxed",
					children: "Independent reporting and structural analysis on technology, industrial policy, climate engineering, and civic institutions."
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h3", {
					className: "text-xs uppercase tracking-widest text-[#A8A29E] font-medium mb-4",
					children: "Sections"
				}), /* @__PURE__ */ jsxs("ul", {
					className: "space-y-2.5 text-sm",
					children: [
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/category/technology",
							className: "hover:text-white transition-colors",
							children: "Technology"
						}) }),
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/category/policy",
							className: "hover:text-white transition-colors",
							children: "Policy"
						}) }),
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/category/climate",
							className: "hover:text-white transition-colors",
							children: "Climate"
						}) }),
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/category/culture",
							className: "hover:text-white transition-colors",
							children: "Culture"
						}) }),
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/search",
							className: "hover:text-white transition-colors",
							children: "Archive Search"
						}) })
					]
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h3", {
					className: "text-xs uppercase tracking-widest text-[#A8A29E] font-medium mb-4",
					children: "Newsroom"
				}), /* @__PURE__ */ jsxs("ul", {
					className: "space-y-2.5 text-sm",
					children: [
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/about",
							className: "hover:text-white transition-colors",
							children: "About Us"
						}) }),
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/contact",
							className: "hover:text-white transition-colors",
							children: "Contact & Tips"
						}) }),
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/editorial-policy",
							className: "hover:text-white transition-colors",
							children: "Editorial Policy"
						}) }),
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/author/elena-rostova",
							className: "hover:text-white transition-colors",
							children: "Masthead & Authors"
						}) })
					]
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h3", {
					className: "text-xs uppercase tracking-widest text-[#A8A29E] font-medium mb-4",
					children: "Governance"
				}), /* @__PURE__ */ jsxs("ul", {
					className: "space-y-2.5 text-sm",
					children: [
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/privacy-policy",
							className: "hover:text-white transition-colors",
							children: "Privacy Policy"
						}) }),
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/terms",
							className: "hover:text-white transition-colors",
							children: "Terms & Conditions"
						}) }),
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx("a", {
							href: "/sitemap.xml",
							className: "hover:text-white transition-colors",
							children: "XML Sitemap"
						}) }),
						/* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsx(AppLink, {
							href: "/admin",
							className: "hover:text-white transition-colors",
							children: "Editorial Desk (Admin)"
						}) })
					]
				})] })
			]
		}), /* @__PURE__ */ jsxs("div", {
			className: "max-w-6xl mx-auto pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A8A29E]",
			children: [/* @__PURE__ */ jsxs("p", { children: [
				"© ",
				year,
				" ",
				SITE_NAME,
				". Published independently."
			] }), /* @__PURE__ */ jsx("p", { children: "Verified facts, transparent corrections, and accessible civic records." })]
		})]
	});
}
// src/components/SiteHeader.tsx
var NAV_LINKS = [
	{
		label: "Technology",
		href: "/category/technology"
	},
	{
		label: "Policy",
		href: "/category/policy"
	},
	{
		label: "Climate",
		href: "/category/climate"
	},
	{
		label: "Culture",
		href: "/category/culture"
	},
	{
		label: "Search",
		href: "/search"
	}
];
function SiteHeader() {
	const { pathname, navigate } = useRouter();
	const [mobileOpen, setMobileOpen] = useState(false);
	const handleSubscribeClick = () => {
		setMobileOpen(false);
		const el = typeof document !== "undefined" ? document.getElementById("newsletter") : null;
		if (el) {
			el.scrollIntoView({ behavior: "smooth" });
			document.getElementById("newsletter-email")?.focus();
		} else navigate("/contact");
	};
	return /* @__PURE__ */ jsxs("header", {
		className: "sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E5E0D8]",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8",
			children: [
				/* @__PURE__ */ jsx(AppLink, {
					href: "/",
					className: "font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0",
					children: SITE_NAME
				}),
				/* @__PURE__ */ jsx("nav", {
					"aria-label": "Primary navigation",
					className: "hidden md:flex items-center gap-6 text-sm font-medium text-[#44403C]",
					children: NAV_LINKS.map((link) => {
						const active = pathname === link.href;
						return /* @__PURE__ */ jsx(AppLink, {
							href: link.href,
							"aria-current": active ? "page" : void 0,
							className: `whitespace-nowrap shrink-0 underline-offset-4 transition-colors ${active ? "text-[#9A3412] underline decoration-[#9A3412]" : "hover:text-[#141413] hover:underline decoration-[#D6CEBE]"}`,
							children: link.label
						}, link.href);
					})
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "flex items-center gap-3 shrink-0",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: handleSubscribeClick,
						className: "hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold tracking-wide bg-[#141413] text-white hover:bg-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer",
						children: "Subscribe"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: () => setMobileOpen((prev) => !prev),
						"aria-expanded": mobileOpen,
						"aria-label": mobileOpen ? "Close navigation menu" : "Open navigation menu",
						className: "md:hidden inline-flex items-center justify-center w-11 h-11 text-[#141413] border border-[#E5E0D8] bg-white hover:bg-[#F5F1E9] cursor-pointer",
						children: mobileOpen ? /* @__PURE__ */ jsx(X, {
							className: "w-5 h-5",
							"aria-hidden": "true"
						}) : /* @__PURE__ */ jsx(Menu, {
							className: "w-5 h-5",
							"aria-hidden": "true"
						})
					})]
				})
			]
		}), mobileOpen ? /* @__PURE__ */ jsxs("nav", {
			"aria-label": "Mobile navigation",
			className: "md:hidden border-t border-[#E5E0D8] bg-[#FBF9F5] px-4 py-4 space-y-1",
			children: [NAV_LINKS.map((link) => /* @__PURE__ */ jsx(AppLink, {
				href: link.href,
				onClick: () => setMobileOpen(false),
				className: "block py-2.5 px-2 text-sm font-medium text-[#141413] hover:text-[#9A3412]",
				children: link.label
			}, link.href)), /* @__PURE__ */ jsx("div", {
				className: "pt-2 border-t border-[#E5E0D8]",
				children: /* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: handleSubscribeClick,
					className: "w-full py-2.5 px-4 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] transition-colors cursor-pointer",
					children: "Subscribe"
				})
			})]
		}) : null]
	});
}
var firebase_applet_config_default = {
	projectId: "gen-lang-client-0832777123",
	appId: "1:1060650909944:web:bb33d79c78c2f4ffdabb0d",
	apiKey: "AIzaSyA1cOF-quLnTIfc_kyS_mHl8HVti3tQlVo",
	authDomain: "gen-lang-client-0832777123.firebaseapp.com",
	firestoreDatabaseId: "ai-studio-9c880177-b50a-408d-8c69-d76fa9b325d0",
	storageBucket: "gen-lang-client-0832777123.firebasestorage.app",
	messagingSenderId: "1060650909944",
	measurementId: "",
	oAuthClientId: "1060650909944-kg5mo17d0l3f6rm2nb392osvrr7aprtj.apps.googleusercontent.com",
	recaptchaSiteKey: ""
};
// src/lib/firebase.ts
var OperationType = /* @__PURE__ */ function(OperationType) {
	OperationType["CREATE"] = "create";
	OperationType["UPDATE"] = "update";
	OperationType["DELETE"] = "delete";
	OperationType["LIST"] = "list";
	OperationType["GET"] = "get";
	OperationType["WRITE"] = "write";
	return OperationType;
}({});
var app = getApps().length ? getApp() : initializeApp(firebase_applet_config_default);
var db = firebase_applet_config_default.firestoreDatabaseId ? getFirestore(app, firebase_applet_config_default.firestoreDatabaseId) : getFirestore(app);
var browserAuth = null;
function getClientAuth() {
	if (!browserAuth) browserAuth = getAuth(app);
	return browserAuth;
}
function handleFirestoreError(error, operationType, path) {
	const currentUser = typeof window !== "undefined" ? getClientAuth().currentUser : null;
	const errInfo = {
		error: error instanceof Error ? error.message : String(error),
		authInfo: {
			userId: currentUser?.uid ?? null,
			email: currentUser?.email ?? null,
			emailVerified: currentUser?.emailVerified ?? null,
			isAnonymous: currentUser?.isAnonymous ?? null,
			tenantId: currentUser?.tenantId ?? null,
			providerInfo: currentUser?.providerData?.map((provider) => ({
				providerId: provider.providerId,
				email: provider.email
			})) || []
		},
		operationType,
		path
	};
	console.error("Firestore Error: ", JSON.stringify(errInfo));
	throw new Error(JSON.stringify(errInfo));
}
async function signInWithGoogleAdmin() {
	const authInstance = getClientAuth();
	const provider = new GoogleAuthProvider();
	provider.setCustomParameters({ prompt: "select_account" });
	await signInWithPopup(authInstance, provider);
}
async function signOutAdmin() {
	const authInstance = getClientAuth();
	await signOut(authInstance);
}
// src/lib/seedData.ts
var SEED_NOW = "2026-12-05T09:00:00.000Z";
var SEED_CATEGORIES = [
	{
		id: "cat-technology",
		name: "Technology",
		slug: "technology",
		description: "Reporting on semiconductor supply chains, open computing standards, and critical digital infrastructure.",
		seoTitle: "Technology & Compute Systems",
		seoDescription: "In-depth journalism on European silicon fabs, open-source infrastructure, and hardware sovereignty.",
		sortOrder: 1,
		createdAt: SEED_NOW,
		updatedAt: SEED_NOW
	},
	{
		id: "cat-policy",
		name: "Policy",
		slug: "policy",
		description: "Analysis of industrial regulation, public procurement reform, and cross-border governance.",
		seoTitle: "Civic & Industrial Policy",
		seoDescription: "Structural reporting on energy regulation, municipal finance, and digital public procurement.",
		sortOrder: 2,
		createdAt: SEED_NOW,
		updatedAt: SEED_NOW
	},
	{
		id: "cat-climate",
		name: "Climate",
		slug: "climate",
		description: "Field dispatches on grid-scale energy storage, transmission corridors, and industrial decarbonization.",
		seoTitle: "Climate & Grid Engineering",
		seoDescription: "Evidence-led coverage of long-duration energy storage, high-voltage grids, and clean industrial heat.",
		sortOrder: 3,
		createdAt: SEED_NOW,
		updatedAt: SEED_NOW
	},
	{
		id: "cat-culture",
		name: "Culture",
		slug: "culture",
		description: "Essays on civic architecture, public archives, urban mobility, and the preservation of shared knowledge.",
		seoTitle: "Urban Culture & Civic Design",
		seoDescription: "Essays and criticism examining public libraries, municipal transit design, and architectural heritage.",
		sortOrder: 4,
		createdAt: SEED_NOW,
		updatedAt: SEED_NOW
	}
];
var SEED_TAGS = [
	{
		id: "tag-semiconductors",
		name: "Semiconductors",
		slug: "semiconductors",
		description: "Lithography, fabs, and chip packaging.",
		createdAt: SEED_NOW,
		updatedAt: SEED_NOW
	},
	{
		id: "tag-grid-storage",
		name: "Grid Storage",
		slug: "grid-storage",
		description: "Thermal and chemical long-duration storage.",
		createdAt: SEED_NOW,
		updatedAt: SEED_NOW
	},
	{
		id: "tag-urban-rail",
		name: "Urban Rail",
		slug: "urban-rail",
		description: "Tramways, commuter rail, and municipal transit.",
		createdAt: SEED_NOW,
		updatedAt: SEED_NOW
	},
	{
		id: "tag-open-archives",
		name: "Open Archives",
		slug: "open-archives",
		description: "Civic libraries and digital preservation.",
		createdAt: SEED_NOW,
		updatedAt: SEED_NOW
	},
	{
		id: "tag-industrial-policy",
		name: "Industrial Policy",
		slug: "industrial-policy",
		description: "Public capital and supply-chain resilience.",
		createdAt: SEED_NOW,
		updatedAt: SEED_NOW
	},
	{
		id: "tag-civic-tech",
		name: "Civic Tech",
		slug: "civic-tech",
		description: "Digital public infrastructure and open records.",
		createdAt: SEED_NOW,
		updatedAt: SEED_NOW
	}
];
var SEED_AUTHORS = [{
	id: "author-elena-rostova",
	name: "Elena Rostova",
	slug: "elena-rostova",
	role: "Editor-in-Chief",
	bio: "Elena Rostova covers European semiconductor manufacturing, public capital allocation, and industrial resilience. Previously a technology correspondent in Zurich and Brussels, she founded Meridian Review to bring technical rigor to civic journalism.",
	avatarUrl: "/src/assets/images/author_elena_rostova_1796664437195.jpg",
	avatarAlt: "Portrait of Elena Rostova, Editor-in-Chief at Meridian Review",
	expertise: "Semiconductors, Industrial Policy, Cleanroom Supply Chains",
	socialX: "https://x.com/elenarostova",
	socialLinkedin: "https://www.linkedin.com/in/elena-rostova",
	createdAt: SEED_NOW,
	updatedAt: SEED_NOW
}, {
	id: "author-marcus-vance",
	name: "Marcus Vance",
	slug: "marcus-vance",
	role: "Senior Infrastructure Correspondent",
	bio: "Marcus Vance reports on long-duration grid storage, metropolitan rail networks, and municipal climate adaptation across Northern Europe. His work examines how zoning, procurement, and engineering constraints shape public infrastructure.",
	avatarUrl: "/src/assets/images/author_marcus_vance_1796664438115.jpg",
	avatarAlt: "Portrait of Marcus Vance, Senior Infrastructure Correspondent",
	expertise: "Energy Grids, Urban Transit, Civic Architecture",
	socialX: "https://x.com/marcusvance",
	socialLinkedin: "https://www.linkedin.com/in/marcus-vance",
	createdAt: SEED_NOW,
	updatedAt: SEED_NOW
}];
var SEED_ARTICLES = [
	{
		id: "art-sovereign-silicon-roadmap",
		title: "Inside Europe’s Quiet Bet on Specialized Foundry Silicon",
		slug: "europe-sovereign-silicon-roadmap",
		excerpt: "Rather than chasing sub-2nm smartphone processors, European cleanrooms are quietly locking down automotive power electronics, photonics, and industrial sensor capacity.",
		contentHtml: `
      <p>Along the Elbe river corridor outside Dresden, steel framing for two new cleanroom bays rises above a cluster of mid-century research institutes. Inside the existing fabrication lines, engineers are not racing to shrink smartphone logic below two nanometers. Instead, they are calibrating wafer lines for silicon carbide power modules, integrated photonics, and radiation-hardened industrial controllers.</p>
      <h2>Why Legacy and Specialty Nodes Define Real Resilience</h2>
      <p>Public debates over semiconductor sovereignty frequently fixate on leading-edge consumer silicon. Yet factory shutdowns across European automotive and grid-equipment manufacturers over the past five years were overwhelmingly triggered by shortages of 28-nanometer to 130-nanometer microcontrollers and analog power regulators.</p>
      <blockquote>"Resilience in hardware is measured by the narrowest bottleneck in a bill of materials, not the smallest transistor gate on a flagship phone."</blockquote>
      <p>Procurement audits reviewed by Meridian Review show that industrial buyers are shifting from spot-market purchasing to ten-year capacity reservation agreements—an arrangement that aligns closely with our <a href="/articles/thermal-storage-nordic-grids">reporting on grid-scale capital cycles</a>.</p>
      <h3>Packaging and Metrology Bottlenecks</h3>
      <p>Even when wafer fabrication stays onshore, advanced testing and heterogeneous packaging frequently cross three continents before final assembly. New consortium grants now tie public co-investment directly to localizing wafer-level testing and optical metrology equipment inside the same regional cluster.</p>
      <ul>
        <li>Power-management ICs account for over 60% of industrial lead-time delays.</li>
        <li>Shared pilot lines reduce qualification costs for university photonics spinouts by 45%.</li>
        <li>Water-reclamation loops in Dresden fabs now recycle 78% of ultrapure rinse water.</li>
      </ul>
      <p>Whether those investments survive the next budget cycle depends on sustained demand from rail electrification, grid inverters, and industrial robotics rather than short-term subsidy headlines.</p>
    `,
		status: "published",
		featured: true,
		categorySlug: "technology",
		categoryName: "Technology",
		tagSlugs: ["semiconductors", "industrial-policy"],
		authorId: "author-elena-rostova",
		authorName: "Elena Rostova",
		authorSlug: "elena-rostova",
		featuredImageUrl: "/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg",
		featuredImageAlt: "Engineers inspecting silicon wafer lithography equipment inside a sunlit cleanroom",
		featuredImageCaption: "Cleanroom metrology bay at a European specialty foundry pilot line.",
		seoTitle: "Inside Europe’s Specialized Silicon Foundry Strategy",
		seoDescription: "How European semiconductor fabs are prioritizing specialty power electronics, photonics, and industrial microcontrollers over consumer nodes.",
		noIndex: false,
		internalLinks: ["thermal-storage-nordic-grids", "municipal-tram-procurement-reform"],
		readingTimeMinutes: 6,
		publishedAt: "2026-12-04T08:00:00.000Z",
		createdByUid: "seed-system",
		createdAt: "2026-12-04T08:00:00.000Z",
		updatedAt: "2026-12-05T10:30:00.000Z"
	},
	{
		id: "art-thermal-storage-nordic-grids",
		title: "When Concrete and Sand Outperform Lithium on the Industrial Grid",
		slug: "thermal-storage-nordic-grids",
		excerpt: "Long-duration thermal reservoirs are replacing peaker gas boilers in Nordic district heating networks—at a fraction of electrochemical battery costs.",
		contentHtml: `
      <p>At dusk along Norway’s western fjord coast, an unassuming corten-steel enclosure hums quietly beside a regional substation. Inside its insulated core, crushed volcanic stone heated to 650 degrees Celsius stores surplus wind generation for up to ninety hours without chemical degradation.</p>
      <h2>Matching Storage Physics to End-Use Demand</h2>
      <p>Lithium-iron-phosphate batteries excel at four-hour grid balancing and millisecond frequency response. However, nearly half of European industrial and municipal energy consumption arrives not as electricity, but as medium-grade process heat and district hot water.</p>
      <p>Converting cheap overnight wind power directly into stored thermal energy bypasses the expensive round-trip efficiency penalties of reconverting heat back into electricity—a distinction that grid planners discussed in our <a href="/articles/europe-sovereign-silicon-roadmap">power-electronics dispatch</a>.</p>
      <h3>Interconnection Queues and Tariff Design</h3>
      <p>The primary obstacle facing thermal storage developers is rarely thermodynamics; it is grid tariff structure. When industrial storage operators are billed identical peak-demand network charges as uninterruptible factories, absorbing curtailed wind power becomes uneconomic.</p>
      <ul>
        <li>Capital cost per thermal kilowatt-hour sits roughly 70% below utility lithium installations.</li>
        <li>Dynamic curtailment tariffs in three Nordic municipalities unlocked 420 MW of flexible load.</li>
      </ul>
    `,
		status: "published",
		featured: true,
		categorySlug: "climate",
		categoryName: "Climate",
		tagSlugs: ["grid-storage", "industrial-policy"],
		authorId: "author-marcus-vance",
		authorName: "Marcus Vance",
		authorSlug: "marcus-vance",
		featuredImageUrl: "/src/assets/images/feature_grid_storage_1796664437063.jpg",
		featuredImageAlt: "Corten steel and concrete thermal energy storage facility at dusk on a coastal headland",
		featuredImageCaption: "Modular thermal storage plant adjacent to a coastal wind transmission corridor.",
		seoTitle: "Thermal Energy Storage Outpaces Lithium for Industrial Heat",
		seoDescription: "Long-duration thermal reservoirs cut district heating emissions and absorb curtailed wind power across Northern Europe.",
		noIndex: false,
		internalLinks: ["europe-sovereign-silicon-roadmap"],
		readingTimeMinutes: 5,
		publishedAt: "2026-12-02T07:30:00.000Z",
		createdByUid: "seed-system",
		createdAt: "2026-12-02T07:30:00.000Z",
		updatedAt: "2026-12-03T11:15:00.000Z"
	},
	{
		id: "art-municipal-tram-procurement",
		title: "Why European Mid-Sized Cities Build Light Rail at One-Third the Cost",
		slug: "municipal-tram-procurement-reform",
		excerpt: "Standardized rolling stock, in-house engineering teams, and utility-relocation compacts explain why tram extensions stay on budget across Central Europe.",
		contentHtml: `
      <p>In Prague’s Smichov district, a new 2.8-kilometer tram extension opened fourteen weeks ahead of schedule without a single bespoke station canopy or proprietary signaling vendor. Across Central Europe, mid-sized transit authorities are quietly proving that urban rail expansion does not require billion-euro megaproject budgets.</p>
      <h2>In-House Technical Capacity Versus Outsourcing</h2>
      <p>Comparative contract audits across twelve European transit agencies reveal a clear pattern: cities that retain permanent civil and electrical engineers inside municipal transport authorities pay 55% less per track-kilometer than municipalities that outsource specification writing to external consultancies.</p>
      <blockquote>"When a city loses the ability to evaluate a contractor’s rebar schedule internally, change orders become a permanent business model."</blockquote>
      <p>Standardized low-floor tram platforms, joint multi-city rolling-stock tenders, and dedicated traffic-signal priority loops deliver subway-grade reliability at surface-street capital costs.</p>
    `,
		status: "published",
		featured: true,
		categorySlug: "policy",
		categoryName: "Policy",
		tagSlugs: ["urban-rail", "civic-tech"],
		authorId: "author-marcus-vance",
		authorName: "Marcus Vance",
		authorSlug: "marcus-vance",
		featuredImageUrl: "/src/assets/images/feature_urban_transit_1796664437668.jpg",
		featuredImageAlt: "Sleek contemporary European tram gliding down a stone avenue in morning mist",
		featuredImageCaption: "Dedicated surface right-of-way along a mixed-use European boulevard.",
		seoTitle: "How Mid-Sized Cities Build Light Rail at Lower Cost",
		seoDescription: "Contract audits reveal how standardized rolling stock and in-house municipal engineers keep European tramway expansions on budget.",
		noIndex: false,
		internalLinks: ["civic-archives-digital-permanence"],
		readingTimeMinutes: 5,
		publishedAt: "2026-11-28T09:00:00.000Z",
		createdByUid: "seed-system",
		createdAt: "2026-11-28T09:00:00.000Z",
		updatedAt: "2026-11-29T14:20:00.000Z"
	},
	{
		id: "art-civic-archives-digital-permanence",
		title: "The Quiet Fragility of Born-Digital Public Records",
		slug: "civic-archives-digital-permanence",
		excerpt: "Municipalities spent two decades moving zoning maps, council minutes, and environmental permits online. Now archivists face link rot and proprietary file decay.",
		contentHtml: `
      <p>Walk into the main reading room of a modern civic library and the physical collection remains legible after two hundred years. Ask the municipal clerk for a planning variance filed in 2009, however, and you are often handed a broken portal URL or an encrypted proprietary CAD attachment no current workstation can open.</p>
      <h2>Open Formats as Civic Memory</h2>
      <p>Digital preservationists warn that without statutory archival mandates requiring open, unencumbered file formats—such as PDF/A, GeoJSON, and plain-text XML manifests—an entire generation of local governance records risks vanishing silently during routine software migrations.</p>
      <p>Several regional archives have begun pairing automated checksum verification with public mirror repositories, mirroring the transparency principles outlined in our <a href="/editorial-policy">editorial verification standards</a>.</p>
    `,
		status: "published",
		featured: false,
		categorySlug: "culture",
		categoryName: "Culture",
		tagSlugs: ["open-archives", "civic-tech"],
		authorId: "author-elena-rostova",
		authorName: "Elena Rostova",
		authorSlug: "elena-rostova",
		featuredImageUrl: "/src/assets/images/feature_civic_archives_1796664437178.jpg",
		featuredImageAlt: "Sunlit concrete and oak reading room inside a contemporary public library and archive",
		featuredImageCaption: "Public reading room housing both physical folios and regional digital archive terminals.",
		seoTitle: "The Fragility of Born-Digital Civic Archives",
		seoDescription: "Why municipalities are adopting open file formats and public mirror repositories to prevent digital record loss.",
		noIndex: false,
		internalLinks: ["municipal-tram-procurement-reform"],
		readingTimeMinutes: 4,
		publishedAt: "2026-11-24T10:00:00.000Z",
		createdByUid: "seed-system",
		createdAt: "2026-11-24T10:00:00.000Z",
		updatedAt: "2026-11-25T09:10:00.000Z"
	},
	{
		id: "art-public-procurement-software",
		title: "Why Public-Sector Software Tenders Still Favor Incumbent Integrators",
		slug: "public-procurement-software-tenders",
		excerpt: "Multi-year waterfall specifications lock out agile engineering teams before a single line of code is evaluated—and how modular tender pilots are breaking the cycle.",
		contentHtml: `
      <p>Every year, European ministries award billions of euros in digital service contracts structured around 400-page functional specifications written years before deployment. By the time a winning vendor delivers the first staging environment, both underlying policy rules and web standards have shifted.</p>
      <h2>Modular Lots and Open Source Reference Code</h2>
      <p>In cities piloting agile procurement frameworks, agencies split monolithic systems into small, independently tested API lots—requiring every deliverable to pass automated accessibility, latency, and security benchmarks before final invoicing.</p>
      <p>Early results show shorter delivery cycles and 40% higher participation from small domestic engineering studios.</p>
    `,
		status: "published",
		featured: false,
		categorySlug: "policy",
		categoryName: "Policy",
		tagSlugs: ["civic-tech", "industrial-policy"],
		authorId: "author-elena-rostova",
		authorName: "Elena Rostova",
		authorSlug: "elena-rostova",
		featuredImageUrl: "/src/assets/images/feature_civic_archives_1796664437178.jpg",
		featuredImageAlt: "Civic reading room representing public institutional reform",
		featuredImageCaption: "Open procurement standards are reshaping municipal technology teams.",
		seoTitle: "Reforming Public-Sector Software Procurement",
		seoDescription: "How modular tenders and automated technical benchmarks help governments escape legacy IT vendor lock-in.",
		noIndex: false,
		internalLinks: ["civic-archives-digital-permanence"],
		readingTimeMinutes: 4,
		publishedAt: "2026-11-18T08:15:00.000Z",
		createdByUid: "seed-system",
		createdAt: "2026-11-18T08:15:00.000Z",
		updatedAt: "2026-11-19T12:00:00.000Z"
	},
	{
		id: "art-subsea-hvdc-interconnectors",
		title: "Mapping the Subsea Cable Bottleneck Beneath the North Sea",
		slug: "subsea-hvdc-interconnectors-north-sea",
		excerpt: "High-voltage direct-current cables are the circulatory system of offshore wind—yet only a handful of specialized laying vessels exist worldwide.",
		contentHtml: `
      <p>Generating gigawatts of offshore wind power in the North Sea solves only half the decarbonization equation. Moving that electricity across national borders requires extruded high-voltage direct-current (HVDC) subsea cables and converter stations whose order books now stretch past 2031.</p>
      <h2>Supply-Chain Discipline at Sea</h2>
      <p>Transmission operators have begun pooling multi-year cable orders across borders, trading bespoke voltage specifications for standardized 525-kilovolt designs that factories can run continuously without retooling.</p>
    `,
		status: "published",
		featured: false,
		categorySlug: "climate",
		categoryName: "Climate",
		tagSlugs: ["grid-storage", "semiconductors"],
		authorId: "author-marcus-vance",
		authorName: "Marcus Vance",
		authorSlug: "marcus-vance",
		featuredImageUrl: "/src/assets/images/feature_grid_storage_1796664437063.jpg",
		featuredImageAlt: "Coastal grid transmission and thermal energy facility at dusk",
		featuredImageCaption: "Coastal substation tying offshore generation into regional storage hubs.",
		seoTitle: "The Subsea HVDC Cable Bottleneck in Europe",
		seoDescription: "Standardized 525kV designs and pooled orders aim to clear multi-year backlogs for offshore wind transmission cables.",
		noIndex: false,
		internalLinks: ["thermal-storage-nordic-grids"],
		readingTimeMinutes: 4,
		publishedAt: "2026-11-12T07:00:00.000Z",
		createdByUid: "seed-system",
		createdAt: "2026-11-12T07:00:00.000Z",
		updatedAt: "2026-11-13T16:40:00.000Z"
	}
];
var SEED_REDIRECTS = [{
	id: "red-tech-legacy",
	sourcePath: "/tech",
	targetPath: "/category/technology",
	statusCode: 301,
	active: true,
	notes: "Legacy section URL redirect to /category/technology",
	createdAt: SEED_NOW,
	updatedAt: SEED_NOW
}, {
	id: "red-old-silicon-slug",
	sourcePath: "/articles/europe-chip-act-2026",
	targetPath: "/articles/europe-sovereign-silicon-roadmap",
	statusCode: 301,
	active: true,
	notes: "Updated slug redirect preserving inbound backlinks",
	createdAt: SEED_NOW,
	updatedAt: SEED_NOW
}];
var SEED_SITE_SETTINGS = {
	id: "default",
	siteName: "Meridian Review",
	tagline: "Independent Journalism on Technology, Policy & Civic Systems",
	publisherUrl: "https://meridianreview.org",
	logoUrl: "/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg",
	defaultAuthorId: "author-elena-rostova",
	postsPerPage: 9,
	ga4MeasurementId: "",
	gtmContainerId: "",
	gscVerificationToken: "",
	consentRequired: true,
	consentBannerText: "Meridian Review uses privacy-respecting analytics only when enabled to measure readership and improve journalism performance.",
	updatedAt: SEED_NOW
};
var SEED_SEO_CONFIG = {
	id: "default",
	titleTemplate: "%s – Meridian Review",
	defaultTitle: "Meridian Review – Independent Journalism on Technology, Policy & Civic Systems",
	defaultDescription: "Reporting and structural analysis on semiconductors, clean energy grids, urban transit, and digital civic infrastructure.",
	defaultOgImage: "/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg",
	defaultRobots: "index, follow, max-image-preview:large",
	twitterHandle: "@meridianreview",
	enableOrganizationSchema: true,
	enableWebsiteSchema: true,
	sitemapChangeFreq: "weekly",
	updatedAt: SEED_NOW
};
var SEED_CATALOG = {
	articles: SEED_ARTICLES,
	categories: SEED_CATEGORIES,
	tags: SEED_TAGS,
	authors: SEED_AUTHORS,
	redirects: SEED_REDIRECTS,
	siteSettings: SEED_SITE_SETTINGS,
	seoConfig: SEED_SEO_CONFIG
};
// src/lib/firestorePublic.ts
function toIsoString(val, fallback = (/* @__PURE__ */ new Date()).toISOString()) {
	if (!val) return fallback;
	if (typeof val === "string") return val;
	if (val instanceof Timestamp) return val.toDate().toISOString();
	if (typeof val === "object" && val !== null && "seconds" in val) {
		const secs = Number(val.seconds);
		return (/* @__PURE__ */ new Date(secs * 1e3)).toISOString();
	}
	return fallback;
}
async function fetchPublicCatalog() {
	try {
		const [articlesSnap, categoriesSnap, tagsSnap, authorsSnap, redirectsSnap, siteSnap, seoSnap] = await Promise.all([
			getDocs(query(collection(db, "articles"), where("status", "==", "published"), limit(100))),
			getDocs(query(collection(db, "categories"), limit(50))),
			getDocs(query(collection(db, "tags"), limit(100))),
			getDocs(query(collection(db, "authors"), limit(50))),
			getDocs(query(collection(db, "redirects"), where("active", "==", true), limit(100))),
			getDoc(doc(db, "site_settings", "default")).catch(() => null),
			getDoc(doc(db, "seo_config", "default")).catch(() => null)
		]);
		const articles = articlesSnap.docs.map((d) => {
			const data = d.data();
			return {
				id: d.id,
				title: String(data.title || ""),
				slug: String(data.slug || d.id),
				excerpt: String(data.excerpt || ""),
				contentHtml: String(data.contentHtml || ""),
				status: data.status || "published",
				featured: Boolean(data.featured),
				categorySlug: String(data.categorySlug || "technology"),
				categoryName: String(data.categoryName || "Technology"),
				tagSlugs: Array.isArray(data.tagSlugs) ? data.tagSlugs.map(String) : [],
				authorId: String(data.authorId || ""),
				authorName: String(data.authorName || ""),
				authorSlug: String(data.authorSlug || ""),
				featuredImageUrl: String(data.featuredImageUrl || ""),
				featuredImageWebpUrl: data.featuredImageWebpUrl ? String(data.featuredImageWebpUrl) : void 0,
				featuredImageAvifUrl: data.featuredImageAvifUrl ? String(data.featuredImageAvifUrl) : void 0,
				featuredImageAlt: String(data.featuredImageAlt || data.title || ""),
				featuredImageCaption: data.featuredImageCaption ? String(data.featuredImageCaption) : void 0,
				seoTitle: String(data.seoTitle || data.title || ""),
				seoDescription: String(data.seoDescription || data.excerpt || ""),
				canonicalUrl: data.canonicalUrl ? String(data.canonicalUrl) : void 0,
				noIndex: Boolean(data.noIndex),
				internalLinks: Array.isArray(data.internalLinks) ? data.internalLinks.map(String) : [],
				readingTimeMinutes: Number(data.readingTimeMinutes || 4),
				publishedAt: data.publishedAt ? String(data.publishedAt) : void 0,
				scheduledFor: data.scheduledFor ? String(data.scheduledFor) : void 0,
				createdByUid: String(data.createdByUid || ""),
				createdAt: toIsoString(data.createdAt),
				updatedAt: toIsoString(data.updatedAt)
			};
		});
		const categories = categoriesSnap.docs.map((d) => {
			const data = d.data();
			return {
				id: d.id,
				name: String(data.name || ""),
				slug: String(data.slug || d.id),
				description: String(data.description || ""),
				seoTitle: String(data.seoTitle || data.name || ""),
				seoDescription: String(data.seoDescription || data.description || ""),
				sortOrder: Number(data.sortOrder ?? 10),
				createdAt: toIsoString(data.createdAt),
				updatedAt: toIsoString(data.updatedAt)
			};
		}).sort((a, b) => a.sortOrder - b.sortOrder);
		const tags = tagsSnap.docs.map((d) => {
			const data = d.data();
			return {
				id: d.id,
				name: String(data.name || ""),
				slug: String(data.slug || d.id),
				description: data.description ? String(data.description) : void 0,
				createdAt: toIsoString(data.createdAt),
				updatedAt: toIsoString(data.updatedAt)
			};
		});
		const authors = authorsSnap.docs.map((d) => {
			const data = d.data();
			return {
				id: d.id,
				name: String(data.name || ""),
				slug: String(data.slug || d.id),
				role: String(data.role || ""),
				bio: String(data.bio || ""),
				avatarUrl: String(data.avatarUrl || ""),
				avatarAlt: String(data.avatarAlt || data.name || ""),
				expertise: data.expertise ? String(data.expertise) : void 0,
				socialX: data.socialX ? String(data.socialX) : void 0,
				socialLinkedin: data.socialLinkedin ? String(data.socialLinkedin) : void 0,
				websiteUrl: data.websiteUrl ? String(data.websiteUrl) : void 0,
				createdAt: toIsoString(data.createdAt),
				updatedAt: toIsoString(data.updatedAt)
			};
		});
		const redirects = redirectsSnap.docs.map((d) => {
			const data = d.data();
			return {
				id: d.id,
				sourcePath: String(data.sourcePath || ""),
				targetPath: String(data.targetPath || ""),
				statusCode: data.statusCode === 302 ? 302 : 301,
				active: Boolean(data.active),
				notes: data.notes ? String(data.notes) : void 0,
				createdAt: toIsoString(data.createdAt),
				updatedAt: toIsoString(data.updatedAt)
			};
		});
		const siteSettings = siteSnap && siteSnap.exists() ? {
			id: siteSnap.id,
			siteName: String(siteSnap.data().siteName || SEED_SITE_SETTINGS.siteName),
			tagline: String(siteSnap.data().tagline || SEED_SITE_SETTINGS.tagline),
			publisherUrl: String(siteSnap.data().publisherUrl || SEED_SITE_SETTINGS.publisherUrl),
			logoUrl: String(siteSnap.data().logoUrl || SEED_SITE_SETTINGS.logoUrl),
			defaultAuthorId: String(siteSnap.data().defaultAuthorId || SEED_SITE_SETTINGS.defaultAuthorId),
			postsPerPage: Number(siteSnap.data().postsPerPage || SEED_SITE_SETTINGS.postsPerPage),
			ga4MeasurementId: String(siteSnap.data().ga4MeasurementId || ""),
			gtmContainerId: String(siteSnap.data().gtmContainerId || ""),
			gscVerificationToken: String(siteSnap.data().gscVerificationToken || ""),
			consentRequired: Boolean(siteSnap.data().consentRequired ?? true),
			consentBannerText: String(siteSnap.data().consentBannerText || SEED_SITE_SETTINGS.consentBannerText),
			updatedAt: toIsoString(siteSnap.data().updatedAt)
		} : SEED_SITE_SETTINGS;
		const seoConfig = seoSnap && seoSnap.exists() ? {
			id: seoSnap.id,
			titleTemplate: String(seoSnap.data().titleTemplate || SEED_SEO_CONFIG.titleTemplate),
			defaultTitle: String(seoSnap.data().defaultTitle || SEED_SEO_CONFIG.defaultTitle),
			defaultDescription: String(seoSnap.data().defaultDescription || SEED_SEO_CONFIG.defaultDescription),
			defaultOgImage: String(seoSnap.data().defaultOgImage || SEED_SEO_CONFIG.defaultOgImage),
			defaultRobots: String(seoSnap.data().defaultRobots || SEED_SEO_CONFIG.defaultRobots),
			twitterHandle: String(seoSnap.data().twitterHandle || SEED_SEO_CONFIG.twitterHandle),
			enableOrganizationSchema: Boolean(seoSnap.data().enableOrganizationSchema ?? true),
			enableWebsiteSchema: Boolean(seoSnap.data().enableWebsiteSchema ?? true),
			sitemapChangeFreq: seoSnap.data().sitemapChangeFreq || "weekly",
			updatedAt: toIsoString(seoSnap.data().updatedAt)
		} : SEED_SEO_CONFIG;
		return {
			articles: articles.length > 0 ? articles : SEED_CATALOG.articles,
			categories: categories.length > 0 ? categories : SEED_CATALOG.categories,
			tags: tags.length > 0 ? tags : SEED_CATALOG.tags,
			authors: authors.length > 0 ? authors : SEED_CATALOG.authors,
			redirects: redirects.length > 0 ? redirects : SEED_CATALOG.redirects,
			siteSettings,
			seoConfig
		};
	} catch (error) {
		console.warn("Falling back to initial editorial catalog:", error instanceof Error ? error.message : error);
		return SEED_CATALOG;
	}
}
async function submitNewsletterSubscription(email, sourcePage) {
	const cleanEmail = email.trim().toLowerCase();
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error("Please enter a valid email address.");
	const safeId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
	try {
		await setDoc(doc(db, "newsletter_subscribers", safeId), {
			email: cleanEmail.slice(0, 160),
			sourcePage: (sourcePage || "/").slice(0, 160),
			createdAt: serverTimestamp()
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.CREATE, `newsletter_subscribers/${safeId}`);
	}
}
async function submitContactMessage(payload) {
	const name = payload.name.trim();
	const email = payload.email.trim().toLowerCase();
	const topic = payload.topic.trim();
	const message = payload.message.trim();
	if (name.length < 2) throw new Error("Please enter your name (at least 2 characters).");
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Please enter a valid email address.");
	if (topic.length < 2) throw new Error("Please select or enter a topic.");
	if (message.length < 10) throw new Error("Please enter a message of at least 10 characters.");
	const safeId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
	try {
		await setDoc(doc(db, "contact_messages", safeId), {
			name: name.slice(0, 100),
			email: email.slice(0, 160),
			topic: topic.slice(0, 80),
			message: message.slice(0, 2e3),
			createdAt: serverTimestamp()
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.CREATE, `contact_messages/${safeId}`);
	}
}
// src/components/ResponsiveImage.tsx
var ASPECT_CLASSES = {
	"16/9": "aspect-video",
	"4/3": "aspect-[4/3]",
	"1/1": "aspect-square"
};
function ResponsiveImage({ src, webpSrc, avifSrc, alt, aspect = "4/3", width = 1200, height = 900, priority = false, className = "", sizes = "(max-width: 768px) 100vw, 50vw" }) {
	const [failed, setFailed] = useState(false);
	if (!src || failed) return /* @__PURE__ */ jsxs("div", {
		className: `${ASPECT_CLASSES[aspect]} w-full bg-[#EBE6DF] border border-[#E5E0D8] flex flex-col items-center justify-center p-6 text-center ${className}`,
		role: "img",
		"aria-label": alt,
		children: [/* @__PURE__ */ jsx("span", {
			className: "font-serif text-lg text-[#57534E] italic",
			children: "Meridian Review Archive"
		}), /* @__PURE__ */ jsx("span", {
			className: "text-xs text-[#78716C] mt-1 line-clamp-2 max-w-xs",
			children: alt
		})]
	});
	return /* @__PURE__ */ jsx("div", {
		className: `${ASPECT_CLASSES[aspect]} w-full overflow-hidden bg-[#EBE6DF] ${className}`,
		children: /* @__PURE__ */ jsxs("picture", {
			className: "block w-full h-full",
			children: [
				avifSrc ? /* @__PURE__ */ jsx("source", {
					srcSet: avifSrc,
					type: "image/avif",
					sizes
				}) : null,
				webpSrc ? /* @__PURE__ */ jsx("source", {
					srcSet: webpSrc,
					type: "image/webp",
					sizes
				}) : null,
				/* @__PURE__ */ jsx("img", {
					src,
					alt,
					width,
					height,
					sizes,
					loading: priority ? "eager" : "lazy",
					fetchPriority: priority ? "high" : "auto",
					decoding: priority ? "sync" : "async",
					referrerPolicy: "no-referrer",
					onError: () => setFailed(true),
					className: "w-full h-full object-cover"
				})
			]
		})
	});
}
// src/components/ArticleCard.tsx
function formatDisplayDate(iso) {
	if (!iso) return "Recent";
	try {
		return new Intl.DateTimeFormat("en-US", {
			month: "short",
			day: "numeric",
			year: "numeric"
		}).format(new Date(iso));
	} catch {
		return iso.slice(0, 10);
	}
}
function ArticleCard({ article, variant = "grid", priority = false }) {
	const articleUrl = `/articles/${article.slug}`;
	const dateStr = formatDisplayDate(article.publishedAt || article.createdAt);
	if (variant === "compact") return /* @__PURE__ */ jsxs("article", {
		className: "py-4 border-b border-[#E5E0D8] last:border-b-0",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "flex items-center gap-2 text-xs text-[#57534E] mb-1.5",
				children: [
					/* @__PURE__ */ jsx(AppLink, {
						href: `/category/${article.categorySlug}`,
						className: "font-semibold text-[#9A3412] hover:underline",
						children: article.categoryName
					}),
					/* @__PURE__ */ jsx("span", {
						"aria-hidden": "true",
						children: "·"
					}),
					/* @__PURE__ */ jsx("time", {
						dateTime: article.publishedAt || article.createdAt,
						children: dateStr
					}),
					/* @__PURE__ */ jsx("span", {
						"aria-hidden": "true",
						children: "·"
					}),
					/* @__PURE__ */ jsxs("span", { children: [article.readingTimeMinutes, " min read"] })
				]
			}),
			/* @__PURE__ */ jsx("h3", {
				className: "font-serif text-lg font-semibold leading-snug text-[#141413] mb-1.5",
				children: /* @__PURE__ */ jsx(AppLink, {
					href: articleUrl,
					className: "hover:text-[#9A3412] transition-colors",
					children: article.title
				})
			}),
			/* @__PURE__ */ jsx("p", {
				className: "text-sm text-[#57534E] line-clamp-2 leading-relaxed",
				children: article.excerpt
			})
		]
	});
	return /* @__PURE__ */ jsxs("article", {
		className: "flex flex-col bg-white border border-[#E5E0D8] transition-colors hover:border-[#C7BFB1]",
		children: [/* @__PURE__ */ jsx(AppLink, {
			href: articleUrl,
			className: "block overflow-hidden",
			children: /* @__PURE__ */ jsx(ResponsiveImage, {
				src: article.featuredImageUrl,
				webpSrc: article.featuredImageWebpUrl,
				avifSrc: article.featuredImageAvifUrl,
				alt: article.featuredImageAlt || article.title,
				aspect: variant === "hero" ? "16/9" : "4/3",
				width: variant === "hero" ? 1280 : 800,
				height: variant === "hero" ? 720 : 600,
				priority
			})
		}), /* @__PURE__ */ jsxs("div", {
			className: "p-5 sm:p-6 flex flex-col flex-1",
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: "flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-2.5",
					children: [
						/* @__PURE__ */ jsx(AppLink, {
							href: `/category/${article.categorySlug}`,
							className: "font-semibold uppercase tracking-wider text-[#9A3412] hover:underline",
							children: article.categoryName
						}),
						/* @__PURE__ */ jsx("span", {
							"aria-hidden": "true",
							children: "·"
						}),
						/* @__PURE__ */ jsx("time", {
							dateTime: article.publishedAt || article.createdAt,
							children: dateStr
						}),
						/* @__PURE__ */ jsx("span", {
							"aria-hidden": "true",
							children: "·"
						}),
						/* @__PURE__ */ jsxs("span", { children: [article.readingTimeMinutes, " min read"] })
					]
				}),
				/* @__PURE__ */ jsx("h3", {
					className: `font-serif font-semibold leading-snug text-[#141413] mb-2.5 ${variant === "hero" ? "text-2xl sm:text-3xl" : "text-xl"}`,
					children: /* @__PURE__ */ jsx(AppLink, {
						href: articleUrl,
						className: "hover:text-[#9A3412] transition-colors",
						children: article.title
					})
				}),
				/* @__PURE__ */ jsx("p", {
					className: "text-sm text-[#57534E] leading-relaxed mb-4 flex-1 line-clamp-3",
					children: article.excerpt
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "pt-3 border-t border-[#F0ECE4] text-xs text-[#57534E]",
					children: [
						"By",
						" ",
						/* @__PURE__ */ jsx(AppLink, {
							href: `/author/${article.authorSlug}`,
							className: "font-medium text-[#141413] hover:text-[#9A3412] hover:underline",
							children: article.authorName
						})
					]
				})
			]
		})]
	});
}
// src/components/Breadcrumbs.tsx
function Breadcrumbs({ items }) {
	return /* @__PURE__ */ jsx("nav", {
		"aria-label": "Breadcrumb",
		className: "mb-6",
		children: /* @__PURE__ */ jsx("ol", {
			className: "flex flex-wrap items-center gap-1.5 text-xs text-[#57534E]",
			children: items.map((item, idx) => {
				const isLast = idx === items.length - 1;
				return /* @__PURE__ */ jsxs("li", {
					className: "flex items-center gap-1.5",
					children: [idx > 0 ? /* @__PURE__ */ jsx(ChevronRight, {
						className: "w-3.5 h-3.5 text-[#A8A29E]",
						"aria-hidden": "true"
					}) : null, isLast ? /* @__PURE__ */ jsx("span", {
						"aria-current": "page",
						className: "text-[#141413] font-medium truncate max-w-[260px] sm:max-w-md",
						children: item.name
					}) : /* @__PURE__ */ jsx(AppLink, {
						href: item.path,
						className: "hover:text-[#9A3412] underline-offset-4 hover:underline whitespace-nowrap",
						children: item.name
					})]
				}, item.path);
			})
		})
	});
}
// src/components/NewsletterBox.tsx
function NewsletterBox() {
	const { pathname } = useRouter();
	const [email, setEmail] = useState("");
	const [status, setStatus] = useState("idle");
	const [feedback, setFeedback] = useState("");
	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!email.trim()) {
			setStatus("error");
			setFeedback("Please enter your email address.");
			return;
		}
		setStatus("submitting");
		setFeedback("");
		try {
			await submitNewsletterSubscription(email, pathname);
			setStatus("success");
			setFeedback("Subscribed. You will receive our Tuesday and Friday dispatches.");
			setEmail("");
		} catch (err) {
			setStatus("error");
			setFeedback(err instanceof Error ? err.message : "Unable to subscribe right now.");
		}
	};
	return /* @__PURE__ */ jsx("section", {
		id: "newsletter",
		"aria-labelledby": "newsletter-heading",
		className: "border-y border-[#E5E0D8] bg-[#F5F1E9] py-12 px-6",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center",
			children: [/* @__PURE__ */ jsxs("div", {
				className: "lg:col-span-7",
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2",
						children: "Twice-Weekly Briefing"
					}),
					/* @__PURE__ */ jsx("h2", {
						id: "newsletter-heading",
						className: "font-serif text-2xl sm:text-3xl font-semibold text-[#141413] mb-2",
						children: "Subscribe to the Meridian Dispatch"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-sm sm:text-base text-[#57534E] leading-relaxed max-w-xl",
						children: "Receive primary-source reporting on industrial technology, energy infrastructure, and civic systems directly in your inbox."
					})
				]
			}), /* @__PURE__ */ jsxs("div", {
				className: "lg:col-span-5",
				children: [/* @__PURE__ */ jsxs("form", {
					onSubmit: handleSubmit,
					noValidate: true,
					className: "flex flex-col sm:flex-row gap-3",
					children: [
						/* @__PURE__ */ jsx("label", {
							htmlFor: "newsletter-email",
							className: "sr-only",
							children: "Email address"
						}),
						/* @__PURE__ */ jsx("input", {
							id: "newsletter-email",
							type: "email",
							required: true,
							value: email,
							onChange: (e) => setEmail(e.target.value),
							placeholder: "reader@domain.com",
							className: "flex-1 min-w-0 px-4 py-2.5 text-sm bg-white border border-[#D6CEBE] text-[#141413] placeholder:text-[#78716C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "submit",
							disabled: status === "submitting",
							className: "px-5 py-2.5 text-sm font-medium bg-[#141413] text-white hover:bg-[#9A3412] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer",
							children: status === "submitting" ? "Subscribing..." : "Subscribe"
						})
					]
				}), feedback ? /* @__PURE__ */ jsx("p", {
					role: "status",
					className: `mt-2.5 text-xs font-medium ${status === "error" ? "text-[#B91C1C]" : "text-[#14532D]"}`,
					children: feedback
				}) : /* @__PURE__ */ jsx("p", {
					className: "mt-2.5 text-xs text-[#78716C]",
					children: "Zero tracking pixels. Unsubscribe with one click at any time."
				})]
			})]
		})
	});
}
// src/lib/search.ts
function getPublicArticles(articles, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
	return articles.filter((a) => isArticlePubliclyVisible(a, nowIso)).sort((a, b) => {
		const dateA = a.publishedAt || a.createdAt;
		return (b.publishedAt || b.createdAt).localeCompare(dateA);
	});
}
function searchAndPaginateArticles(articles, options, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
	const pageSize = Math.max(1, Math.min(50, options.pageSize || 6));
	const terms = (options.query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
	let filtered = getPublicArticles(articles, nowIso);
	if (options.categorySlug) filtered = filtered.filter((a) => a.categorySlug === options.categorySlug);
	if (options.tagSlug) filtered = filtered.filter((a) => a.tagSlugs.includes(options.tagSlug));
	if (options.authorSlug) filtered = filtered.filter((a) => a.authorSlug === options.authorSlug);
	if (terms.length > 0) filtered = filtered.map((article) => {
		const title = article.title.toLowerCase();
		const excerpt = article.excerpt.toLowerCase();
		const category = article.categoryName.toLowerCase();
		const tags = article.tagSlugs.join(" ").toLowerCase();
		const body = stripHtmlToText(article.contentHtml).toLowerCase();
		let score = 0;
		for (const term of terms) {
			if (title.includes(term)) score += 6;
			if (category.includes(term) || tags.includes(term)) score += 4;
			if (excerpt.includes(term)) score += 3;
			if (body.includes(term)) score += 1;
		}
		return {
			article,
			score
		};
	}).filter((item) => item.score > 0).sort((a, b) => b.score - a.score).map((item) => item.article);
	const total = filtered.length;
	const totalPages = Math.max(1, Math.ceil(total / pageSize));
	const page = Math.max(1, Math.min(totalPages, options.page || 1));
	const start = (page - 1) * pageSize;
	return {
		items: filtered.slice(start, start + pageSize),
		total,
		page,
		pageSize,
		totalPages
	};
}
function getRelatedArticles(target, allArticles, limitCount = 3, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
	return getPublicArticles(allArticles, nowIso).filter((a) => a.slug !== target.slug).map((candidate) => {
		let score = 0;
		if (target.internalLinks.includes(candidate.slug)) score += 10;
		if (candidate.categorySlug === target.categorySlug) score += 5;
		for (const tag of candidate.tagSlugs) if (target.tagSlugs.includes(tag)) score += 3;
		if (candidate.authorSlug === target.authorSlug) score += 1;
		return {
			candidate,
			score
		};
	}).sort((a, b) => b.score - a.score).slice(0, limitCount).map((s) => s.candidate);
}
// src/pages/InstitutionalPages.tsx
function AboutPage({ catalog }) {
	return /* @__PURE__ */ jsxs("main", {
		className: "min-h-screen",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14",
			children: [
				/* @__PURE__ */ jsx(Breadcrumbs, { items: [{
					name: "Home",
					path: "/"
				}, {
					name: "About",
					path: "/about"
				}] }),
				/* @__PURE__ */ jsxs("header", {
					className: "pb-8 mb-8 border-b border-[#E5E0D8]",
					children: [
						/* @__PURE__ */ jsx("p", {
							className: "text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2",
							children: "About the Publication"
						}),
						/* @__PURE__ */ jsx("h1", {
							className: "font-serif text-3xl sm:text-4xl font-bold text-[#141413] mb-4",
							children: "Reporting on the Systems Behind Modern Society"
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "text-lg text-[#44403C] leading-relaxed",
							children: [SITE_NAME, " is an independent digital broadsheet dedicated to primary-source reporting on semiconductor supply chains, grid engineering, urban transit, and civic governance."]
						})
					]
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "editorial-prose max-w-2xl",
					children: [
						/* @__PURE__ */ jsx("p", { children: "Modern public policy increasingly turns on engineering trade-offs that rarely fit inside breaking-news cycles. Our newsroom pairs field reporting with technical document analysis—reading procurement contracts, grid tariff schedules, and environmental filings in full before going to press." }),
						/* @__PURE__ */ jsx("h2", { children: "Editorial Masthead" }),
						/* @__PURE__ */ jsxs("p", { children: [
							"Every story published in ",
							SITE_NAME,
							" is edited for factual precision, primary attribution, and clear public-interest context. Meet our correspondents below:"
						] })
					]
				}),
				/* @__PURE__ */ jsx("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 gap-6 mt-8",
					children: catalog.authors.map((author) => /* @__PURE__ */ jsxs(AppLink, {
						href: `/author/${author.slug}`,
						className: "flex items-start gap-4 p-5 bg-white border border-[#E5E0D8] hover:border-[#9A3412] transition-colors",
						children: [/* @__PURE__ */ jsx("img", {
							src: author.avatarUrl,
							alt: author.avatarAlt || author.name,
							width: 64,
							height: 64,
							className: "w-16 h-16 object-cover shrink-0 bg-[#EBE6DF]",
							referrerPolicy: "no-referrer"
						}), /* @__PURE__ */ jsxs("div", { children: [
							/* @__PURE__ */ jsx("h3", {
								className: "font-serif text-lg font-semibold text-[#141413]",
								children: author.name
							}),
							/* @__PURE__ */ jsx("p", {
								className: "text-xs text-[#9A3412] font-medium mb-1.5",
								children: author.role
							}),
							/* @__PURE__ */ jsx("p", {
								className: "text-xs text-[#57534E] line-clamp-2 leading-relaxed",
								children: author.bio
							})
						] })]
					}, author.id))
				})
			]
		}), /* @__PURE__ */ jsx(NewsletterBox, {})]
	});
}
function ContactPage() {
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [topic, setTopic] = useState("Story Tip");
	const [message, setMessage] = useState("");
	const [status, setStatus] = useState("idle");
	const [feedback, setFeedback] = useState("");
	const handleSubmit = async (e) => {
		e.preventDefault();
		setStatus("submitting");
		setFeedback("");
		try {
			await submitContactMessage({
				name,
				email,
				topic,
				message
			});
			setStatus("success");
			setFeedback("Message received by our editorial desk. We review reader correspondence daily.");
			setName("");
			setEmail("");
			setMessage("");
		} catch (err) {
			setStatus("error");
			setFeedback(err instanceof Error ? err.message : "Unable to send message.");
		}
	};
	return /* @__PURE__ */ jsxs("main", {
		className: "min-h-screen",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14",
			children: [
				/* @__PURE__ */ jsx(Breadcrumbs, { items: [{
					name: "Home",
					path: "/"
				}, {
					name: "Contact",
					path: "/contact"
				}] }),
				/* @__PURE__ */ jsxs("header", {
					className: "pb-8 mb-8 border-b border-[#E5E0D8]",
					children: [
						/* @__PURE__ */ jsx("p", {
							className: "text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2",
							children: "Newsroom Desk"
						}),
						/* @__PURE__ */ jsx("h1", {
							className: "font-serif text-3xl sm:text-4xl font-bold text-[#141413] mb-3",
							children: "Contact & Story Tips"
						}),
						/* @__PURE__ */ jsx("p", {
							className: "text-base text-[#57534E] max-w-2xl",
							children: "Submit corrections, primary documents, press inquiries, or reader feedback directly to our editors."
						})
					]
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-10",
					children: [/* @__PURE__ */ jsxs("form", {
						onSubmit: handleSubmit,
						noValidate: true,
						className: "lg:col-span-7 bg-white border border-[#E5E0D8] p-6 sm:p-8 space-y-5",
						children: [
							/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
								htmlFor: "contact-name",
								className: "block text-xs font-semibold uppercase tracking-wider text-[#141413] mb-1.5",
								children: "Full Name"
							}), /* @__PURE__ */ jsx("input", {
								id: "contact-name",
								type: "text",
								required: true,
								value: name,
								onChange: (e) => setName(e.target.value),
								className: "w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] bg-[#FBF9F5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
							})] }),
							/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
								htmlFor: "contact-email",
								className: "block text-xs font-semibold uppercase tracking-wider text-[#141413] mb-1.5",
								children: "Email Address"
							}), /* @__PURE__ */ jsx("input", {
								id: "contact-email",
								type: "email",
								required: true,
								value: email,
								onChange: (e) => setEmail(e.target.value),
								className: "w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] bg-[#FBF9F5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
							})] }),
							/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
								htmlFor: "contact-topic",
								className: "block text-xs font-semibold uppercase tracking-wider text-[#141413] mb-1.5",
								children: "Inquiry Type"
							}), /* @__PURE__ */ jsxs("select", {
								id: "contact-topic",
								value: topic,
								onChange: (e) => setTopic(e.target.value),
								className: "w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] bg-[#FBF9F5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]",
								children: [
									/* @__PURE__ */ jsx("option", {
										value: "Story Tip",
										children: "Story Tip / Primary Documents"
									}),
									/* @__PURE__ */ jsx("option", {
										value: "Correction Request",
										children: "Factual Correction Request"
									}),
									/* @__PURE__ */ jsx("option", {
										value: "Press & Syndication",
										children: "Press & Syndication"
									}),
									/* @__PURE__ */ jsx("option", {
										value: "General Feedback",
										children: "General Feedback"
									})
								]
							})] }),
							/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
								htmlFor: "contact-message",
								className: "block text-xs font-semibold uppercase tracking-wider text-[#141413] mb-1.5",
								children: "Message"
							}), /* @__PURE__ */ jsx("textarea", {
								id: "contact-message",
								rows: 5,
								required: true,
								value: message,
								onChange: (e) => setMessage(e.target.value),
								className: "w-full px-3.5 py-2.5 text-sm border border-[#D6CEBE] bg-[#FBF9F5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
							})] }),
							feedback ? /* @__PURE__ */ jsx("p", {
								role: "status",
								className: `text-sm font-medium ${status === "error" ? "text-[#B91C1C]" : "text-[#14532D]"}`,
								children: feedback
							}) : null,
							/* @__PURE__ */ jsx("button", {
								type: "submit",
								disabled: status === "submitting",
								className: "px-6 py-2.5 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] transition-colors disabled:opacity-60 cursor-pointer",
								children: status === "submitting" ? "Sending..." : "Send Message"
							})
						]
					}), /* @__PURE__ */ jsx("aside", {
						className: "lg:col-span-5 space-y-6 text-sm text-[#44403C]",
						children: /* @__PURE__ */ jsxs("div", {
							className: "p-6 bg-white border border-[#E5E0D8]",
							children: [
								/* @__PURE__ */ jsx("h2", {
									className: "font-serif text-lg font-semibold text-[#141413] mb-2",
									children: "Corrections Desk"
								}),
								/* @__PURE__ */ jsx("p", {
									className: "leading-relaxed mb-3",
									children: "When we make a factual error, we correct the record promptly and append a dated editor’s note directly to the article."
								}),
								/* @__PURE__ */ jsx(AppLink, {
									href: "/editorial-policy",
									className: "text-xs font-semibold text-[#9A3412] hover:underline",
									children: "Read Editorial & Corrections Policy"
								})
							]
						})
					})]
				})
			]
		}), /* @__PURE__ */ jsx(NewsletterBox, {})]
	});
}
function EditorialPolicyPage() {
	return /* @__PURE__ */ jsxs("main", {
		className: "min-h-screen",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14",
			children: [
				/* @__PURE__ */ jsx(Breadcrumbs, { items: [{
					name: "Home",
					path: "/"
				}, {
					name: "Editorial Policy",
					path: "/editorial-policy"
				}] }),
				/* @__PURE__ */ jsxs("header", {
					className: "pb-8 mb-8 border-b border-[#E5E0D8]",
					children: [/* @__PURE__ */ jsx("p", {
						className: "text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2",
						children: "Newsroom Standards"
					}), /* @__PURE__ */ jsx("h1", {
						className: "font-serif text-3xl sm:text-4xl font-bold text-[#141413]",
						children: "Editorial Policy"
					})]
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "editorial-prose max-w-2xl",
					children: [
						/* @__PURE__ */ jsx("h2", { children: "Source Verification & Primary Documentation" }),
						/* @__PURE__ */ jsxs("p", { children: [SITE_NAME, " journalists verify technical claims against primary records—regulatory filings, public procurement tenders, peer-reviewed measurements, and on-the-record interviews—prior to publication."] }),
						/* @__PURE__ */ jsx("h2", { children: "Editorial Independence" }),
						/* @__PURE__ */ jsx("p", { children: "Editorial decisions are made exclusively by newsroom editors without influence from sponsors, advertisers, or institutional partners. Any financial or advisory conflict held by a contributor is disclosed at the base of the piece." }),
						/* @__PURE__ */ jsx("h2", { children: "Transparent Corrections" }),
						/* @__PURE__ */ jsx("p", { children: "Substantive factual corrections are logged with a visible modification timestamp and a clear explanation at the foot of the updated article. Minor typographical fixes are applied silently when they do not alter meaning." })
					]
				})
			]
		}), /* @__PURE__ */ jsx(NewsletterBox, {})]
	});
}
function PrivacyPolicyPage() {
	return /* @__PURE__ */ jsx("main", {
		className: "min-h-screen",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14",
			children: [
				/* @__PURE__ */ jsx(Breadcrumbs, { items: [{
					name: "Home",
					path: "/"
				}, {
					name: "Privacy Policy",
					path: "/privacy-policy"
				}] }),
				/* @__PURE__ */ jsxs("header", {
					className: "pb-8 mb-8 border-b border-[#E5E0D8]",
					children: [/* @__PURE__ */ jsx("p", {
						className: "text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2",
						children: "Data Governance"
					}), /* @__PURE__ */ jsx("h1", {
						className: "font-serif text-3xl sm:text-4xl font-bold text-[#141413]",
						children: "Privacy Policy"
					})]
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "editorial-prose max-w-2xl",
					children: [
						/* @__PURE__ */ jsx("h2", { children: "Minimal Data Collection" }),
						/* @__PURE__ */ jsxs("p", { children: [SITE_NAME, " operates without third-party advertising trackers or behavioral profiling scripts. Public articles are accessible without creating an account or accepting tracking cookies."] }),
						/* @__PURE__ */ jsx("h2", { children: "Newsletter & Contact Submissions" }),
						/* @__PURE__ */ jsx("p", { children: "Email addresses submitted through our newsletter form or contact page are stored strictly to deliver dispatches or respond to your editorial inquiry. These records are restricted to authorized editors and are never sold or shared with external data brokers." }),
						/* @__PURE__ */ jsx("h2", { children: "Data Deletion Requests" }),
						/* @__PURE__ */ jsxs("p", { children: [
							"You may request removal of your email or inquiry record at any time via our ",
							/* @__PURE__ */ jsx(AppLink, {
								href: "/contact",
								children: "Contact page"
							}),
							"."
						] })
					]
				})
			]
		})
	});
}
function TermsPage() {
	return /* @__PURE__ */ jsx("main", {
		className: "min-h-screen",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14",
			children: [
				/* @__PURE__ */ jsx(Breadcrumbs, { items: [{
					name: "Home",
					path: "/"
				}, {
					name: "Terms & Conditions",
					path: "/terms"
				}] }),
				/* @__PURE__ */ jsxs("header", {
					className: "pb-8 mb-8 border-b border-[#E5E0D8]",
					children: [/* @__PURE__ */ jsx("p", {
						className: "text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2",
						children: "Legal Notice"
					}), /* @__PURE__ */ jsx("h1", {
						className: "font-serif text-3xl sm:text-4xl font-bold text-[#141413]",
						children: "Terms and Conditions"
					})]
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "editorial-prose max-w-2xl",
					children: [
						/* @__PURE__ */ jsx("h2", { children: "Permitted Use & Attribution" }),
						/* @__PURE__ */ jsxs("p", { children: [
							"Readers may share links and brief attributed excerpts from ",
							SITE_NAME,
							" reporting for non-commercial commentary, education, and research. Full-text republication or automated commercial scraping requires prior written permission."
						] }),
						/* @__PURE__ */ jsx("h2", { children: "Informational Purpose" }),
						/* @__PURE__ */ jsx("p", { children: "All articles reflect our reporting as of their publication and update timestamps and are provided for general informational purposes rather than legal, financial, or engineering certification advice." })
					]
				})
			]
		})
	});
}
function NotFoundPage({ requestedPath, catalog }) {
	return /* @__PURE__ */ jsx("main", {
		className: "min-h-screen",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center",
			children: [
				/* @__PURE__ */ jsx("p", {
					className: "font-mono text-xs uppercase tracking-widest text-[#9A3412] mb-3",
					children: "HTTP 404 · Not Found"
				}),
				/* @__PURE__ */ jsx("h1", {
					className: "font-serif text-4xl sm:text-5xl font-bold text-[#141413] mb-4",
					children: "This dispatch could not be located"
				}),
				/* @__PURE__ */ jsxs("p", {
					className: "text-base text-[#57534E] mb-8 max-w-lg mx-auto",
					children: [
						"The URL ",
						/* @__PURE__ */ jsx("code", {
							className: "font-mono text-xs bg-[#F3EFE8] px-1.5 py-0.5",
							children: requestedPath
						}),
						" may have moved or been archived."
					]
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "flex flex-wrap items-center justify-center gap-3 mb-12",
					children: [/* @__PURE__ */ jsx(AppLink, {
						href: "/",
						className: "px-5 py-2.5 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412]",
						children: "Return to Front Page"
					}), /* @__PURE__ */ jsx(AppLink, {
						href: "/search",
						className: "px-5 py-2.5 text-sm font-semibold border border-[#D6CEBE] bg-white hover:border-[#141413]",
						children: "Search the Archive"
					})]
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "border-t border-[#E5E0D8] pt-8 text-left",
					children: [/* @__PURE__ */ jsx("h2", {
						className: "text-xs uppercase tracking-widest font-semibold text-[#57534E] mb-4",
						children: "Coverage Desks"
					}), /* @__PURE__ */ jsx("div", {
						className: "grid grid-cols-2 sm:grid-cols-4 gap-3",
						children: catalog.categories.map((cat) => /* @__PURE__ */ jsx(AppLink, {
							href: `/category/${cat.slug}`,
							className: "p-3 bg-white border border-[#E5E0D8] text-sm font-serif font-semibold text-[#141413] hover:border-[#9A3412]",
							children: cat.name
						}, cat.id))
					})]
				})
			]
		})
	});
}
// src/pages/ArticlePage.tsx
function ArticlePage({ slug, catalog }) {
	const { baseUrl } = useRouter();
	const [copied, setCopied] = useState(false);
	const article = catalog.articles.find((a) => a.slug === slug && isArticlePubliclyVisible(a));
	if (!article) return /* @__PURE__ */ jsx(NotFoundPage, {
		requestedPath: `/articles/${slug}`,
		catalog
	});
	const author = catalog.authors.find((au) => au.id === article.authorId || au.slug === article.authorSlug);
	const related = getRelatedArticles(article, catalog.articles, 3);
	const safeHtml = sanitizeEditorialHtml(article.contentHtml);
	const publishedDisplay = formatDisplayDate(article.publishedAt || article.createdAt);
	const updatedDisplay = formatDisplayDate(article.updatedAt);
	const shareUrl = `${baseUrl}/articles/${article.slug}`;
	const encodedUrl = encodeURIComponent(shareUrl);
	const encodedTitle = encodeURIComponent(article.title);
	const handleCopyLink = async () => {
		try {
			await navigator.clipboard.writeText(shareUrl);
			setCopied(true);
			setTimeout(() => setCopied(false), 2e3);
		} catch {}
	};
	return /* @__PURE__ */ jsxs("main", {
		className: "min-h-screen",
		children: [
			/* @__PURE__ */ jsxs("article", {
				className: "max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-14",
				children: [
					/* @__PURE__ */ jsx(Breadcrumbs, { items: [
						{
							name: "Home",
							path: "/"
						},
						{
							name: article.categoryName,
							path: `/category/${article.categorySlug}`
						},
						{
							name: article.title,
							path: `/articles/${article.slug}`
						}
					] }),
					/* @__PURE__ */ jsxs("header", {
						className: "mb-8 pb-8 border-b border-[#E5E0D8]",
						children: [
							/* @__PURE__ */ jsxs("div", {
								className: "flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-3",
								children: [
									/* @__PURE__ */ jsx(AppLink, {
										href: `/category/${article.categorySlug}`,
										className: "font-semibold uppercase tracking-wider text-[#9A3412] hover:underline",
										children: article.categoryName
									}),
									/* @__PURE__ */ jsx("span", {
										"aria-hidden": "true",
										children: "·"
									}),
									/* @__PURE__ */ jsxs("span", { children: [article.readingTimeMinutes, " min read"] })
								]
							}),
							/* @__PURE__ */ jsx("h1", {
								className: "font-serif text-3xl sm:text-4xl lg:text-[2.75rem] font-bold leading-[1.15] text-[#141413] mb-4",
								children: article.title
							}),
							/* @__PURE__ */ jsx("p", {
								className: "text-lg sm:text-xl text-[#44403C] leading-relaxed mb-6",
								children: article.excerpt
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#EBE6DF]",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "flex items-center gap-3",
									children: [author?.avatarUrl ? /* @__PURE__ */ jsx("div", {
										className: "w-11 h-11 overflow-hidden border border-[#D6CEBE] bg-[#EBE6DF] shrink-0",
										children: /* @__PURE__ */ jsx("img", {
											src: author.avatarUrl,
											alt: author.avatarAlt || author.name,
											width: 44,
											height: 44,
											className: "w-full h-full object-cover",
											referrerPolicy: "no-referrer"
										})
									}) : null, /* @__PURE__ */ jsxs("div", {
										className: "text-xs",
										children: [/* @__PURE__ */ jsxs("p", {
											className: "text-[#141413] font-semibold",
											children: [/* @__PURE__ */ jsx(AppLink, {
												href: `/author/${article.authorSlug}`,
												className: "hover:text-[#9A3412] hover:underline",
												children: article.authorName
											}), author?.role ? /* @__PURE__ */ jsxs("span", {
												className: "font-normal text-[#57534E]",
												children: [" · ", author.role]
											}) : null]
										}), /* @__PURE__ */ jsxs("p", {
											className: "text-[#57534E] mt-0.5",
											children: [
												"Published ",
												/* @__PURE__ */ jsx("time", {
													dateTime: article.publishedAt || article.createdAt,
													children: publishedDisplay
												}),
												updatedDisplay !== publishedDisplay ? /* @__PURE__ */ jsxs(Fragment, { children: [
													/* @__PURE__ */ jsx("span", {
														"aria-hidden": "true",
														children: " · "
													}),
													"Updated ",
													/* @__PURE__ */ jsx("time", {
														dateTime: article.updatedAt,
														children: updatedDisplay
													})
												] }) : null
											]
										})]
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: "flex items-center gap-2",
									"aria-label": "Share this article",
									children: [
										/* @__PURE__ */ jsxs("a", {
											href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
											target: "_blank",
											rel: "noopener noreferrer",
											className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D6CEBE] bg-white text-[#141413] hover:border-[#141413]",
											"aria-label": "Share on X",
											children: [/* @__PURE__ */ jsx(Share2, {
												className: "w-3.5 h-3.5",
												"aria-hidden": "true"
											}), "X"]
										}),
										/* @__PURE__ */ jsx("a", {
											href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
											target: "_blank",
											rel: "noopener noreferrer",
											className: "inline-flex items-center px-3 py-1.5 text-xs font-medium border border-[#D6CEBE] bg-white text-[#141413] hover:border-[#141413]",
											"aria-label": "Share on LinkedIn",
											children: "LinkedIn"
										}),
										/* @__PURE__ */ jsxs("a", {
											href: `mailto:?subject=${encodedTitle}&body=${encodedUrl}`,
											className: "inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#D6CEBE] bg-white text-[#141413] hover:border-[#141413]",
											"aria-label": "Share via Email",
											children: [/* @__PURE__ */ jsx(Mail, {
												className: "w-3.5 h-3.5",
												"aria-hidden": "true"
											}), "Email"]
										}),
										/* @__PURE__ */ jsxs("button", {
											type: "button",
											onClick: handleCopyLink,
											className: "inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#D6CEBE] bg-white text-[#141413] hover:border-[#141413] cursor-pointer",
											"aria-label": "Copy article URL",
											children: [copied ? /* @__PURE__ */ jsx(Check, {
												className: "w-3.5 h-3.5 text-[#14532D]",
												"aria-hidden": "true"
											}) : /* @__PURE__ */ jsx(Link2, {
												className: "w-3.5 h-3.5",
												"aria-hidden": "true"
											}), copied ? "Copied" : "Copy"]
										})
									]
								})]
							})
						]
					}),
					/* @__PURE__ */ jsxs("figure", {
						className: "mb-10",
						children: [/* @__PURE__ */ jsx(ResponsiveImage, {
							src: article.featuredImageUrl,
							webpSrc: article.featuredImageWebpUrl,
							avifSrc: article.featuredImageAvifUrl,
							alt: article.featuredImageAlt || article.title,
							aspect: "16/9",
							width: 1280,
							height: 720,
							priority: true,
							sizes: "(max-width: 896px) 100vw, 896px"
						}), article.featuredImageCaption ? /* @__PURE__ */ jsx("figcaption", {
							className: "mt-2.5 text-xs italic text-[#57534E]",
							children: article.featuredImageCaption
						}) : null]
					}),
					/* @__PURE__ */ jsx("div", {
						className: "editorial-prose max-w-2xl mx-auto",
						dangerouslySetInnerHTML: { __html: safeHtml }
					}),
					article.tagSlugs.length > 0 ? /* @__PURE__ */ jsxs("div", {
						className: "max-w-2xl mx-auto mt-10 pt-6 border-t border-[#E5E0D8] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#57534E]",
						children: [/* @__PURE__ */ jsx("span", {
							className: "uppercase tracking-widest font-medium text-[#78716C]",
							children: "Topics:"
						}), article.tagSlugs.map((tag) => /* @__PURE__ */ jsxs(AppLink, {
							href: `/search?q=${encodeURIComponent(tag)}`,
							className: "text-[#141413] hover:text-[#9A3412] underline underline-offset-4 decoration-[#D6CEBE]",
							children: ["#", tag]
						}, tag))]
					}) : null,
					author ? /* @__PURE__ */ jsxs("section", {
						"aria-label": "About the author",
						className: "max-w-2xl mx-auto mt-10 p-6 bg-white border border-[#E5E0D8] flex flex-col sm:flex-row gap-5 items-start",
						children: [/* @__PURE__ */ jsx("div", {
							className: "w-16 h-16 shrink-0 overflow-hidden bg-[#EBE6DF]",
							children: /* @__PURE__ */ jsx("img", {
								src: author.avatarUrl,
								alt: author.avatarAlt || author.name,
								width: 64,
								height: 64,
								className: "w-full h-full object-cover",
								loading: "lazy",
								referrerPolicy: "no-referrer"
							})
						}), /* @__PURE__ */ jsxs("div", { children: [
							/* @__PURE__ */ jsx("p", {
								className: "text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-1",
								children: "About the Author"
							}),
							/* @__PURE__ */ jsx("h2", {
								className: "font-serif text-lg font-semibold text-[#141413]",
								children: /* @__PURE__ */ jsx(AppLink, {
									href: `/author/${author.slug}`,
									className: "hover:underline",
									children: author.name
								})
							}),
							/* @__PURE__ */ jsx("p", {
								className: "text-xs text-[#57534E] mb-2",
								children: author.role
							}),
							/* @__PURE__ */ jsx("p", {
								className: "text-sm text-[#44403C] leading-relaxed",
								children: author.bio
							})
						] })]
					}) : null
				]
			}),
			related.length > 0 ? /* @__PURE__ */ jsxs("section", {
				"aria-labelledby": "related-heading",
				className: "max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-[#E5E0D8]",
				children: [/* @__PURE__ */ jsx("h2", {
					id: "related-heading",
					className: "font-serif text-2xl font-semibold text-[#141413] mb-8",
					children: "Related Dispatches"
				}), /* @__PURE__ */ jsx("div", {
					className: "grid grid-cols-1 md:grid-cols-3 gap-6",
					children: related.map((rel) => /* @__PURE__ */ jsx(ArticleCard, { article: rel }, rel.id))
				})]
			}) : null,
			/* @__PURE__ */ jsx(NewsletterBox, {})
		]
	});
}
// src/pages/AuthorPage.tsx
function AuthorPage({ slug, catalog }) {
	const author = catalog.authors.find((a) => a.slug === slug);
	if (!author) return /* @__PURE__ */ jsx(NotFoundPage, {
		requestedPath: `/author/${slug}`,
		catalog
	});
	const authored = searchAndPaginateArticles(catalog.articles, {
		authorSlug: author.slug,
		pageSize: 20
	});
	return /* @__PURE__ */ jsxs("main", {
		className: "min-h-screen",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-14",
			children: [
				/* @__PURE__ */ jsx(Breadcrumbs, { items: [{
					name: "Home",
					path: "/"
				}, {
					name: author.name,
					path: `/author/${author.slug}`
				}] }),
				/* @__PURE__ */ jsxs("header", {
					className: "pb-10 mb-10 border-b border-[#E5E0D8] grid grid-cols-1 md:grid-cols-12 gap-8 items-center",
					children: [/* @__PURE__ */ jsx("div", {
						className: "md:col-span-3 max-w-[220px]",
						children: /* @__PURE__ */ jsx(ResponsiveImage, {
							src: author.avatarUrl,
							alt: author.avatarAlt || author.name,
							aspect: "1/1",
							width: 400,
							height: 400,
							priority: true
						})
					}), /* @__PURE__ */ jsxs("div", {
						className: "md:col-span-9",
						children: [
							/* @__PURE__ */ jsx("p", {
								className: "text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2",
								children: author.role
							}),
							/* @__PURE__ */ jsx("h1", {
								className: "font-serif text-3xl sm:text-4xl font-bold text-[#141413] mb-3",
								children: author.name
							}),
							/* @__PURE__ */ jsx("p", {
								className: "text-base text-[#44403C] leading-relaxed max-w-2xl mb-4",
								children: author.bio
							}),
							author.expertise ? /* @__PURE__ */ jsxs("p", {
								className: "text-xs text-[#57534E] mb-3",
								children: [
									/* @__PURE__ */ jsx("strong", {
										className: "text-[#141413]",
										children: "Coverage Beats:"
									}),
									" ",
									author.expertise
								]
							}) : null,
							/* @__PURE__ */ jsxs("div", {
								className: "flex flex-wrap items-center gap-4 text-xs font-medium",
								children: [
									author.socialX ? /* @__PURE__ */ jsx("a", {
										href: author.socialX,
										target: "_blank",
										rel: "noopener noreferrer",
										className: "text-[#9A3412] hover:underline",
										children: "X / Twitter"
									}) : null,
									author.socialLinkedin ? /* @__PURE__ */ jsx("a", {
										href: author.socialLinkedin,
										target: "_blank",
										rel: "noopener noreferrer",
										className: "text-[#9A3412] hover:underline",
										children: "LinkedIn"
									}) : null,
									author.websiteUrl ? /* @__PURE__ */ jsx("a", {
										href: author.websiteUrl,
										target: "_blank",
										rel: "noopener noreferrer",
										className: "text-[#9A3412] hover:underline",
										children: "Personal Website"
									}) : null
								]
							})
						]
					})]
				}),
				/* @__PURE__ */ jsxs("section", {
					"aria-labelledby": "author-articles-heading",
					children: [/* @__PURE__ */ jsxs("h2", {
						id: "author-articles-heading",
						className: "font-serif text-2xl font-semibold text-[#141413] mb-8",
						children: [
							"Published Reporting by ",
							author.name,
							" (",
							authored.total,
							")"
						]
					}), authored.items.length > 0 ? /* @__PURE__ */ jsx("div", {
						className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6",
						children: authored.items.map((article) => /* @__PURE__ */ jsx(ArticleCard, { article }, article.id))
					}) : /* @__PURE__ */ jsx("p", {
						className: "text-sm text-[#57534E]",
						children: "No articles published yet under this byline."
					})]
				})
			]
		}), /* @__PURE__ */ jsx(NewsletterBox, {})]
	});
}
// src/pages/CategoryPage.tsx
function CategoryPage({ slug, catalog }) {
	const { search } = useRouter();
	const category = catalog.categories.find((c) => c.slug === slug);
	if (!category) return /* @__PURE__ */ jsx(NotFoundPage, {
		requestedPath: `/category/${slug}`,
		catalog
	});
	const params = new URLSearchParams(search);
	const page = Math.max(1, Number(params.get("page") || "1") || 1);
	const result = searchAndPaginateArticles(catalog.articles, {
		categorySlug: category.slug,
		page,
		pageSize: 6
	});
	return /* @__PURE__ */ jsxs("main", {
		className: "min-h-screen",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-14",
			children: [
				/* @__PURE__ */ jsx(Breadcrumbs, { items: [{
					name: "Home",
					path: "/"
				}, {
					name: category.name,
					path: `/category/${category.slug}`
				}] }),
				/* @__PURE__ */ jsxs("header", {
					className: "pb-8 mb-10 border-b border-[#E5E0D8]",
					children: [
						/* @__PURE__ */ jsx("p", {
							className: "text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2",
							children: "Section Desk"
						}),
						/* @__PURE__ */ jsx("h1", {
							className: "font-serif text-3xl sm:text-4xl font-bold text-[#141413] mb-3",
							children: category.name
						}),
						/* @__PURE__ */ jsx("p", {
							className: "text-base text-[#57534E] max-w-2xl leading-relaxed",
							children: category.description
						})
					]
				}),
				result.items.length > 0 ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("div", {
					className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6",
					children: result.items.map((article, idx) => /* @__PURE__ */ jsx(ArticleCard, {
						article,
						priority: idx === 0
					}, article.id))
				}), result.totalPages > 1 ? /* @__PURE__ */ jsxs("nav", {
					"aria-label": "Category pagination",
					className: "mt-12 flex items-center justify-between border-t border-[#E5E0D8] pt-6",
					children: [/* @__PURE__ */ jsxs("span", {
						className: "text-xs font-mono tabular-nums text-[#57534E]",
						children: [
							"Page ",
							result.page,
							" of ",
							result.totalPages,
							" (",
							result.total,
							" articles)"
						]
					}), /* @__PURE__ */ jsxs("div", {
						className: "flex items-center gap-2",
						children: [result.page > 1 ? /* @__PURE__ */ jsx(AppLink, {
							href: result.page === 2 ? `/category/${category.slug}` : `/category/${category.slug}?page=${result.page - 1}`,
							className: "px-4 py-2 text-xs font-medium border border-[#D6CEBE] bg-white hover:border-[#141413]",
							children: "Previous"
						}) : null, result.page < result.totalPages ? /* @__PURE__ */ jsx(AppLink, {
							href: `/category/${category.slug}?page=${result.page + 1}`,
							className: "px-4 py-2 text-xs font-medium border border-[#D6CEBE] bg-white hover:border-[#141413]",
							children: "Next"
						}) : null]
					})]
				}) : null] }) : /* @__PURE__ */ jsxs("div", {
					className: "py-16 text-center bg-white border border-[#E5E0D8]",
					children: [
						/* @__PURE__ */ jsxs("p", {
							className: "font-serif text-xl text-[#141413] mb-2",
							children: [
								"No published stories in ",
								category.name,
								" yet"
							]
						}),
						/* @__PURE__ */ jsx("p", {
							className: "text-sm text-[#57534E] mb-6",
							children: "Explore other desks or search the full publication archive."
						}),
						/* @__PURE__ */ jsx(AppLink, {
							href: "/",
							className: "px-4 py-2 text-sm font-medium bg-[#141413] text-white hover:bg-[#9A3412]",
							children: "Back to Homepage"
						})
					]
				})
			]
		}), /* @__PURE__ */ jsx(NewsletterBox, {})]
	});
}
// src/pages/HomePage.tsx
function HomePage({ catalog }) {
	const publicArticles = getPublicArticles(catalog.articles);
	const featured = publicArticles.filter((a) => a.featured);
	const leadStory = featured[0] || publicArticles[0];
	const secondaryFeatured = featured.filter((a) => a.id !== leadStory?.id).slice(0, 3);
	const latestSidebar = publicArticles.filter((a) => a.id !== leadStory?.id).slice(0, 4);
	const remainingLatest = publicArticles.filter((a) => a.id !== leadStory?.id && !secondaryFeatured.some((f) => f.id === a.id));
	return /* @__PURE__ */ jsxs("main", {
		className: "min-h-screen",
		children: [
			/* @__PURE__ */ jsxs("section", {
				"aria-labelledby": "lead-story-heading",
				className: "max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 border-b border-[#E5E0D8]",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-6 mb-8 border-b border-[#E5E0D8]",
					children: [/* @__PURE__ */ jsx("p", {
						className: "text-xs uppercase tracking-widest text-[#57534E]",
						children: "Independent Journalism · Technology, Policy & Civic Systems"
					}), /* @__PURE__ */ jsxs("p", {
						className: "text-xs font-mono tabular-nums text-[#78716C]",
						children: [publicArticles.length, " Published Dispatches"]
					})]
				}), leadStory ? /* @__PURE__ */ jsxs("div", {
					className: "grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start",
					children: [/* @__PURE__ */ jsxs("article", {
						className: "lg:col-span-8",
						children: [
							/* @__PURE__ */ jsx(AppLink, {
								href: `/articles/${leadStory.slug}`,
								className: "block mb-5",
								children: /* @__PURE__ */ jsx(ResponsiveImage, {
									src: leadStory.featuredImageUrl,
									webpSrc: leadStory.featuredImageWebpUrl,
									avifSrc: leadStory.featuredImageAvifUrl,
									alt: leadStory.featuredImageAlt || leadStory.title,
									aspect: "16/9",
									width: 1280,
									height: 720,
									priority: true,
									sizes: "(max-width: 1024px) 100vw, 800px"
								})
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "flex flex-wrap items-center gap-2 text-xs text-[#57534E] mb-3",
								children: [
									/* @__PURE__ */ jsx(AppLink, {
										href: `/category/${leadStory.categorySlug}`,
										className: "font-semibold uppercase tracking-wider text-[#9A3412] hover:underline",
										children: leadStory.categoryName
									}),
									/* @__PURE__ */ jsx("span", {
										"aria-hidden": "true",
										children: "·"
									}),
									/* @__PURE__ */ jsx("time", {
										dateTime: leadStory.publishedAt || leadStory.createdAt,
										children: formatDisplayDate(leadStory.publishedAt || leadStory.createdAt)
									}),
									/* @__PURE__ */ jsx("span", {
										"aria-hidden": "true",
										children: "·"
									}),
									/* @__PURE__ */ jsxs("span", { children: [leadStory.readingTimeMinutes, " min read"] })
								]
							}),
							/* @__PURE__ */ jsx("h1", {
								id: "lead-story-heading",
								className: "font-serif text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-[1.15] text-[#141413] mb-4",
								children: /* @__PURE__ */ jsx(AppLink, {
									href: `/articles/${leadStory.slug}`,
									className: "hover:text-[#9A3412] transition-colors",
									children: leadStory.title
								})
							}),
							/* @__PURE__ */ jsx("p", {
								className: "text-base sm:text-lg text-[#44403C] leading-relaxed mb-5 max-w-3xl",
								children: leadStory.excerpt
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "flex items-center justify-between gap-4 pt-3 border-t border-[#EBE6DF]",
								children: [/* @__PURE__ */ jsxs("p", {
									className: "text-xs text-[#57534E]",
									children: [
										"Reported by",
										" ",
										/* @__PURE__ */ jsx(AppLink, {
											href: `/author/${leadStory.authorSlug}`,
											className: "font-semibold text-[#141413] hover:text-[#9A3412] hover:underline",
											children: leadStory.authorName
										})
									]
								}), /* @__PURE__ */ jsxs(AppLink, {
									href: `/articles/${leadStory.slug}`,
									className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A3412] hover:underline whitespace-nowrap",
									children: ["Read full dispatch", /* @__PURE__ */ jsx(ArrowRight, {
										className: "w-3.5 h-3.5",
										"aria-hidden": "true"
									})]
								})]
							})
						]
					}), /* @__PURE__ */ jsxs("aside", {
						"aria-labelledby": "latest-sidebar-heading",
						className: "lg:col-span-4 lg:border-l lg:border-[#E5E0D8] lg:pl-8",
						children: [
							/* @__PURE__ */ jsx("h2", {
								id: "latest-sidebar-heading",
								className: "text-xs uppercase tracking-widest font-semibold text-[#141413] pb-3 border-b border-[#141413] mb-2",
								children: "Latest Dispatches"
							}),
							/* @__PURE__ */ jsx("div", { children: latestSidebar.map((article) => /* @__PURE__ */ jsx(ArticleCard, {
								article,
								variant: "compact"
							}, article.id)) }),
							/* @__PURE__ */ jsx("div", {
								className: "pt-4 mt-2 border-t border-[#E5E0D8]",
								children: /* @__PURE__ */ jsxs(AppLink, {
									href: "/search",
									className: "inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413] hover:text-[#9A3412]",
									children: ["Browse full archive", /* @__PURE__ */ jsx(ArrowRight, {
										className: "w-3.5 h-3.5",
										"aria-hidden": "true"
									})]
								})
							})
						]
					})]
				}) : /* @__PURE__ */ jsx("div", {
					className: "py-12 text-center text-[#57534E]",
					children: /* @__PURE__ */ jsx("p", {
						className: "font-serif text-xl",
						children: "No dispatches published yet."
					})
				})]
			}),
			/* @__PURE__ */ jsxs("section", {
				"aria-labelledby": "sections-heading",
				className: "max-w-6xl mx-auto px-4 sm:px-6 py-10 border-b border-[#E5E0D8]",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "flex items-baseline justify-between mb-6",
					children: [/* @__PURE__ */ jsx("h2", {
						id: "sections-heading",
						className: "font-serif text-2xl font-semibold text-[#141413]",
						children: "Coverage Desks"
					}), /* @__PURE__ */ jsx(AppLink, {
						href: "/editorial-policy",
						className: "text-xs font-medium text-[#57534E] hover:text-[#9A3412] underline underline-offset-4",
						children: "Editorial standards"
					})]
				}), /* @__PURE__ */ jsx("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5",
					children: catalog.categories.map((cat) => {
						const count = publicArticles.filter((a) => a.categorySlug === cat.slug).length;
						return /* @__PURE__ */ jsxs(AppLink, {
							href: `/category/${cat.slug}`,
							className: "group block p-5 bg-white border border-[#E5E0D8] hover:border-[#9A3412] transition-colors",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "flex items-baseline justify-between mb-2",
								children: [/* @__PURE__ */ jsx("h3", {
									className: "font-serif text-lg font-semibold text-[#141413] group-hover:text-[#9A3412] transition-colors",
									children: cat.name
								}), /* @__PURE__ */ jsx("span", {
									className: "text-xs font-mono tabular-nums text-[#78716C]",
									children: count
								})]
							}), /* @__PURE__ */ jsx("p", {
								className: "text-xs text-[#57534E] leading-relaxed line-clamp-2",
								children: cat.description
							})]
						}, cat.id);
					})
				})]
			}),
			secondaryFeatured.length > 0 ? /* @__PURE__ */ jsxs("section", {
				"aria-labelledby": "featured-reports-heading",
				className: "max-w-6xl mx-auto px-4 sm:px-6 py-12 border-b border-[#E5E0D8]",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "flex items-baseline justify-between mb-8",
					children: [/* @__PURE__ */ jsx("h2", {
						id: "featured-reports-heading",
						className: "font-serif text-2xl sm:text-3xl font-semibold text-[#141413]",
						children: "Featured Investigations"
					}), /* @__PURE__ */ jsx(AppLink, {
						href: "/search",
						className: "text-xs font-semibold text-[#9A3412] hover:underline",
						children: "Search all reports"
					})]
				}), /* @__PURE__ */ jsx("div", {
					className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6",
					children: secondaryFeatured.map((article) => /* @__PURE__ */ jsx(ArticleCard, { article }, article.id))
				})]
			}) : null,
			remainingLatest.length > 0 ? /* @__PURE__ */ jsxs("section", {
				"aria-labelledby": "archive-heading",
				className: "max-w-6xl mx-auto px-4 sm:px-6 py-12",
				children: [/* @__PURE__ */ jsx("h2", {
					id: "archive-heading",
					className: "font-serif text-2xl font-semibold text-[#141413] mb-8",
					children: "More from the Archive"
				}), /* @__PURE__ */ jsx("div", {
					className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6",
					children: remainingLatest.map((article) => /* @__PURE__ */ jsx(ArticleCard, { article }, article.id))
				})]
			}) : null,
			/* @__PURE__ */ jsx(NewsletterBox, {})
		]
	});
}
// src/pages/SearchPage.tsx
function SearchPage({ catalog }) {
	const { search, navigate } = useRouter();
	const params = new URLSearchParams(search);
	const urlQuery = params.get("q") || "";
	const urlCategory = params.get("category") || "";
	const page = Math.max(1, Number(params.get("page") || "1") || 1);
	const [inputValue, setInputValue] = useState(urlQuery);
	useEffect(() => {
		setInputValue(urlQuery);
	}, [urlQuery]);
	const result = searchAndPaginateArticles(catalog.articles, {
		query: urlQuery,
		categorySlug: urlCategory || void 0,
		page,
		pageSize: 6
	});
	const handleSubmit = (e) => {
		e.preventDefault();
		const nextParams = new URLSearchParams();
		if (inputValue.trim()) nextParams.set("q", inputValue.trim());
		if (urlCategory) nextParams.set("category", urlCategory);
		const qs = nextParams.toString();
		navigate(qs ? `/search?${qs}` : "/search");
	};
	const selectCategory = (catSlug) => {
		const nextParams = new URLSearchParams();
		if (inputValue.trim()) nextParams.set("q", inputValue.trim());
		if (catSlug) nextParams.set("category", catSlug);
		const qs = nextParams.toString();
		navigate(qs ? `/search?${qs}` : "/search");
	};
	return /* @__PURE__ */ jsxs("main", {
		className: "min-h-screen",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-14",
			children: [
				/* @__PURE__ */ jsx(Breadcrumbs, { items: [{
					name: "Home",
					path: "/"
				}, {
					name: "Search",
					path: "/search"
				}] }),
				/* @__PURE__ */ jsxs("header", {
					className: "pb-8 mb-8 border-b border-[#E5E0D8]",
					children: [
						/* @__PURE__ */ jsx("h1", {
							className: "font-serif text-3xl sm:text-4xl font-bold text-[#141413] mb-4",
							children: "Search the Archive"
						}),
						/* @__PURE__ */ jsxs("form", {
							onSubmit: handleSubmit,
							role: "search",
							className: "flex flex-col sm:flex-row gap-3 max-w-2xl mb-6",
							children: [
								/* @__PURE__ */ jsx("label", {
									htmlFor: "archive-search-input",
									className: "sr-only",
									children: "Search articles by headline, topic, or keyword"
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "relative flex-1",
									children: [/* @__PURE__ */ jsx(Search, {
										className: "w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2",
										"aria-hidden": "true"
									}), /* @__PURE__ */ jsx("input", {
										id: "archive-search-input",
										type: "search",
										value: inputValue,
										onChange: (e) => setInputValue(e.target.value),
										placeholder: "Search silicon, grid storage, light rail, archives...",
										className: "w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#D6CEBE] text-[#141413] placeholder:text-[#78716C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
									})]
								}),
								/* @__PURE__ */ jsx("button", {
									type: "submit",
									className: "px-5 py-2.5 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer",
									children: "Search"
								})
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							role: "group",
							"aria-label": "Filter results by desk",
							children: [/* @__PURE__ */ jsx("button", {
								type: "button",
								onClick: () => selectCategory(""),
								className: `px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${!urlCategory ? "bg-[#141413] text-white border-[#141413]" : "bg-white text-[#44403C] border-[#D6CEBE] hover:border-[#141413]"}`,
								children: "All Desks"
							}), catalog.categories.map((cat) => /* @__PURE__ */ jsx("button", {
								type: "button",
								onClick: () => selectCategory(cat.slug),
								className: `px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${urlCategory === cat.slug ? "bg-[#141413] text-white border-[#141413]" : "bg-white text-[#44403C] border-[#D6CEBE] hover:border-[#141413]"}`,
								children: cat.name
							}, cat.id))]
						})
					]
				}),
				/* @__PURE__ */ jsxs("p", {
					className: "text-xs font-mono tabular-nums text-[#57534E] mb-6",
					children: [
						result.total,
						" ",
						result.total === 1 ? "dispatch" : "dispatches",
						" matched",
						urlQuery ? ` for "${urlQuery}"` : ""
					]
				}),
				result.items.length > 0 ? /* @__PURE__ */ jsx("div", {
					className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6",
					children: result.items.map((article) => /* @__PURE__ */ jsx(ArticleCard, { article }, article.id))
				}) : /* @__PURE__ */ jsxs("div", {
					className: "py-16 text-center bg-white border border-[#E5E0D8]",
					children: [
						/* @__PURE__ */ jsx("h2", {
							className: "font-serif text-xl font-semibold text-[#141413] mb-2",
							children: "No matching dispatches"
						}),
						/* @__PURE__ */ jsx("p", {
							className: "text-sm text-[#57534E] mb-6",
							children: "Try a broader term or reset section filters to browse all reporting."
						}),
						/* @__PURE__ */ jsx(AppLink, {
							href: "/search",
							className: "px-4 py-2 text-sm font-medium bg-[#141413] text-white hover:bg-[#9A3412]",
							children: "Reset Search"
						})
					]
				})
			]
		}), /* @__PURE__ */ jsx(NewsletterBox, {})]
	});
}
// src/App.tsx
var LazyAdminPage = React.lazy(() => import("./assets/AdminPage-KjM02zxE.js"));
function RouteView({ catalog }) {
	const { pathname } = useRouter();
	const cleanPath = normalizePathname(pathname);
	const [clientMounted, setClientMounted] = useState(false);
	useEffect(() => {
		setClientMounted(true);
	}, []);
	if (cleanPath === "/admin" || cleanPath.startsWith("/admin/")) {
		if (!clientMounted) return /* @__PURE__ */ jsx("main", {
			className: "min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6",
			children: /* @__PURE__ */ jsx("p", {
				className: "text-sm text-[#57534E]",
				children: "Loading Editorial Admin Studio..."
			})
		});
		return /* @__PURE__ */ jsx(Suspense, {
			fallback: /* @__PURE__ */ jsx("main", {
				className: "min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6",
				children: /* @__PURE__ */ jsx("p", {
					className: "text-sm text-[#57534E]",
					children: "Loading Editorial Admin Studio..."
				})
			}),
			children: /* @__PURE__ */ jsx(LazyAdminPage, {})
		});
	}
	let pageNode;
	if (cleanPath === "/") pageNode = /* @__PURE__ */ jsx(HomePage, { catalog });
	else if (cleanPath.startsWith("/category/")) {
		const slug = cleanPath.replace("/category/", "");
		pageNode = /* @__PURE__ */ jsx(CategoryPage, {
			slug,
			catalog
		});
	} else if (cleanPath.startsWith("/articles/")) {
		const slug = cleanPath.replace("/articles/", "");
		pageNode = /* @__PURE__ */ jsx(ArticlePage, {
			slug,
			catalog
		});
	} else if (cleanPath.startsWith("/author/")) {
		const slug = cleanPath.replace("/author/", "");
		pageNode = /* @__PURE__ */ jsx(AuthorPage, {
			slug,
			catalog
		});
	} else if (cleanPath === "/search") pageNode = /* @__PURE__ */ jsx(SearchPage, { catalog });
	else if (cleanPath === "/about") pageNode = /* @__PURE__ */ jsx(AboutPage, { catalog });
	else if (cleanPath === "/contact") pageNode = /* @__PURE__ */ jsx(ContactPage, {});
	else if (cleanPath === "/editorial-policy") pageNode = /* @__PURE__ */ jsx(EditorialPolicyPage, {});
	else if (cleanPath === "/privacy-policy") pageNode = /* @__PURE__ */ jsx(PrivacyPolicyPage, {});
	else if (cleanPath === "/terms") pageNode = /* @__PURE__ */ jsx(TermsPage, {});
	else pageNode = /* @__PURE__ */ jsx(NotFoundPage, {
		requestedPath: cleanPath,
		catalog
	});
	return /* @__PURE__ */ jsxs(Fragment, { children: [
		/* @__PURE__ */ jsx(SiteHeader, {}),
		pageNode,
		/* @__PURE__ */ jsx(SiteFooter, {})
	] });
}
function App({ initialUrl = "/", initialBaseUrl = "http://localhost:3000", initialCatalog = SEED_CATALOG }) {
	const [catalog, setCatalog] = useState(initialCatalog);
	useEffect(() => {
		let mounted = true;
		fetchPublicCatalog().then((fresh) => {
			if (mounted) setCatalog(fresh);
		}).catch(() => {});
		return () => {
			mounted = false;
		};
	}, []);
	return /* @__PURE__ */ jsx(ErrorBoundary, { children: /* @__PURE__ */ jsxs(RouterProvider, {
		initialUrl,
		initialBaseUrl,
		catalog,
		children: [/* @__PURE__ */ jsx(RouteView, { catalog }), /* @__PURE__ */ jsx(AnalyticsManager, { siteSettings: catalog.siteSettings })]
	}) });
}
// src/entry-server.tsx
function render(url, catalog, baseUrl) {
	const { meta, statusCode } = resolvePageSeoMeta(url, catalog, baseUrl);
	const headTags = renderHeadTagsHtml(meta);
	return {
		html: renderToString(/* @__PURE__ */ jsx(App, {
			initialUrl: url,
			initialBaseUrl: baseUrl,
			initialCatalog: catalog
		})),
		headTags,
		statusCode,
		robotsHeader: meta.robots
	};
}
export { calculateReadingTime as _, SEED_SITE_SETTINGS as a, resolvePageSeoMeta as b, getClientAuth as c, signOutAdmin as d, AppLink as f, buildXmlSitemap as g, buildSlug as h, SEED_SEO_CONFIG as i, handleFirestoreError as l, SITE_NAME as m, fetchPublicCatalog as n, OperationType as o, useRouter as p, SEED_CATALOG as r, render, db as s, formatDisplayDate as t, signInWithGoogleAdmin as u, isArticlePubliclyVisible as v, sanitizeEditorialHtml as x, normalizePathname as y };
