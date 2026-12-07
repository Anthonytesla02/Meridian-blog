import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { AlertTriangle, ArrowLeft, Bold, CheckCircle2, Code, ExternalLink, FileText, FolderOpen, Heading2, Heading3, History, Image as Image$1, Italic, LayoutDashboard, Link, List, ListOrdered, LogOut, Mail, Plus, Quote, RefreshCw, RotateCcw, Settings, ShieldAlert, ShieldCheck, Sparkles, Tags, Trash2, Upload, Users } from "lucide-react";
import { _ as calculateReadingTime, a as SEED_SITE_SETTINGS, b as resolvePageSeoMeta, c as getClientAuth, d as signOutAdmin, f as AppLink, g as buildXmlSitemap, h as buildSlug, i as SEED_SEO_CONFIG, l as handleFirestoreError, m as SITE_NAME, n as fetchPublicCatalog, o as OperationType, p as useRouter, r as SEED_CATALOG, s as db, t as formatDisplayDate, u as signInWithGoogleAdmin, v as isArticlePubliclyVisible, x as sanitizeEditorialHtml, y as normalizePathname } from "../entry-server.js";
import { Timestamp, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";
import { jsx, jsxs } from "react/jsx-runtime";
// src/lib/firestoreAdmin.ts
function toIso(val, fallback = (/* @__PURE__ */ new Date()).toISOString()) {
	if (!val) return fallback;
	if (typeof val === "string") return val;
	if (val instanceof Timestamp) return val.toDate().toISOString();
	if (typeof val === "object" && val !== null && "seconds" in val) return (/* @__PURE__ */ new Date(Number(val.seconds) * 1e3)).toISOString();
	return fallback;
}
function makeDocId(prefix, slugOrHint) {
	const clean = (slugOrHint || "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
	return clean ? `${prefix}-${clean}`.slice(0, 120) : `${prefix}-${Date.now()}`;
}
async function invalidateServerCache() {
	try {
		const token = await getClientAuth().currentUser?.getIdToken();
		if (!token) return;
		await fetch("/api/cache/invalidate", {
			method: "POST",
			headers: { Authorization: `Bearer ${token}` }
		});
	} catch {}
}
async function checkIsVerifiedAdmin(user) {
	if (!user || !user.emailVerified) return false;
	if (user.email === "marywayo70@gmail.com") return true;
	try {
		return (await getDoc(doc(db, "admins", user.uid))).exists();
	} catch {
		return false;
	}
}
async function syncAdminProfile(user) {
	if (!user.emailVerified || !user.email) return;
	const adminRef = doc(db, "admins", user.uid);
	try {
		if (!(await getDoc(adminRef)).exists() && user.email === "marywayo70@gmail.com") await setDoc(adminRef, {
			email: user.email.slice(0, 160),
			displayName: (user.displayName || "Managing Editor").slice(0, 100),
			role: "admin",
			createdAt: serverTimestamp()
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, `admins/${user.uid}`);
	}
}
async function listAllAdminArticles() {
	try {
		return (await getDocs(query(collection(db, "articles"), orderBy("updatedAt", "desc"), limit(100)))).docs.map((d) => {
			const data = d.data();
			return {
				id: d.id,
				title: String(data.title || ""),
				slug: String(data.slug || d.id),
				excerpt: String(data.excerpt || ""),
				contentHtml: String(data.contentHtml || ""),
				status: data.status || "draft",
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
				featuredImageAlt: String(data.featuredImageAlt || ""),
				featuredImageCaption: data.featuredImageCaption ? String(data.featuredImageCaption) : void 0,
				seoTitle: String(data.seoTitle || ""),
				seoDescription: String(data.seoDescription || ""),
				canonicalUrl: data.canonicalUrl ? String(data.canonicalUrl) : void 0,
				noIndex: Boolean(data.noIndex),
				internalLinks: Array.isArray(data.internalLinks) ? data.internalLinks.map(String) : [],
				readingTimeMinutes: Number(data.readingTimeMinutes || 4),
				publishedAt: data.publishedAt ? String(data.publishedAt) : void 0,
				scheduledFor: data.scheduledFor ? String(data.scheduledFor) : void 0,
				createdByUid: String(data.createdByUid || ""),
				createdAt: toIso(data.createdAt),
				updatedAt: toIso(data.updatedAt)
			};
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, "articles");
	}
}
async function saveAdminArticle(input, user, changeSummary) {
	const slug = buildSlug(input.slug || input.title);
	const articleId = input.id || makeDocId("art", slug);
	const sanitizedHtml = sanitizeEditorialHtml(input.contentHtml);
	const readingTimeMinutes = calculateReadingTime(sanitizedHtml);
	const payload = {
		title: input.title.trim().slice(0, 180),
		slug,
		excerpt: input.excerpt.trim().slice(0, 400),
		contentHtml: sanitizedHtml.slice(0, 12e4),
		status: input.status,
		featured: Boolean(input.featured),
		categorySlug: buildSlug(input.categorySlug),
		categoryName: input.categoryName.trim().slice(0, 80),
		tagSlugs: input.tagSlugs.slice(0, 10).map((t) => buildSlug(t)).filter(Boolean),
		authorId: input.authorId,
		authorName: input.authorName.trim().slice(0, 100),
		authorSlug: buildSlug(input.authorSlug),
		featuredImageUrl: (input.featuredImageUrl || "").trim().slice(0, 1e3),
		featuredImageAlt: (input.featuredImageAlt || input.title).trim().slice(0, 220),
		seoTitle: (input.seoTitle || input.title).trim().slice(0, 120),
		seoDescription: (input.seoDescription || input.excerpt).trim().slice(0, 260),
		noIndex: Boolean(input.noIndex),
		internalLinks: input.internalLinks.slice(0, 20).map((l) => l.trim()).filter(Boolean),
		readingTimeMinutes,
		updatedAt: serverTimestamp()
	};
	if (input.featuredImageWebpUrl) payload.featuredImageWebpUrl = input.featuredImageWebpUrl.slice(0, 1e3);
	if (input.featuredImageAvifUrl) payload.featuredImageAvifUrl = input.featuredImageAvifUrl.slice(0, 1e3);
	if (input.featuredImageCaption) payload.featuredImageCaption = input.featuredImageCaption.slice(0, 300);
	if (input.canonicalUrl) payload.canonicalUrl = input.canonicalUrl.slice(0, 500);
	if (input.status === "published") payload.publishedAt = input.publishedAt || (/* @__PURE__ */ new Date()).toISOString();
	if (input.status === "scheduled" && input.scheduledFor) payload.scheduledFor = input.scheduledFor;
	const docRef = doc(db, "articles", articleId);
	try {
		const existingSnap = await getDoc(docRef);
		const nextVersion = (await getDocs(query(collection(db, "articles", articleId, "revisions"), limit(50)))).size + 1;
		if (!existingSnap.exists()) {
			payload.createdByUid = user.uid;
			payload.createdAt = serverTimestamp();
			await setDoc(docRef, payload);
		} else {
			const existingData = existingSnap.data();
			payload.createdByUid = existingData.createdByUid;
			payload.createdAt = existingData.createdAt;
			await setDoc(docRef, payload);
		}
		const revId = `rev-v${nextVersion}-${Date.now()}`;
		await setDoc(doc(db, "articles", articleId, "revisions", revId), {
			articleId,
			versionNumber: nextVersion,
			title: payload.title,
			excerpt: payload.excerpt,
			contentHtml: payload.contentHtml,
			seoTitle: payload.seoTitle,
			seoDescription: payload.seoDescription,
			status: payload.status,
			editorUid: user.uid,
			editorName: (user.displayName || user.email || "Editor").slice(0, 100),
			changeSummary: (changeSummary || (existingSnap.exists() ? "Editorial update" : "Initial draft")).slice(0, 240),
			createdAt: serverTimestamp()
		});
		await invalidateServerCache();
		return articleId;
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, `articles/${articleId}`);
	}
}
async function deleteAdminArticle(articleId) {
	try {
		await deleteDoc(doc(db, "articles", articleId));
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.DELETE, `articles/${articleId}`);
	}
}
async function listArticleRevisions(articleId) {
	try {
		return (await getDocs(query(collection(db, "articles", articleId, "revisions"), orderBy("versionNumber", "desc"), limit(25)))).docs.map((d) => {
			const data = d.data();
			return {
				id: d.id,
				articleId: String(data.articleId || articleId),
				versionNumber: Number(data.versionNumber || 1),
				title: String(data.title || ""),
				excerpt: String(data.excerpt || ""),
				contentHtml: String(data.contentHtml || ""),
				seoTitle: data.seoTitle ? String(data.seoTitle) : void 0,
				seoDescription: data.seoDescription ? String(data.seoDescription) : void 0,
				status: data.status || "draft",
				editorUid: String(data.editorUid || ""),
				editorName: String(data.editorName || ""),
				changeSummary: String(data.changeSummary || ""),
				createdAt: toIso(data.createdAt)
			};
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, `articles/${articleId}/revisions`);
	}
}
async function saveCategory(input) {
	const slug = buildSlug(input.slug || input.name);
	const id = input.id || makeDocId("cat", slug);
	const ref = doc(db, "categories", id);
	try {
		const snap = await getDoc(ref);
		await setDoc(ref, {
			name: input.name.trim().slice(0, 80),
			slug,
			description: input.description.trim().slice(0, 300),
			seoTitle: (input.seoTitle || input.name).trim().slice(0, 120),
			seoDescription: (input.seoDescription || input.description).trim().slice(0, 260),
			sortOrder: Number(input.sortOrder || 10),
			createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
			updatedAt: serverTimestamp()
		});
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, `categories/${id}`);
	}
}
async function deleteCategory(id) {
	try {
		await deleteDoc(doc(db, "categories", id));
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.DELETE, `categories/${id}`);
	}
}
async function saveTag(input) {
	const slug = buildSlug(input.slug || input.name);
	const id = input.id || makeDocId("tag", slug);
	const ref = doc(db, "tags", id);
	try {
		const snap = await getDoc(ref);
		const payload = {
			name: input.name.trim().slice(0, 60),
			slug,
			createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
			updatedAt: serverTimestamp()
		};
		if (input.description) payload.description = input.description.trim().slice(0, 240);
		await setDoc(ref, payload);
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, `tags/${id}`);
	}
}
async function deleteTag(id) {
	try {
		await deleteDoc(doc(db, "tags", id));
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.DELETE, `tags/${id}`);
	}
}
async function saveAuthor(input) {
	const slug = buildSlug(input.slug || input.name);
	const id = input.id || makeDocId("author", slug);
	const ref = doc(db, "authors", id);
	try {
		const snap = await getDoc(ref);
		const payload = {
			name: input.name.trim().slice(0, 100),
			slug,
			role: input.role.trim().slice(0, 100),
			bio: input.bio.trim().slice(0, 800),
			avatarUrl: input.avatarUrl.trim().slice(0, 1e3),
			avatarAlt: (input.avatarAlt || input.name).trim().slice(0, 200),
			createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
			updatedAt: serverTimestamp()
		};
		if (input.expertise) payload.expertise = input.expertise.trim().slice(0, 200);
		if (input.socialX) payload.socialX = input.socialX.trim().slice(0, 200);
		if (input.socialLinkedin) payload.socialLinkedin = input.socialLinkedin.trim().slice(0, 200);
		if (input.websiteUrl) payload.websiteUrl = input.websiteUrl.trim().slice(0, 200);
		await setDoc(ref, payload);
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, `authors/${id}`);
	}
}
async function deleteAuthor(id) {
	try {
		await deleteDoc(doc(db, "authors", id));
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.DELETE, `authors/${id}`);
	}
}
async function saveRedirect(input) {
	const id = input.id || makeDocId("red", input.sourcePath);
	const ref = doc(db, "redirects", id);
	const sourcePath = input.sourcePath.startsWith("/") ? input.sourcePath.trim() : `/${input.sourcePath.trim()}`;
	try {
		const snap = await getDoc(ref);
		const payload = {
			sourcePath: sourcePath.slice(0, 240),
			targetPath: input.targetPath.trim().slice(0, 240),
			statusCode: input.statusCode === 302 ? 302 : 301,
			active: Boolean(input.active),
			createdAt: snap.exists() ? snap.data().createdAt : serverTimestamp(),
			updatedAt: serverTimestamp()
		};
		if (input.notes) payload.notes = input.notes.trim().slice(0, 240);
		await setDoc(ref, payload);
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, `redirects/${id}`);
	}
}
async function deleteRedirect(id) {
	try {
		await deleteDoc(doc(db, "redirects", id));
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.DELETE, `redirects/${id}`);
	}
}
async function listMediaAssets() {
	try {
		return (await getDocs(query(collection(db, "media"), orderBy("createdAt", "desc"), limit(50)))).docs.map((d) => {
			const data = d.data();
			return {
				id: d.id,
				title: String(data.title || ""),
				url: String(data.url || ""),
				webpUrl: data.webpUrl ? String(data.webpUrl) : void 0,
				avifUrl: data.avifUrl ? String(data.avifUrl) : void 0,
				alt: String(data.alt || ""),
				width: Number(data.width || 1200),
				height: Number(data.height || 800),
				mimeType: String(data.mimeType || "image/webp"),
				sizeBytes: Number(data.sizeBytes || 0),
				uploadedByUid: String(data.uploadedByUid || ""),
				createdAt: toIso(data.createdAt)
			};
		});
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, "media");
	}
}
async function saveMediaAssetRecord(asset, user) {
	const id = makeDocId("med", asset.title);
	try {
		await setDoc(doc(db, "media", id), {
			title: asset.title.slice(0, 120),
			url: asset.url.slice(0, 1e3),
			...asset.webpUrl ? { webpUrl: asset.webpUrl.slice(0, 1e3) } : {},
			...asset.avifUrl ? { avifUrl: asset.avifUrl.slice(0, 1e3) } : {},
			alt: asset.alt.slice(0, 220),
			width: Math.max(1, asset.width),
			height: Math.max(1, asset.height),
			mimeType: asset.mimeType.slice(0, 80),
			sizeBytes: Math.max(1, asset.sizeBytes),
			uploadedByUid: user.uid,
			createdAt: serverTimestamp()
		});
		return {
			...asset,
			id,
			uploadedByUid: user.uid,
			createdAt: (/* @__PURE__ */ new Date()).toISOString()
		};
	} catch (error) {
		handleFirestoreError(error, OperationType.CREATE, `media/${id}`);
	}
}
async function listSubscribersAndMessages() {
	try {
		const [subSnap, msgSnap] = await Promise.all([getDocs(query(collection(db, "newsletter_subscribers"), orderBy("createdAt", "desc"), limit(50))), getDocs(query(collection(db, "contact_messages"), orderBy("createdAt", "desc"), limit(50)))]);
		return {
			subscribers: subSnap.docs.map((d) => ({
				id: d.id,
				email: String(d.data().email || ""),
				sourcePage: String(d.data().sourcePage || "/"),
				createdAt: toIso(d.data().createdAt)
			})),
			messages: msgSnap.docs.map((d) => ({
				id: d.id,
				name: String(d.data().name || ""),
				email: String(d.data().email || ""),
				topic: String(d.data().topic || ""),
				message: String(d.data().message || ""),
				createdAt: toIso(d.data().createdAt)
			}))
		};
	} catch (error) {
		handleFirestoreError(error, OperationType.LIST, "newsletter_subscribers|contact_messages");
	}
}
async function publishStarterCatalogToFirestore(user) {
	const batch = writeBatch(db);
	for (const cat of SEED_CATALOG.categories) batch.set(doc(db, "categories", cat.id), {
		name: cat.name,
		slug: cat.slug,
		description: cat.description,
		seoTitle: cat.seoTitle,
		seoDescription: cat.seoDescription,
		sortOrder: cat.sortOrder,
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp()
	});
	for (const tag of SEED_CATALOG.tags) batch.set(doc(db, "tags", tag.id), {
		name: tag.name,
		slug: tag.slug,
		description: tag.description || "",
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp()
	});
	for (const author of SEED_CATALOG.authors) batch.set(doc(db, "authors", author.id), {
		name: author.name,
		slug: author.slug,
		role: author.role,
		bio: author.bio,
		avatarUrl: author.avatarUrl,
		avatarAlt: author.avatarAlt,
		expertise: author.expertise || "",
		socialX: author.socialX || "",
		socialLinkedin: author.socialLinkedin || "",
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp()
	});
	for (const red of SEED_CATALOG.redirects) batch.set(doc(db, "redirects", red.id), {
		sourcePath: red.sourcePath,
		targetPath: red.targetPath,
		statusCode: red.statusCode,
		active: red.active,
		notes: red.notes || "",
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp()
	});
	for (const art of SEED_CATALOG.articles) batch.set(doc(db, "articles", art.id), {
		title: art.title,
		slug: art.slug,
		excerpt: art.excerpt,
		contentHtml: art.contentHtml,
		status: art.status,
		featured: art.featured,
		categorySlug: art.categorySlug,
		categoryName: art.categoryName,
		tagSlugs: art.tagSlugs,
		authorId: art.authorId,
		authorName: art.authorName,
		authorSlug: art.authorSlug,
		featuredImageUrl: art.featuredImageUrl,
		featuredImageAlt: art.featuredImageAlt,
		featuredImageCaption: art.featuredImageCaption || "",
		seoTitle: art.seoTitle,
		seoDescription: art.seoDescription,
		noIndex: art.noIndex,
		internalLinks: art.internalLinks,
		readingTimeMinutes: art.readingTimeMinutes,
		publishedAt: art.publishedAt || (/* @__PURE__ */ new Date()).toISOString(),
		createdByUid: user.uid,
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp()
	});
	batch.set(doc(db, "site_settings", "default"), {
		siteName: SEED_SITE_SETTINGS.siteName,
		tagline: SEED_SITE_SETTINGS.tagline,
		publisherUrl: SEED_SITE_SETTINGS.publisherUrl,
		logoUrl: SEED_SITE_SETTINGS.logoUrl,
		defaultAuthorId: SEED_SITE_SETTINGS.defaultAuthorId,
		postsPerPage: SEED_SITE_SETTINGS.postsPerPage,
		ga4MeasurementId: SEED_SITE_SETTINGS.ga4MeasurementId,
		gtmContainerId: SEED_SITE_SETTINGS.gtmContainerId,
		gscVerificationToken: SEED_SITE_SETTINGS.gscVerificationToken,
		consentRequired: SEED_SITE_SETTINGS.consentRequired,
		consentBannerText: SEED_SITE_SETTINGS.consentBannerText,
		updatedAt: serverTimestamp()
	});
	batch.set(doc(db, "seo_config", "default"), {
		titleTemplate: SEED_SEO_CONFIG.titleTemplate,
		defaultTitle: SEED_SEO_CONFIG.defaultTitle,
		defaultDescription: SEED_SEO_CONFIG.defaultDescription,
		defaultOgImage: SEED_SEO_CONFIG.defaultOgImage,
		defaultRobots: SEED_SEO_CONFIG.defaultRobots,
		twitterHandle: SEED_SEO_CONFIG.twitterHandle,
		enableOrganizationSchema: SEED_SEO_CONFIG.enableOrganizationSchema,
		enableWebsiteSchema: SEED_SEO_CONFIG.enableWebsiteSchema,
		sitemapChangeFreq: SEED_SEO_CONFIG.sitemapChangeFreq,
		updatedAt: serverTimestamp()
	});
	try {
		await batch.commit();
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, "starter-catalog-batch");
	}
}
async function saveSiteSettings(input) {
	const ga4 = input.ga4MeasurementId.trim().toUpperCase();
	const gtm = input.gtmContainerId.trim().toUpperCase();
	const gsc = input.gscVerificationToken.trim();
	if (ga4 && !/^G-[A-Z0-9]+$/.test(ga4)) throw new Error("GA4 Measurement ID must match format G-XXXXXXXXXX.");
	if (gtm && !/^GTM-[A-Z0-9]+$/.test(gtm)) throw new Error("GTM Container ID must match format GTM-XXXXXXX.");
	if (gsc && !/^[a-zA-Z0-9_-]+$/.test(gsc)) throw new Error("Google Search Console verification token may only contain letters, numbers, hyphens, and underscores.");
	try {
		await setDoc(doc(db, "site_settings", "default"), {
			siteName: input.siteName.trim().slice(0, 100),
			tagline: input.tagline.trim().slice(0, 200),
			publisherUrl: input.publisherUrl.trim().slice(0, 1e3),
			logoUrl: input.logoUrl.trim().slice(0, 1e3),
			defaultAuthorId: input.defaultAuthorId.trim(),
			postsPerPage: Math.min(50, Math.max(3, Number(input.postsPerPage) || 9)),
			ga4MeasurementId: ga4.slice(0, 32),
			gtmContainerId: gtm.slice(0, 32),
			gscVerificationToken: gsc.slice(0, 128),
			consentRequired: Boolean(input.consentRequired),
			consentBannerText: input.consentBannerText.trim().slice(0, 400),
			updatedAt: serverTimestamp()
		});
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, "site_settings/default");
	}
}
async function saveSeoConfig(input) {
	try {
		await setDoc(doc(db, "seo_config", "default"), {
			titleTemplate: input.titleTemplate.trim().slice(0, 120),
			defaultTitle: input.defaultTitle.trim().slice(0, 140),
			defaultDescription: input.defaultDescription.trim().slice(0, 300),
			defaultOgImage: input.defaultOgImage.trim().slice(0, 1e3),
			defaultRobots: input.defaultRobots.trim().slice(0, 80),
			twitterHandle: input.twitterHandle.trim().slice(0, 60),
			enableOrganizationSchema: Boolean(input.enableOrganizationSchema),
			enableWebsiteSchema: Boolean(input.enableWebsiteSchema),
			sitemapChangeFreq: input.sitemapChangeFreq,
			updatedAt: serverTimestamp()
		});
		await invalidateServerCache();
	} catch (error) {
		handleFirestoreError(error, OperationType.WRITE, "seo_config/default");
	}
}
// src/components/admin/AiSeoAssistantPanel.tsx
function AiSeoAssistantPanel({ title, excerpt, contentHtml, categoryName, featuredImageCaption, featuredImageAlt, otherArticles, onApplyHeadline, onApplyExcerpt, onInsertOutlineHtml, onApplySeoTitle, onApplyMetaDescription, onApplyImageAlt, onAddInternalLink }) {
	const [topicInput, setTopicInput] = useState("");
	const [activeMode, setActiveMode] = useState(null);
	const [loading, setLoading] = useState(false);
	const [errorMsg, setErrorMsg] = useState("");
	const [outlineData, setOutlineData] = useState(null);
	const [keywordsData, setKeywordsData] = useState(null);
	const [optimizeData, setOptimizeData] = useState(null);
	const runAssist = async (mode) => {
		const queryTopic = topicInput.trim() || title.trim();
		if (queryTopic.length < 3) {
			setErrorMsg("Enter a working headline or topic (at least 3 characters) first.");
			return;
		}
		setLoading(true);
		setActiveMode(mode);
		setErrorMsg("");
		try {
			const token = await getClientAuth().currentUser?.getIdToken();
			if (!token) throw new Error("Editorial session token unavailable. Please re-authenticate.");
			const resp = await fetch("/api/ai/seo-assist", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify({
					mode,
					topicOrTitle: queryTopic,
					excerpt,
					contentHtml,
					categoryName,
					featuredImageCaption,
					currentImageAlt: featuredImageAlt,
					existingArticles: otherArticles.slice(0, 30).map((a) => ({
						slug: a.slug,
						title: a.title,
						categoryName: a.categoryName,
						excerpt: a.excerpt
					}))
				})
			});
			const json = await resp.json();
			if (!resp.ok) throw new Error(json.error || "AI SEO Assistant request failed.");
			if (mode === "outline") setOutlineData(json.result);
			if (mode === "keywords") setKeywordsData(json.result);
			if (mode === "optimize_seo") setOptimizeData(json.result);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Unable to reach AI SEO Assistant.");
		} finally {
			setLoading(false);
		}
	};
	return /* @__PURE__ */ jsxs("section", {
		"aria-label": "AI Writing and SEO Assistant",
		className: "bg-white border border-[#E5E0D8] p-6 space-y-5",
		children: [
			/* @__PURE__ */ jsx("div", {
				className: "flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5E0D8]",
				children: /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsxs("h3", {
					className: "font-serif text-lg font-semibold text-[#141413] inline-flex items-center gap-2",
					children: [/* @__PURE__ */ jsx(Sparkles, {
						className: "w-4 h-4 text-[#9A3412]",
						"aria-hidden": "true"
					}), "AI Writing & SEO Assistant"]
				}), /* @__PURE__ */ jsx("p", {
					className: "text-xs text-[#57534E] mt-0.5",
					children: "Suggestions are generated for human editorial review and never auto-published. Verify all facts from primary records."
				})] })
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "space-y-3",
				children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					htmlFor: "ai-topic-input",
					className: "block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1",
					children: "Topic or Working Angle (defaults to Headline)"
				}), /* @__PURE__ */ jsx("input", {
					id: "ai-topic-input",
					type: "text",
					value: topicInput,
					onChange: (e) => setTopicInput(e.target.value),
					placeholder: title || "e.g., Municipal heat-pump district grids in Northern Europe",
					className: "w-full px-3 py-2 text-xs border border-[#D6CEBE] bg-[#FBF9F5]"
				})] }), /* @__PURE__ */ jsxs("div", {
					className: "flex flex-wrap gap-2",
					children: [
						/* @__PURE__ */ jsx("button", {
							type: "button",
							disabled: loading,
							onClick: () => runAssist("outline"),
							className: "px-3.5 py-2 text-xs font-semibold border border-[#141413] bg-white text-[#141413] hover:bg-[#F5F1E9] disabled:opacity-60 cursor-pointer",
							children: loading && activeMode === "outline" ? "Generating Outline..." : "Generate Outline"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							disabled: loading,
							onClick: () => runAssist("keywords"),
							className: "px-3.5 py-2 text-xs font-semibold border border-[#141413] bg-white text-[#141413] hover:bg-[#F5F1E9] disabled:opacity-60 cursor-pointer",
							children: loading && activeMode === "keywords" ? "Analyzing Intent..." : "Keyword & Intent Analysis"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							disabled: loading,
							onClick: () => runAssist("optimize_seo"),
							className: "px-3.5 py-2 text-xs font-semibold bg-[#9A3412] text-white hover:bg-[#7C2D12] disabled:opacity-60 cursor-pointer",
							children: loading && activeMode === "optimize_seo" ? "Running Full SEO Review..." : "Full SEO, Readability & Link Audit"
						})
					]
				})]
			}),
			errorMsg ? /* @__PURE__ */ jsx("div", {
				role: "alert",
				className: "p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]",
				children: errorMsg
			}) : null,
			outlineData ? /* @__PURE__ */ jsxs("div", {
				className: "p-4 bg-[#FBF9F5] border border-[#E5E0D8] space-y-3 text-xs",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ jsx("p", {
							className: "font-serif text-base font-semibold text-[#141413]",
							children: "Proposed Article Outline"
						}), /* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap gap-2",
							children: [
								/* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => onApplyHeadline(outlineData.suggestedHeadline),
									className: "px-2.5 py-1 border border-[#D6CEBE] bg-white hover:border-[#141413] cursor-pointer",
									children: "Use Headline"
								}),
								/* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => onApplyExcerpt(outlineData.suggestedExcerpt),
									className: "px-2.5 py-1 border border-[#D6CEBE] bg-white hover:border-[#141413] cursor-pointer",
									children: "Use Excerpt"
								}),
								/* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => onInsertOutlineHtml(outlineData.outlineHtml),
									className: "px-2.5 py-1 bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer",
									children: "Insert Outline into Draft"
								})
							]
						})]
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "text-[#44403C]",
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "font-semibold",
								children: "Suggested Headline:"
							}),
							" ",
							outlineData.suggestedHeadline
						]
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "text-[#44403C]",
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "font-semibold",
								children: "Suggested Deck:"
							}),
							" ",
							outlineData.suggestedExcerpt
						]
					}),
					/* @__PURE__ */ jsx("div", {
						className: "space-y-2 pt-2 border-t border-[#E5E0D8]",
						children: outlineData.sections.map((sec, idx) => /* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-3 space-y-1",
							children: [
								/* @__PURE__ */ jsxs("p", {
									className: "font-semibold text-[#141413]",
									children: ["H2: ", sec.heading]
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-[#57534E]",
									children: sec.focus
								}),
								sec.subheadings.length > 0 ? /* @__PURE__ */ jsxs("p", {
									className: "text-[#57534E]",
									children: ["H3s: ", sec.subheadings.join(" · ")]
								}) : null,
								sec.questionsToVerify.length > 0 ? /* @__PURE__ */ jsx("ul", {
									className: "list-disc pl-4 text-[#9A3412]",
									children: sec.questionsToVerify.map((q, qIdx) => /* @__PURE__ */ jsxs("li", { children: ["Verify: ", q] }, qIdx))
								}) : null
							]
						}, idx))
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-[11px] text-[#78716C]",
						children: outlineData.editorialVerificationNotice
					})
				]
			}) : null,
			keywordsData ? /* @__PURE__ */ jsxs("div", {
				className: "p-4 bg-[#FBF9F5] border border-[#E5E0D8] space-y-3 text-xs",
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "font-serif text-base font-semibold text-[#141413]",
						children: "Keyword & Search Intent Analysis"
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-3",
							children: [
								/* @__PURE__ */ jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[#78716C]",
									children: "Primary Keyword"
								}),
								/* @__PURE__ */ jsx("p", {
									className: "font-semibold text-sm text-[#141413] mt-0.5",
									children: keywordsData.primaryKeyword
								}),
								/* @__PURE__ */ jsxs("p", {
									className: "text-[11px] text-[#57534E] mt-2",
									children: ["Secondary: ", keywordsData.secondaryKeywords.join(", ")]
								})
							]
						}), /* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-3",
							children: [
								/* @__PURE__ */ jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[#78716C]",
									children: "Search Intent"
								}),
								/* @__PURE__ */ jsx("p", {
									className: "font-semibold text-sm text-[#141413] capitalize mt-0.5",
									children: keywordsData.searchIntent
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-[11px] text-[#57534E] mt-1",
									children: keywordsData.intentExplanation
								})
							]
						})]
					}),
					keywordsData.contentGaps.length > 0 ? /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("p", {
						className: "font-semibold text-[#141413] mb-1",
						children: "Content Gaps to Address"
					}), /* @__PURE__ */ jsx("ul", {
						className: "list-disc pl-4 space-y-1 text-[#44403C]",
						children: keywordsData.contentGaps.map((g, i) => /* @__PURE__ */ jsx("li", { children: g }, i))
					})] }) : null,
					keywordsData.duplicateWarnings.length > 0 ? /* @__PURE__ */ jsxs("div", {
						className: "p-3 bg-[#FFFBEB] border border-[#FDE68A]",
						children: [/* @__PURE__ */ jsx("p", {
							className: "font-semibold text-[#92400E] mb-1",
							children: "Duplicate / Cannibalization Warnings"
						}), /* @__PURE__ */ jsx("ul", {
							className: "space-y-1 text-[#78350F]",
							children: keywordsData.duplicateWarnings.map((w, i) => /* @__PURE__ */ jsxs("li", { children: [
								/* @__PURE__ */ jsxs("span", {
									className: "font-mono uppercase",
									children: [
										"[",
										w.riskLevel,
										"]"
									]
								}),
								" ",
								w.existingTitle,
								" (/",
								w.existingSlug,
								"): ",
								w.reason
							] }, i))
						})]
					}) : null
				]
			}) : null,
			optimizeData ? /* @__PURE__ */ jsxs("div", {
				className: "p-4 bg-[#FBF9F5] border border-[#E5E0D8] space-y-4 text-xs",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "flex flex-wrap items-center justify-between gap-2",
						children: [/* @__PURE__ */ jsx("p", {
							className: "font-serif text-base font-semibold text-[#141413]",
							children: "SEO, Readability & Internal Link Audit"
						}), /* @__PURE__ */ jsxs("span", {
							className: "font-mono text-[#14532D] font-semibold",
							children: [
								"Clarity ",
								optimizeData.readability.clarityScore,
								"/100 · ",
								optimizeData.readability.gradeLevel
							]
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ jsx("p", {
							className: "font-semibold text-[#141413]",
							children: "SEO Title Suggestions (click to apply)"
						}), /* @__PURE__ */ jsx("div", {
							className: "space-y-1.5",
							children: optimizeData.seoTitleSuggestions.map((t, i) => /* @__PURE__ */ jsxs("div", {
								className: "flex items-center justify-between gap-2 bg-white border border-[#E5E0D8] p-2.5",
								children: [/* @__PURE__ */ jsxs("span", {
									className: "text-[#292524]",
									children: [
										t,
										" (",
										t.length,
										" chars)"
									]
								}), /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => onApplySeoTitle(t),
									className: "px-2.5 py-1 border border-[#141413] text-[#141413] hover:bg-[#141413] hover:text-white shrink-0 cursor-pointer",
									children: "Apply SEO Title"
								})]
							}, i))
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ jsx("p", {
							className: "font-semibold text-[#141413]",
							children: "Meta Description Suggestions"
						}), /* @__PURE__ */ jsx("div", {
							className: "space-y-1.5",
							children: optimizeData.metaDescriptionSuggestions.map((d, i) => /* @__PURE__ */ jsxs("div", {
								className: "flex items-start justify-between gap-2 bg-white border border-[#E5E0D8] p-2.5",
								children: [/* @__PURE__ */ jsxs("span", {
									className: "text-[#292524]",
									children: [
										d,
										" (",
										d.length,
										" chars)"
									]
								}), /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => onApplyMetaDescription(d),
									className: "px-2.5 py-1 border border-[#141413] text-[#141413] hover:bg-[#141413] hover:text-white shrink-0 cursor-pointer",
									children: "Apply Meta"
								})]
							}, i))
						})]
					}),
					optimizeData.imageAltSuggestions.length > 0 ? /* @__PURE__ */ jsxs("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ jsx("p", {
							className: "font-semibold text-[#141413]",
							children: "Image Alt Text Suggestions"
						}), /* @__PURE__ */ jsx("div", {
							className: "space-y-1.5",
							children: optimizeData.imageAltSuggestions.map((alt, i) => /* @__PURE__ */ jsxs("div", {
								className: "flex items-center justify-between gap-2 bg-white border border-[#E5E0D8] p-2.5",
								children: [/* @__PURE__ */ jsx("span", {
									className: "text-[#292524]",
									children: alt
								}), /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => onApplyImageAlt(alt),
									className: "px-2.5 py-1 border border-[#D6CEBE] hover:border-[#141413] shrink-0 cursor-pointer",
									children: "Use Alt Text"
								})]
							}, i))
						})]
					}) : null,
					optimizeData.internalLinkSuggestions.length > 0 ? /* @__PURE__ */ jsxs("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ jsx("p", {
							className: "font-semibold text-[#141413]",
							children: "Recommended Internal Links"
						}), /* @__PURE__ */ jsx("div", {
							className: "space-y-1.5",
							children: optimizeData.internalLinkSuggestions.map((link, i) => /* @__PURE__ */ jsxs("div", {
								className: "flex items-start justify-between gap-2 bg-white border border-[#E5E0D8] p-2.5",
								children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsxs("p", {
									className: "font-medium text-[#141413]",
									children: [
										link.targetTitle,
										" ",
										/* @__PURE__ */ jsxs("span", {
											className: "font-mono text-[#78716C]",
											children: [
												"(/articles/",
												link.targetSlug,
												")"
											]
										})
									]
								}), /* @__PURE__ */ jsxs("p", {
									className: "text-[#57534E]",
									children: [
										"Anchor: “",
										link.suggestedAnchorText,
										"” — ",
										link.rationale
									]
								})] }), /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => onAddInternalLink(link.targetSlug, link.suggestedAnchorText),
									className: "px-2.5 py-1 bg-[#141413] text-white hover:bg-[#9A3412] shrink-0 cursor-pointer",
									children: "Add Link"
								})]
							}, i))
						})]
					}) : null,
					/* @__PURE__ */ jsxs("div", {
						className: "grid grid-cols-1 md:grid-cols-2 gap-4",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-3 space-y-1",
							children: [/* @__PURE__ */ jsx("p", {
								className: "font-semibold text-[#141413]",
								children: "Heading & Content Improvements"
							}), /* @__PURE__ */ jsxs("ul", {
								className: "list-disc pl-4 space-y-1 text-[#44403C]",
								children: [optimizeData.headingRecommendations.map((h, i) => /* @__PURE__ */ jsx("li", { children: h }, `h-${i}`)), optimizeData.contentImprovements.map((c, i) => /* @__PURE__ */ jsx("li", { children: c }, `c-${i}`))]
							})]
						}), /* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-3 space-y-1",
							children: [
								/* @__PURE__ */ jsx("p", {
									className: "font-semibold text-[#141413]",
									children: "Readability & Content Gaps"
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-[#57534E]",
									children: optimizeData.readability.summary
								}),
								/* @__PURE__ */ jsxs("ul", {
									className: "list-disc pl-4 space-y-1 text-[#44403C]",
									children: [optimizeData.readability.edits.map((e, i) => /* @__PURE__ */ jsx("li", { children: e }, `r-${i}`)), optimizeData.contentGaps.map((g, i) => /* @__PURE__ */ jsxs("li", { children: ["Gap: ", g] }, `g-${i}`))]
								})
							]
						})]
					}),
					optimizeData.duplicateWarnings.length > 0 ? /* @__PURE__ */ jsxs("div", {
						className: "p-3 bg-[#FFFBEB] border border-[#FDE68A]",
						children: [/* @__PURE__ */ jsx("p", {
							className: "font-semibold text-[#92400E] mb-1",
							children: "Duplicate Content Check"
						}), /* @__PURE__ */ jsx("ul", {
							className: "space-y-1 text-[#78350F]",
							children: optimizeData.duplicateWarnings.map((w, i) => /* @__PURE__ */ jsxs("li", { children: [
								/* @__PURE__ */ jsxs("span", {
									className: "font-mono uppercase",
									children: [
										"[",
										w.riskLevel,
										"]"
									]
								}),
								" ",
								w.existingTitle,
								": ",
								w.reason
							] }, i))
						})]
					}) : null
				]
			}) : null
		]
	});
}
// src/components/admin/RichTextEditor.tsx
function RichTextEditor({ value, onChange, availableArticles }) {
	const editorRef = useRef(null);
	const [sourceMode, setSourceMode] = useState(false);
	const [linkPickerOpen, setLinkPickerOpen] = useState(false);
	const [customHref, setCustomHref] = useState("");
	const [customAnchor, setCustomAnchor] = useState("");
	useEffect(() => {
		if (!sourceMode && editorRef.current && editorRef.current.innerHTML !== value) editorRef.current.innerHTML = value || "<p></p>";
	}, [value, sourceMode]);
	const exec = (command, arg) => {
		if (sourceMode) return;
		editorRef.current?.focus();
		document.execCommand(command, false, arg);
		if (editorRef.current) onChange(sanitizeEditorialHtml(editorRef.current.innerHTML));
	};
	const insertInternalLink = (slug, title) => {
		const html = `<a href="/articles/${slug}">${customAnchor.trim() || title}</a>`;
		if (sourceMode) onChange(`${value}\n<p>${html}</p>`);
		else {
			editorRef.current?.focus();
			document.execCommand("insertHTML", false, html);
			if (editorRef.current) onChange(sanitizeEditorialHtml(editorRef.current.innerHTML));
		}
		setLinkPickerOpen(false);
		setCustomAnchor("");
	};
	const insertCustomUrl = (e) => {
		e.preventDefault();
		if (!customHref.trim()) return;
		const label = customAnchor.trim() || customHref.trim();
		const html = `<a href="${customHref.trim()}">${label}</a>`;
		if (sourceMode) onChange(`${value}\n<p>${html}</p>`);
		else {
			editorRef.current?.focus();
			document.execCommand("insertHTML", false, html);
			if (editorRef.current) onChange(sanitizeEditorialHtml(editorRef.current.innerHTML));
		}
		setLinkPickerOpen(false);
		setCustomHref("");
		setCustomAnchor("");
	};
	return /* @__PURE__ */ jsxs("div", {
		className: "border border-[#D6CEBE] bg-white",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F5F1E9] border-b border-[#D6CEBE]",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "flex flex-wrap items-center gap-1",
					children: [
						/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => exec("formatBlock", "<h2>"),
							disabled: sourceMode,
							title: "Heading 2",
							"aria-label": "Heading 2",
							className: "p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer",
							children: /* @__PURE__ */ jsx(Heading2, {
								className: "w-4 h-4",
								"aria-hidden": "true"
							})
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => exec("formatBlock", "<h3>"),
							disabled: sourceMode,
							title: "Heading 3",
							"aria-label": "Heading 3",
							className: "p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer",
							children: /* @__PURE__ */ jsx(Heading3, {
								className: "w-4 h-4",
								"aria-hidden": "true"
							})
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => exec("bold"),
							disabled: sourceMode,
							title: "Bold",
							"aria-label": "Bold",
							className: "p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer",
							children: /* @__PURE__ */ jsx(Bold, {
								className: "w-4 h-4",
								"aria-hidden": "true"
							})
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => exec("italic"),
							disabled: sourceMode,
							title: "Italic",
							"aria-label": "Italic",
							className: "p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer",
							children: /* @__PURE__ */ jsx(Italic, {
								className: "w-4 h-4",
								"aria-hidden": "true"
							})
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => exec("formatBlock", "<blockquote>"),
							disabled: sourceMode,
							title: "Blockquote",
							"aria-label": "Blockquote",
							className: "p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer",
							children: /* @__PURE__ */ jsx(Quote, {
								className: "w-4 h-4",
								"aria-hidden": "true"
							})
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => exec("insertUnorderedList"),
							disabled: sourceMode,
							title: "Bullet List",
							"aria-label": "Bullet List",
							className: "p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer",
							children: /* @__PURE__ */ jsx(List, {
								className: "w-4 h-4",
								"aria-hidden": "true"
							})
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => exec("insertOrderedList"),
							disabled: sourceMode,
							title: "Ordered List",
							"aria-label": "Ordered List",
							className: "p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer",
							children: /* @__PURE__ */ jsx(ListOrdered, {
								className: "w-4 h-4",
								"aria-hidden": "true"
							})
						}),
						/* @__PURE__ */ jsxs("button", {
							type: "button",
							onClick: () => setLinkPickerOpen((prev) => !prev),
							title: "Insert Internal or External Link",
							"aria-label": "Insert Link",
							className: "inline-flex items-center gap-1 px-2 py-1 text-xs font-medium border border-[#D6CEBE] bg-white hover:border-[#141413] cursor-pointer",
							children: [/* @__PURE__ */ jsx(Link, {
								className: "w-3.5 h-3.5",
								"aria-hidden": "true"
							}), "Insert Link"]
						})
					]
				}), /* @__PURE__ */ jsxs("button", {
					type: "button",
					onClick: () => setSourceMode((prev) => !prev),
					className: "inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono border border-[#D6CEBE] bg-white hover:border-[#141413] cursor-pointer",
					children: [/* @__PURE__ */ jsx(Code, {
						className: "w-3.5 h-3.5",
						"aria-hidden": "true"
					}), sourceMode ? "Visual Editor" : "HTML Source"]
				})]
			}),
			linkPickerOpen ? /* @__PURE__ */ jsxs("div", {
				className: "p-3 bg-[#FBF9F5] border-b border-[#D6CEBE] space-y-3",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
					children: [/* @__PURE__ */ jsx("input", {
						type: "text",
						value: customAnchor,
						onChange: (e) => setCustomAnchor(e.target.value),
						placeholder: "Anchor text (optional)",
						className: "px-2.5 py-1.5 text-xs border border-[#D6CEBE] bg-white"
					}), /* @__PURE__ */ jsxs("form", {
						onSubmit: insertCustomUrl,
						className: "flex gap-2",
						children: [/* @__PURE__ */ jsx("input", {
							type: "url",
							value: customHref,
							onChange: (e) => setCustomHref(e.target.value),
							placeholder: "https://... or /category/...",
							className: "flex-1 px-2.5 py-1.5 text-xs border border-[#D6CEBE] bg-white"
						}), /* @__PURE__ */ jsx("button", {
							type: "submit",
							className: "px-3 py-1.5 text-xs font-medium bg-[#141413] text-white cursor-pointer",
							children: "Add"
						})]
					})]
				}), availableArticles.length > 0 ? /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("p", {
					className: "text-[11px] uppercase tracking-wider text-[#57534E] mb-1.5",
					children: "Quick Internal Article Links"
				}), /* @__PURE__ */ jsx("div", {
					className: "flex flex-wrap gap-1.5",
					children: availableArticles.slice(0, 6).map((art) => /* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: () => insertInternalLink(art.slug, art.title),
						className: "px-2.5 py-1 text-xs border border-[#D6CEBE] bg-white hover:border-[#9A3412] text-left truncate max-w-[260px] cursor-pointer",
						children: art.title
					}, art.id))
				})] }) : null]
			}) : null,
			sourceMode ? /* @__PURE__ */ jsx("textarea", {
				value,
				onChange: (e) => onChange(e.target.value),
				rows: 16,
				"aria-label": "Article HTML source",
				className: "w-full p-4 font-mono text-xs leading-relaxed text-[#141413] bg-white focus:outline-none"
			}) : /* @__PURE__ */ jsx("div", {
				ref: editorRef,
				contentEditable: true,
				suppressContentEditableWarning: true,
				"aria-label": "Rich text article editor",
				onInput: (e) => onChange(e.currentTarget.innerHTML),
				onBlur: (e) => onChange(sanitizeEditorialHtml(e.currentTarget.innerHTML)),
				className: "editorial-prose min-h-[340px] max-h-[560px] overflow-y-auto p-5 focus:outline-none"
			})
		]
	});
}
// src/components/admin/ArticleEditorPanel.tsx
async function convertFileToWebpBlob(file) {
	return new Promise((resolve) => {
		const img = new Image();
		const objectUrl = URL.createObjectURL(file);
		img.onload = () => {
			const maxWidth = 1600;
			const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
			const width = Math.round(img.naturalWidth * scale);
			const height = Math.round(img.naturalHeight * scale);
			const canvas = document.createElement("canvas");
			canvas.width = width;
			canvas.height = height;
			const ctx = canvas.getContext("2d");
			if (!ctx) {
				URL.revokeObjectURL(objectUrl);
				resolve(null);
				return;
			}
			ctx.drawImage(img, 0, 0, width, height);
			canvas.toBlob((blob) => {
				URL.revokeObjectURL(objectUrl);
				if (blob) resolve({
					blob,
					width,
					height
				});
				else resolve(null);
			}, "image/webp", .84);
		};
		img.onerror = () => {
			URL.revokeObjectURL(objectUrl);
			resolve(null);
		};
		img.src = objectUrl;
	});
}
function ArticleEditorPanel({ initialArticle, allArticles, categories, tags, authors, mediaAssets, user, onSaved, onCancel }) {
	const defaultCategory = categories[0];
	const defaultAuthor = authors[0];
	const [title, setTitle] = useState(initialArticle?.title || "");
	const [slug, setSlug] = useState(initialArticle?.slug || "");
	const [excerpt, setExcerpt] = useState(initialArticle?.excerpt || "");
	const [contentHtml, setContentHtml] = useState(initialArticle?.contentHtml || "<p>Begin reporting your dispatch here.</p>");
	const [status, setStatus] = useState(initialArticle?.status || "draft");
	const [scheduledFor, setScheduledFor] = useState(initialArticle?.scheduledFor ? initialArticle.scheduledFor.slice(0, 16) : "");
	const [featured, setFeatured] = useState(Boolean(initialArticle?.featured));
	const [categorySlug, setCategorySlug] = useState(initialArticle?.categorySlug || defaultCategory?.slug || "technology");
	const [authorId, setAuthorId] = useState(initialArticle?.authorId || defaultAuthor?.id || "author-elena-rostova");
	const [tagSlugs, setTagSlugs] = useState(initialArticle?.tagSlugs || []);
	const [featuredImageUrl, setFeaturedImageUrl] = useState(initialArticle?.featuredImageUrl || "/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg");
	const [featuredImageWebpUrl, setFeaturedImageWebpUrl] = useState(initialArticle?.featuredImageWebpUrl || "");
	const [featuredImageAlt, setFeaturedImageAlt] = useState(initialArticle?.featuredImageAlt || "");
	const [featuredImageCaption, setFeaturedImageCaption] = useState(initialArticle?.featuredImageCaption || "");
	const [seoTitle, setSeoTitle] = useState(initialArticle?.seoTitle || "");
	const [seoDescription, setSeoDescription] = useState(initialArticle?.seoDescription || "");
	const [canonicalUrl, setCanonicalUrl] = useState(initialArticle?.canonicalUrl || "");
	const [noIndex, setNoIndex] = useState(Boolean(initialArticle?.noIndex));
	const [internalLinks, setInternalLinks] = useState(initialArticle?.internalLinks || []);
	const [changeSummary, setChangeSummary] = useState("");
	const [revisions, setRevisions] = useState([]);
	const [uploading, setUploading] = useState(false);
	const [saving, setSaving] = useState(false);
	const [errorMsg, setErrorMsg] = useState("");
	useEffect(() => {
		if (initialArticle?.id) listArticleRevisions(initialArticle.id).then(setRevisions).catch(() => setRevisions([]));
	}, [initialArticle?.id]);
	const handleImageUpload = async (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setUploading(true);
		setErrorMsg("");
		try {
			const token = await getClientAuth().currentUser?.getIdToken();
			if (!token) throw new Error("Authentication token unavailable.");
			const webpResult = await convertFileToWebpBlob(file);
			const uploadPayload = webpResult ? new File([webpResult.blob], `${buildSlug(file.name.replace(/\.[^.]+$/, ""))}.webp`, { type: "image/webp" }) : file;
			const buffer = await uploadPayload.arrayBuffer();
			const base64 = btoa(new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), ""));
			const resp = await fetch("/api/media/upload", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`
				},
				body: JSON.stringify({
					filename: uploadPayload.name,
					mimeType: uploadPayload.type || "image/webp",
					dataBase64: base64
				})
			});
			const json = await resp.json();
			if (!resp.ok) throw new Error(json.error || "Image upload failed");
			setFeaturedImageUrl(json.url);
			if (uploadPayload.type === "image/webp") setFeaturedImageWebpUrl(json.url);
			if (!featuredImageAlt) setFeaturedImageAlt(title || file.name.replace(/\.[^.]+$/, ""));
			await saveMediaAssetRecord({
				title: (title || file.name).slice(0, 120),
				url: json.url,
				webpUrl: uploadPayload.type === "image/webp" ? json.url : void 0,
				alt: (featuredImageAlt || title || "Editorial image").slice(0, 220),
				width: webpResult?.width || 1200,
				height: webpResult?.height || 800,
				mimeType: uploadPayload.type || "image/webp",
				sizeBytes: uploadPayload.size
			}, user);
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Upload failed");
		} finally {
			setUploading(false);
		}
	};
	const toggleTag = (tSlug) => {
		setTagSlugs((prev) => prev.includes(tSlug) ? prev.filter((s) => s !== tSlug) : [...prev, tSlug].slice(0, 10));
	};
	const toggleInternalLink = (aSlug) => {
		setInternalLinks((prev) => prev.includes(aSlug) ? prev.filter((s) => s !== aSlug) : [...prev, aSlug].slice(0, 20));
	};
	const handleSave = async (targetStatus) => {
		setErrorMsg("");
		if (title.trim().length < 3) {
			setErrorMsg("Headline must be at least 3 characters.");
			return;
		}
		if (excerpt.trim().length < 10) {
			setErrorMsg("Excerpt must be at least 10 characters.");
			return;
		}
		if (targetStatus === "scheduled" && !scheduledFor) {
			setErrorMsg("Please choose a future publication date and time for scheduled articles.");
			return;
		}
		const cat = categories.find((c) => c.slug === categorySlug) || defaultCategory;
		const authObj = authors.find((a) => a.id === authorId) || defaultAuthor;
		setSaving(true);
		try {
			await saveAdminArticle({
				id: initialArticle?.id,
				title: title.trim(),
				slug: slug.trim() || buildSlug(title),
				excerpt: excerpt.trim(),
				contentHtml,
				status: targetStatus,
				scheduledFor: targetStatus === "scheduled" ? new Date(scheduledFor).toISOString() : void 0,
				publishedAt: targetStatus === "published" ? initialArticle?.publishedAt || (/* @__PURE__ */ new Date()).toISOString() : initialArticle?.publishedAt,
				featured,
				categorySlug: cat?.slug || "technology",
				categoryName: cat?.name || "Technology",
				tagSlugs,
				authorId: authObj?.id || "author-elena-rostova",
				authorName: authObj?.name || "Elena Rostova",
				authorSlug: authObj?.slug || "elena-rostova",
				featuredImageUrl,
				featuredImageWebpUrl: featuredImageWebpUrl || void 0,
				featuredImageAlt: featuredImageAlt.trim() || title.trim(),
				featuredImageCaption: featuredImageCaption.trim() || void 0,
				seoTitle: seoTitle.trim() || title.trim(),
				seoDescription: seoDescription.trim() || excerpt.trim(),
				canonicalUrl: canonicalUrl.trim() || void 0,
				noIndex,
				internalLinks
			}, user, changeSummary.trim() || (targetStatus === "published" ? "Published update" : "Saved draft"));
			await onSaved();
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Unable to save article.");
		} finally {
			setSaving(false);
		}
	};
	const restoreRevision = (rev) => {
		setTitle(rev.title);
		setExcerpt(rev.excerpt);
		setContentHtml(rev.contentHtml);
		if (rev.seoTitle) setSeoTitle(rev.seoTitle);
		if (rev.seoDescription) setSeoDescription(rev.seoDescription);
		setChangeSummary(`Restored from v${rev.versionNumber}`);
	};
	const effectiveSeoTitle = (seoTitle || title || "Article Headline").slice(0, 60);
	const effectiveSeoDesc = (seoDescription || excerpt || "Article meta description preview.").slice(0, 160);
	const effectiveSlug = slug || buildSlug(title) || "article-slug";
	return /* @__PURE__ */ jsxs("div", {
		className: "space-y-8",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E0D8]",
				children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h2", {
					className: "font-serif text-2xl font-semibold text-[#141413]",
					children: initialArticle ? "Edit Article" : "Compose New Article"
				}), /* @__PURE__ */ jsx("p", {
					className: "text-xs text-[#57534E]",
					children: "Saves directly to Firestore with automatic revision snapshots and sitemap updates."
				})] }), /* @__PURE__ */ jsxs("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [
						/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: onCancel,
							className: "px-4 py-2 text-xs font-medium border border-[#D6CEBE] bg-white hover:border-[#141413] cursor-pointer",
							children: "Back to Articles"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							disabled: saving,
							onClick: () => handleSave("draft"),
							className: "px-4 py-2 text-xs font-medium border border-[#141413] bg-white text-[#141413] hover:bg-[#F5F1E9] cursor-pointer",
							children: "Save Draft"
						}),
						status === "scheduled" ? /* @__PURE__ */ jsx("button", {
							type: "button",
							disabled: saving,
							onClick: () => handleSave("scheduled"),
							className: "px-4 py-2 text-xs font-semibold bg-[#1E3A8A] text-white hover:bg-[#1E40AF] cursor-pointer",
							children: "Save Schedule"
						}) : null,
						/* @__PURE__ */ jsx("button", {
							type: "button",
							disabled: saving,
							onClick: () => handleSave("published"),
							className: "px-5 py-2 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer",
							children: saving ? "Saving..." : "Publish Live"
						})
					]
				})]
			}),
			errorMsg ? /* @__PURE__ */ jsx("div", {
				role: "alert",
				className: "p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#B91C1C]",
				children: errorMsg
			}) : null,
			/* @__PURE__ */ jsxs("div", {
				className: "grid grid-cols-1 lg:grid-cols-12 gap-8",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "lg:col-span-8 space-y-6",
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-6 space-y-4",
							children: [
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									htmlFor: "art-title",
									className: "block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1.5",
									children: "Headline"
								}), /* @__PURE__ */ jsx("input", {
									id: "art-title",
									type: "text",
									value: title,
									onChange: (e) => {
										setTitle(e.target.value);
										if (!initialArticle && !slug) setSlug(buildSlug(e.target.value));
									},
									placeholder: "Enter authoritative editorial headline...",
									className: "w-full px-3.5 py-2.5 text-lg font-serif font-semibold border border-[#D6CEBE] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
								})] }),
								/* @__PURE__ */ jsxs("div", {
									className: "grid grid-cols-1 sm:grid-cols-12 gap-3 items-end",
									children: [/* @__PURE__ */ jsxs("div", {
										className: "sm:col-span-9",
										children: [/* @__PURE__ */ jsx("label", {
											htmlFor: "art-slug",
											className: "block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1.5",
											children: "Canonical URL Slug"
										}), /* @__PURE__ */ jsx("input", {
											id: "art-slug",
											type: "text",
											value: slug,
											onChange: (e) => setSlug(buildSlug(e.target.value)),
											placeholder: "clean-descriptive-slug",
											className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
										})]
									}), /* @__PURE__ */ jsx("button", {
										type: "button",
										onClick: () => setSlug(buildSlug(title)),
										className: "sm:col-span-3 px-3 py-2 text-xs font-medium border border-[#D6CEBE] bg-[#FBF9F5] hover:border-[#141413] cursor-pointer",
										children: "Auto-Slugify"
									})]
								}),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									htmlFor: "art-excerpt",
									className: "block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1.5",
									children: "Deck / Summary Excerpt"
								}), /* @__PURE__ */ jsx("textarea", {
									id: "art-excerpt",
									rows: 2,
									value: excerpt,
									onChange: (e) => setExcerpt(e.target.value),
									placeholder: "Concise 1-2 sentence summary for front-page cards and RSS/meta...",
									className: "w-full px-3.5 py-2 text-sm border border-[#D6CEBE]"
								})] }),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("span", {
									className: "block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1.5",
									children: "Article Body (Rich Text)"
								}), /* @__PURE__ */ jsx(RichTextEditor, {
									value: contentHtml,
									onChange: setContentHtml,
									availableArticles: allArticles.filter((a) => a.id !== initialArticle?.id)
								})] }),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									htmlFor: "art-change-summary",
									className: "block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1.5",
									children: "Revision Note"
								}), /* @__PURE__ */ jsx("input", {
									id: "art-change-summary",
									type: "text",
									value: changeSummary,
									onChange: (e) => setChangeSummary(e.target.value),
									placeholder: "Describe what changed in this revision (e.g., Added procurement figures)",
									className: "w-full px-3 py-2 text-xs border border-[#D6CEBE]"
								})] })
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-6 space-y-4",
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ jsx("h3", {
										className: "font-serif text-lg font-semibold text-[#141413]",
										children: "SEO & Social Metadata"
									}), /* @__PURE__ */ jsx("span", {
										className: "text-xs font-mono text-[#57534E]",
										children: "Schema: NewsArticle + BreadcrumbList"
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "p-4 bg-[#FBF9F5] border border-[#E5E0D8]",
									children: [
										/* @__PURE__ */ jsx("p", {
											className: "text-[11px] uppercase tracking-wider text-[#78716C] mb-1",
											children: "Google Search Snippet Preview"
										}),
										/* @__PURE__ */ jsxs("p", {
											className: "text-xs text-[#14532D] font-mono truncate",
											children: ["meridianreview.org/articles/", effectiveSlug]
										}),
										/* @__PURE__ */ jsx("p", {
											className: "text-base font-medium text-[#1E3A8A] leading-snug mt-0.5",
											children: effectiveSeoTitle
										}),
										/* @__PURE__ */ jsx("p", {
											className: "text-xs text-[#44403C] mt-1 line-clamp-2",
											children: effectiveSeoDesc
										})
									]
								}),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsxs("div", {
									className: "flex justify-between text-xs mb-1",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "seo-title",
										className: "font-medium",
										children: "SEO Title"
									}), /* @__PURE__ */ jsxs("span", {
										className: `font-mono tabular-nums ${(seoTitle || title).length > 60 ? "text-[#D97706]" : "text-[#57534E]"}`,
										children: [(seoTitle || title).length, " / 60"]
									})]
								}), /* @__PURE__ */ jsx("input", {
									id: "seo-title",
									type: "text",
									value: seoTitle,
									onChange: (e) => setSeoTitle(e.target.value),
									placeholder: "Defaults to article headline",
									className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
								})] }),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsxs("div", {
									className: "flex justify-between text-xs mb-1",
									children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "seo-desc",
										className: "font-medium",
										children: "Meta Description"
									}), /* @__PURE__ */ jsxs("span", {
										className: `font-mono tabular-nums ${(seoDescription || excerpt).length > 160 ? "text-[#D97706]" : "text-[#57534E]"}`,
										children: [(seoDescription || excerpt).length, " / 160"]
									})]
								}), /* @__PURE__ */ jsx("textarea", {
									id: "seo-desc",
									rows: 2,
									value: seoDescription,
									onChange: (e) => setSeoDescription(e.target.value),
									placeholder: "Defaults to article excerpt (120–160 characters recommended)",
									className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
								})] }),
								/* @__PURE__ */ jsxs("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-4 items-center",
									children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "seo-canonical",
										className: "block text-xs font-medium mb-1",
										children: "Canonical URL Override (optional)"
									}), /* @__PURE__ */ jsx("input", {
										id: "seo-canonical",
										type: "url",
										value: canonicalUrl,
										onChange: (e) => setCanonicalUrl(e.target.value),
										placeholder: "https://...",
										className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
									})] }), /* @__PURE__ */ jsxs("label", {
										className: "flex items-center gap-2 text-xs font-medium pt-4 cursor-pointer",
										children: [/* @__PURE__ */ jsx("input", {
											type: "checkbox",
											checked: noIndex,
											onChange: (e) => setNoIndex(e.target.checked)
										}), "Exclude from search indexing & sitemap (noindex)"]
									})]
								})
							]
						}),
						/* @__PURE__ */ jsx(AiSeoAssistantPanel, {
							title,
							excerpt,
							contentHtml,
							categoryName: categories.find((c) => c.slug === categorySlug)?.name || "",
							featuredImageCaption,
							featuredImageAlt,
							otherArticles: allArticles.filter((a) => a.id !== initialArticle?.id),
							onApplyHeadline: (val) => {
								setTitle(val);
								if (!initialArticle && !slug) setSlug(buildSlug(val));
							},
							onApplyExcerpt: (val) => setExcerpt(val),
							onInsertOutlineHtml: (html) => setContentHtml((prev) => `${prev}\n${html}`),
							onApplySeoTitle: (val) => setSeoTitle(val),
							onApplyMetaDescription: (val) => setSeoDescription(val),
							onApplyImageAlt: (val) => setFeaturedImageAlt(val),
							onAddInternalLink: (targetSlug, anchorText) => {
								setInternalLinks((prev) => prev.includes(targetSlug) ? prev : [...prev, targetSlug].slice(0, 20));
								setContentHtml((prev) => `${prev}\n<p>Related reading: <a href="/articles/${targetSlug}">${anchorText}</a>.</p>`);
							}
						})
					]
				}), /* @__PURE__ */ jsxs("div", {
					className: "lg:col-span-4 space-y-6",
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-5 space-y-4",
							children: [
								/* @__PURE__ */ jsx("h3", {
									className: "font-serif text-base font-semibold text-[#141413]",
									children: "Publication & Taxonomy"
								}),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									htmlFor: "art-status",
									className: "block text-xs font-medium mb-1",
									children: "Status"
								}), /* @__PURE__ */ jsxs("select", {
									id: "art-status",
									value: status,
									onChange: (e) => setStatus(e.target.value),
									className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]",
									children: [
										/* @__PURE__ */ jsx("option", {
											value: "draft",
											children: "Draft"
										}),
										/* @__PURE__ */ jsx("option", {
											value: "scheduled",
											children: "Scheduled Publication"
										}),
										/* @__PURE__ */ jsx("option", {
											value: "published",
											children: "Published"
										})
									]
								})] }),
								status === "scheduled" ? /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									htmlFor: "art-schedule",
									className: "block text-xs font-medium mb-1",
									children: "Schedule Date & Time"
								}), /* @__PURE__ */ jsx("input", {
									id: "art-schedule",
									type: "datetime-local",
									value: scheduledFor,
									onChange: (e) => setScheduledFor(e.target.value),
									className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
								})] }) : null,
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									htmlFor: "art-category",
									className: "block text-xs font-medium mb-1",
									children: "Category"
								}), /* @__PURE__ */ jsx("select", {
									id: "art-category",
									value: categorySlug,
									onChange: (e) => setCategorySlug(e.target.value),
									className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]",
									children: categories.map((c) => /* @__PURE__ */ jsx("option", {
										value: c.slug,
										children: c.name
									}, c.id))
								})] }),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									htmlFor: "art-author",
									className: "block text-xs font-medium mb-1",
									children: "Author"
								}), /* @__PURE__ */ jsx("select", {
									id: "art-author",
									value: authorId,
									onChange: (e) => setAuthorId(e.target.value),
									className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]",
									children: authors.map((au) => /* @__PURE__ */ jsx("option", {
										value: au.id,
										children: au.name
									}, au.id))
								})] }),
								/* @__PURE__ */ jsxs("label", {
									className: "flex items-center gap-2 text-xs font-medium cursor-pointer",
									children: [/* @__PURE__ */ jsx("input", {
										type: "checkbox",
										checked: featured,
										onChange: (e) => setFeatured(e.target.checked)
									}), "Feature on Front Page"]
								}),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("p", {
									className: "text-xs font-medium mb-1.5",
									children: "Tags (up to 10)"
								}), /* @__PURE__ */ jsx("div", {
									className: "flex flex-wrap gap-1.5",
									children: tags.map((tag) => {
										const selected = tagSlugs.includes(tag.slug);
										return /* @__PURE__ */ jsx("button", {
											type: "button",
											onClick: () => toggleTag(tag.slug),
											className: `px-2.5 py-1 text-xs border cursor-pointer ${selected ? "bg-[#141413] text-white border-[#141413]" : "bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE]"}`,
											children: tag.name
										}, tag.id);
									})
								})] })
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-5 space-y-3",
							children: [
								/* @__PURE__ */ jsx("h3", {
									className: "font-serif text-base font-semibold text-[#141413]",
									children: "Featured Image (WebP)"
								}),
								featuredImageUrl ? /* @__PURE__ */ jsx("img", {
									src: featuredImageUrl,
									alt: featuredImageAlt || "Featured preview",
									className: "w-full aspect-video object-cover border border-[#E5E0D8]"
								}) : null,
								/* @__PURE__ */ jsxs("label", {
									className: "flex items-center justify-center gap-2 w-full px-3 py-2 text-xs font-semibold border border-dashed border-[#A8A29E] bg-[#FBF9F5] hover:border-[#141413] cursor-pointer",
									children: [
										/* @__PURE__ */ jsx(Upload, {
											className: "w-3.5 h-3.5",
											"aria-hidden": "true"
										}),
										uploading ? "Optimizing WebP & Uploading..." : "Upload Image (Auto-WebP)",
										/* @__PURE__ */ jsx("input", {
											type: "file",
											accept: "image/png,image/jpeg,image/webp,image/avif",
											onChange: handleImageUpload,
											className: "sr-only"
										})
									]
								}),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									className: "block text-xs font-medium mb-1",
									children: "Image URL"
								}), /* @__PURE__ */ jsx("input", {
									type: "text",
									value: featuredImageUrl,
									onChange: (e) => setFeaturedImageUrl(e.target.value),
									className: "w-full px-2.5 py-1.5 text-xs font-mono border border-[#D6CEBE]"
								})] }),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									className: "block text-xs font-medium mb-1",
									children: "Descriptive Alt Text (SEO/Accessibility)"
								}), /* @__PURE__ */ jsx("input", {
									type: "text",
									value: featuredImageAlt,
									onChange: (e) => setFeaturedImageAlt(e.target.value),
									placeholder: "Describe image subject accurately...",
									className: "w-full px-2.5 py-1.5 text-xs border border-[#D6CEBE]"
								})] }),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									className: "block text-xs font-medium mb-1",
									children: "Caption (optional)"
								}), /* @__PURE__ */ jsx("input", {
									type: "text",
									value: featuredImageCaption,
									onChange: (e) => setFeaturedImageCaption(e.target.value),
									className: "w-full px-2.5 py-1.5 text-xs border border-[#D6CEBE]"
								})] }),
								mediaAssets.length > 0 ? /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("p", {
									className: "text-[11px] uppercase tracking-wider text-[#57534E] mb-1",
									children: "Select from Media Library"
								}), /* @__PURE__ */ jsxs("select", {
									onChange: (e) => {
										const picked = mediaAssets.find((m) => m.id === e.target.value);
										if (picked) {
											setFeaturedImageUrl(picked.url);
											setFeaturedImageWebpUrl(picked.webpUrl || "");
											setFeaturedImageAlt(picked.alt);
										}
									},
									defaultValue: "",
									className: "w-full px-2.5 py-1.5 text-xs border border-[#D6CEBE]",
									children: [/* @__PURE__ */ jsx("option", {
										value: "",
										children: "Choose uploaded asset..."
									}), mediaAssets.map((m) => /* @__PURE__ */ jsx("option", {
										value: m.id,
										children: m.title
									}, m.id))]
								})] }) : null
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-5 space-y-3",
							children: [
								/* @__PURE__ */ jsx("h3", {
									className: "font-serif text-base font-semibold text-[#141413]",
									children: "Related Internal Links"
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-xs text-[#57534E]",
									children: "Prioritize crawlable links to these articles in the Related Dispatches section."
								}),
								/* @__PURE__ */ jsx("div", {
									className: "max-h-40 overflow-y-auto space-y-1.5",
									children: allArticles.filter((a) => a.id !== initialArticle?.id).map((art) => /* @__PURE__ */ jsxs("label", {
										className: "flex items-start gap-2 text-xs cursor-pointer",
										children: [/* @__PURE__ */ jsx("input", {
											type: "checkbox",
											checked: internalLinks.includes(art.slug),
											onChange: () => toggleInternalLink(art.slug),
											className: "mt-0.5"
										}), /* @__PURE__ */ jsx("span", {
											className: "text-[#292524]",
											children: art.title
										})]
									}, art.id))
								})
							]
						}),
						initialArticle ? /* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-5 space-y-3",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ jsx(History, {
									className: "w-4 h-4 text-[#9A3412]",
									"aria-hidden": "true"
								}), /* @__PURE__ */ jsx("h3", {
									className: "font-serif text-base font-semibold text-[#141413]",
									children: "Revision History"
								})]
							}), revisions.length > 0 ? /* @__PURE__ */ jsx("ul", {
								className: "divide-y divide-[#E5E0D8] max-h-60 overflow-y-auto",
								children: revisions.map((rev) => /* @__PURE__ */ jsxs("li", {
									className: "py-2.5 flex items-start justify-between gap-2 text-xs",
									children: [/* @__PURE__ */ jsxs("div", { children: [
										/* @__PURE__ */ jsxs("p", {
											className: "font-semibold font-mono",
											children: [
												"v",
												rev.versionNumber,
												" · ",
												rev.status
											]
										}),
										/* @__PURE__ */ jsx("p", {
											className: "text-[#57534E]",
											children: rev.changeSummary
										}),
										/* @__PURE__ */ jsxs("p", {
											className: "text-[11px] text-[#78716C]",
											children: [
												rev.editorName,
												" · ",
												rev.createdAt.slice(0, 10)
											]
										})
									] }), /* @__PURE__ */ jsxs("button", {
										type: "button",
										onClick: () => restoreRevision(rev),
										className: "inline-flex items-center gap-1 px-2 py-1 text-[11px] border border-[#D6CEBE] hover:border-[#141413] shrink-0 cursor-pointer",
										children: [/* @__PURE__ */ jsx(RotateCcw, {
											className: "w-3 h-3",
											"aria-hidden": "true"
										}), "Restore"]
									})]
								}, rev.id))
							}) : /* @__PURE__ */ jsx("p", {
								className: "text-xs text-[#78716C]",
								children: "Revisions appear automatically on each save."
							})]
						}) : null
					]
				})]
			})
		]
	});
}
// src/lib/seoAudit.ts
var STATIC_PUBLIC_ROUTES = /* @__PURE__ */ new Set([
	"/",
	"/about",
	"/contact",
	"/editorial-policy",
	"/privacy-policy",
	"/terms",
	"/search"
]);
function extractInternalLinksFromHtml(html) {
	const links = [];
	const regex = /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi;
	let match;
	while ((match = regex.exec(html || "")) !== null) {
		const href = match[1].trim();
		if (href.startsWith("/") && !href.startsWith("//")) links.push(normalizePathname(href));
	}
	return links;
}
function countImagesWithoutAlt(html) {
	let missing = 0;
	const imgRegex = /<img\b([^>]*)>/gi;
	let match;
	while ((match = imgRegex.exec(html || "")) !== null) {
		const attrs = match[1];
		const altMatch = /\balt\s*=\s*["']([^"']*)["']/i.exec(attrs);
		if (!altMatch || !altMatch[1].trim()) missing++;
	}
	return missing;
}
function runTechnicalSeoAudit(catalog, baseUrl = "https://meridianreview.org", nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
	const issues = [];
	const cleanBase = baseUrl.replace(/\/+$/, "");
	const articleSlugSet = new Set(catalog.articles.map((a) => a.slug));
	const publicArticleSlugSet = new Set(catalog.articles.filter((a) => isArticlePubliclyVisible(a, nowIso)).map((a) => a.slug));
	const categorySlugSet = new Set(catalog.categories.map((c) => c.slug));
	const authorSlugSet = new Set(catalog.authors.map((au) => au.slug));
	const activeRedirectMap = /* @__PURE__ */ new Map();
	for (const r of catalog.redirects) if (r.active) activeRedirectMap.set(normalizePathname(r.sourcePath), r.targetPath);
	const isKnownInternalPath = (rawPath) => {
		const p = normalizePathname(rawPath);
		if (STATIC_PUBLIC_ROUTES.has(p)) return true;
		if (activeRedirectMap.has(p)) return true;
		if (p.startsWith("/articles/")) return articleSlugSet.has(p.replace("/articles/", ""));
		if (p.startsWith("/category/")) return categorySlugSet.has(p.replace("/category/", ""));
		if (p.startsWith("/author/")) return authorSlugSet.has(p.replace("/author/", ""));
		return false;
	};
	const inboundCount = /* @__PURE__ */ new Map();
	for (const a of catalog.articles) inboundCount.set(a.slug, 0);
	const titleMap = /* @__PURE__ */ new Map();
	const descMap = /* @__PURE__ */ new Map();
	const canonicalMap = /* @__PURE__ */ new Map();
	for (const art of catalog.articles) {
		const artPath = `/articles/${art.slug}`;
		const isPublic = isArticlePubliclyVisible(art, nowIso);
		const seoTitle = (art.seoTitle || "").trim();
		if (!seoTitle) issues.push({
			id: `title-missing-${art.id}`,
			category: "missing_seo_title",
			severity: "critical",
			affectedUrl: artPath,
			entityType: "article",
			entityId: art.id,
			title: `Missing SEO title on "${art.title}"`,
			detail: "No explicit SEO title is defined for this article.",
			recommendation: "Provide a unique 45-60 character SEO title summarizing the core subject and search intent."
		});
		else if (seoTitle.length < 20 || seoTitle.length > 65) issues.push({
			id: `title-length-${art.id}`,
			category: "missing_seo_title",
			severity: "warning",
			affectedUrl: artPath,
			entityType: "article",
			entityId: art.id,
			title: `Suboptimal SEO title length (${seoTitle.length} chars) on "${art.title}"`,
			detail: `Current SEO title "${seoTitle}" is outside the recommended 20-65 character window.`,
			recommendation: "Tighten or expand the SEO title to 45-60 characters so it displays cleanly in SERPs without truncation."
		});
		const seoDesc = (art.seoDescription || "").trim();
		if (!seoDesc) issues.push({
			id: `desc-missing-${art.id}`,
			category: "missing_meta_description",
			severity: "critical",
			affectedUrl: artPath,
			entityType: "article",
			entityId: art.id,
			title: `Missing meta description on "${art.title}"`,
			detail: "Search snippets will fall back to arbitrary body excerpts without a dedicated meta description.",
			recommendation: "Write an accurate 120-160 character meta description summarizing the reporting."
		});
		else if (seoDesc.length < 70 || seoDesc.length > 165) issues.push({
			id: `desc-length-${art.id}`,
			category: "missing_meta_description",
			severity: "warning",
			affectedUrl: artPath,
			entityType: "article",
			entityId: art.id,
			title: `Suboptimal meta description (${seoDesc.length} chars) on "${art.title}"`,
			detail: `Current description is ${seoDesc.length} characters (target 70-165 chars).`,
			recommendation: "Adjust meta description length to 120-160 characters for optimal search snippet presentation."
		});
		if (!art.noIndex) {
			if (seoTitle) {
				const key = seoTitle.toLowerCase();
				titleMap.set(key, [...titleMap.get(key) || [], {
					url: artPath,
					id: art.id
				}]);
			}
			if (seoDesc) {
				const key = seoDesc.toLowerCase();
				descMap.set(key, [...descMap.get(key) || [], {
					url: artPath,
					id: art.id
				}]);
			}
		}
		if (art.canonicalUrl && art.canonicalUrl.trim()) {
			const c = art.canonicalUrl.trim();
			if (!c.startsWith("https://") && !c.startsWith("http://")) issues.push({
				id: `canonical-invalid-${art.id}`,
				category: "missing_canonical",
				severity: "critical",
				affectedUrl: artPath,
				entityType: "article",
				entityId: art.id,
				title: `Malformed custom canonical URL on "${art.title}"`,
				detail: `Canonical URL "${c}" must be an absolute https:// URL.`,
				recommendation: "Clear the override to use the automatic canonical URL or enter a valid https:// URL."
			});
			else canonicalMap.set(c, [...canonicalMap.get(c) || [], {
				url: artPath,
				id: art.id
			}]);
		} else if (isPublic) {
			if (!resolvePageSeoMeta(artPath, catalog, cleanBase).meta.canonicalUrl) issues.push({
				id: `canonical-missing-${art.id}`,
				category: "missing_canonical",
				severity: "critical",
				affectedUrl: artPath,
				entityType: "article",
				entityId: art.id,
				title: `Missing resolved canonical URL on "${art.title}"`,
				detail: "SSR metadata resolution failed to emit a canonical URL.",
				recommendation: "Ensure the article has a valid slug and status."
			});
		}
		if (!art.featuredImageAlt || art.featuredImageAlt.trim().length < 3) issues.push({
			id: `alt-missing-${art.id}`,
			category: "missing_image_alt",
			severity: "critical",
			affectedUrl: artPath,
			entityType: "article",
			entityId: art.id,
			title: `Missing featured image alt text on "${art.title}"`,
			detail: "Featured images require descriptive alt text for screen readers and Google Image Search.",
			recommendation: "Add a concise, factual description of the visual subject in the Featured Image Alt field."
		});
		const inlineMissingAlt = countImagesWithoutAlt(art.contentHtml);
		if (inlineMissingAlt > 0) issues.push({
			id: `inline-alt-${art.id}`,
			category: "missing_image_alt",
			severity: "warning",
			affectedUrl: artPath,
			entityType: "article",
			entityId: art.id,
			title: `${inlineMissingAlt} inline image(s) missing alt attribute in "${art.title}"`,
			detail: "Inline <img> elements inside article body lack non-empty alt attributes.",
			recommendation: "Edit the article body HTML to include descriptive alt=\"...\" attributes on every inline image."
		});
		const htmlLinks = extractInternalLinksFromHtml(art.contentHtml);
		for (const targetPath of htmlLinks) if (!isKnownInternalPath(targetPath)) issues.push({
			id: `broken-html-link-${art.id}-${targetPath}`,
			category: "broken_link",
			severity: "critical",
			affectedUrl: artPath,
			entityType: "article",
			entityId: art.id,
			title: `Broken internal link "${targetPath}" inside "${art.title}"`,
			detail: `Body anchor points to "${targetPath}", which does not match any live page, article, category, author, or active redirect.`,
			recommendation: `Update the hyperlink in "${art.title}" or add a 301 redirect from "${targetPath}".`
		});
		else if (targetPath.startsWith("/articles/")) {
			const targetSlug = targetPath.replace("/articles/", "");
			if (targetSlug !== art.slug) inboundCount.set(targetSlug, (inboundCount.get(targetSlug) || 0) + 1);
		}
		for (const linkedSlug of art.internalLinks || []) if (!articleSlugSet.has(linkedSlug)) issues.push({
			id: `broken-related-slug-${art.id}-${linkedSlug}`,
			category: "broken_link",
			severity: "warning",
			affectedUrl: artPath,
			entityType: "article",
			entityId: art.id,
			title: `Broken related-article slug "${linkedSlug}" on "${art.title}"`,
			detail: `Related internal link references unknown article slug "${linkedSlug}".`,
			recommendation: "Remove the stale slug from Related Internal Links or publish the referenced article."
		});
		else if (linkedSlug !== art.slug) inboundCount.set(linkedSlug, (inboundCount.get(linkedSlug) || 0) + 1);
		if (isPublic) {
			if (art.noIndex && art.featured) issues.push({
				id: `noindex-featured-${art.id}`,
				category: "indexing_directive",
				severity: "critical",
				affectedUrl: artPath,
				entityType: "article",
				entityId: art.id,
				title: `Featured article "${art.title}" is set to noindex`,
				detail: "Featured front-page reporting is blocked from Google Search and excluded from sitemap.xml.",
				recommendation: "Uncheck \"Exclude from search indexing (noindex)\" unless this piece must stay hidden."
			});
			else if (art.noIndex) issues.push({
				id: `noindex-public-${art.id}`,
				category: "indexing_directive",
				severity: "info",
				affectedUrl: artPath,
				entityType: "article",
				entityId: art.id,
				title: `Published article "${art.title}" has noindex enabled`,
				detail: "This live article currently outputs <meta name=\"robots\" content=\"noindex, nofollow\">.",
				recommendation: "Verify that excluding this public article from search engines is intentional."
			});
			const resolved = resolvePageSeoMeta(artPath, catalog, cleanBase);
			const hasNewsArticle = resolved.meta.jsonLd.some((s) => s["@type"] === "NewsArticle");
			const hasBreadcrumb = resolved.meta.jsonLd.some((s) => s["@type"] === "BreadcrumbList");
			if (!hasNewsArticle || !hasBreadcrumb || !art.featuredImageUrl || !art.authorName) issues.push({
				id: `schema-incomplete-${art.id}`,
				category: "missing_structured_data",
				severity: "critical",
				affectedUrl: artPath,
				entityType: "article",
				entityId: art.id,
				title: `Incomplete JSON-LD structured data on "${art.title}"`,
				detail: "NewsArticle rich result schema requires featured image, author attribution, and valid BreadcrumbList.",
				recommendation: "Verify featured image URL and author assignment are populated."
			});
		}
		if (!categorySlugSet.has(art.categorySlug)) issues.push({
			id: `orphan-cat-${art.id}`,
			category: "orphaned_article",
			severity: "warning",
			affectedUrl: artPath,
			entityType: "article",
			entityId: art.id,
			title: `Article "${art.title}" references missing category "${art.categorySlug}"`,
			detail: "Category page crawlers cannot discover this article via section archives.",
			recommendation: "Assign this article to an existing active category."
		});
	}
	for (const art of catalog.articles) if (isArticlePubliclyVisible(art, nowIso) && (inboundCount.get(art.slug) || 0) === 0) issues.push({
		id: `orphan-links-${art.id}`,
		category: "orphaned_article",
		severity: "warning",
		affectedUrl: `/articles/${art.slug}`,
		entityType: "article",
		entityId: art.id,
		title: `Orphaned article "${art.title}" has 0 inbound internal links`,
		detail: "No other article currently links to this piece via body HTML or Related Internal Links.",
		recommendation: "Add a contextual link or Related Internal Link from a related dispatch to strengthen crawl equity."
	});
	for (const cat of catalog.categories) {
		const catPath = `/category/${cat.slug}`;
		if (!cat.seoTitle || cat.seoTitle.trim().length < 5) issues.push({
			id: `cat-title-${cat.id}`,
			category: "missing_seo_title",
			severity: "warning",
			affectedUrl: catPath,
			entityType: "category",
			entityId: cat.id,
			title: `Missing category SEO title on "${cat.name}"`,
			detail: "Category landing pages benefit from descriptive titles targeting topical search intent.",
			recommendation: "Set a clear SEO title under Categories in the Admin Studio."
		});
		if (!cat.seoDescription || cat.seoDescription.trim().length < 30) issues.push({
			id: `cat-desc-${cat.id}`,
			category: "missing_meta_description",
			severity: "warning",
			affectedUrl: catPath,
			entityType: "category",
			entityId: cat.id,
			title: `Short or missing category meta description on "${cat.name}"`,
			detail: "Category descriptions under 30 characters provide weak SERP context.",
			recommendation: "Expand the category SEO description to 100-155 characters."
		});
	}
	for (const [dupTitle, entries] of titleMap.entries()) if (entries.length > 1) issues.push({
		id: `dup-title-${entries.map((e) => e.id).join("-")}`,
		category: "duplicate_metadata",
		severity: "critical",
		affectedUrl: entries.map((e) => e.url).join(", "),
		entityType: "article",
		entityId: entries[0].id,
		title: `Duplicate SEO title detected across ${entries.length} articles`,
		detail: `Shared title "${dupTitle}" appears on: ${entries.map((e) => e.url).join(", ")}.`,
		recommendation: "Give each article a distinct SEO title to prevent keyword cannibalization."
	});
	for (const [dupDesc, entries] of descMap.entries()) if (entries.length > 1) issues.push({
		id: `dup-desc-${entries.map((e) => e.id).join("-")}`,
		category: "duplicate_metadata",
		severity: "warning",
		affectedUrl: entries.map((e) => e.url).join(", "),
		entityType: "article",
		entityId: entries[0].id,
		title: `Duplicate meta description detected across ${entries.length} articles`,
		detail: `Multiple URLs share the same meta description (${dupDesc.slice(0, 60)}...).`,
		recommendation: "Differentiate the meta description for each URL to reflect its unique angle."
	});
	for (const [canon, entries] of canonicalMap.entries()) if (entries.length > 1) issues.push({
		id: `dup-canon-${entries.map((e) => e.id).join("-")}`,
		category: "missing_canonical",
		severity: "warning",
		affectedUrl: entries.map((e) => e.url).join(", "),
		entityType: "article",
		entityId: entries[0].id,
		title: `Multiple articles share canonical override "${canon}"`,
		detail: `Pages ${entries.map((e) => e.url).join(", ")} all point to the same canonical target.`,
		recommendation: "Ensure each standalone article uses its own self-referencing canonical URL unless intentionally consolidating duplicates."
	});
	for (const red of catalog.redirects) {
		if (!red.active) continue;
		const src = normalizePathname(red.sourcePath);
		const tgtRaw = red.targetPath.trim();
		const tgt = tgtRaw.startsWith("http") ? tgtRaw : normalizePathname(tgtRaw);
		if (!tgtRaw.startsWith("http") && src === tgt) issues.push({
			id: `redirect-self-${red.id}`,
			category: "broken_redirect",
			severity: "critical",
			affectedUrl: src,
			entityType: "redirect",
			entityId: red.id,
			title: `Self-redirect loop on "${src}"`,
			detail: `Redirect rule "${src} -> ${tgt}" points to itself, causing infinite redirects.`,
			recommendation: "Update the target path to the final canonical destination or disable the rule."
		});
		else if (!tgtRaw.startsWith("http") && activeRedirectMap.has(tgt)) issues.push({
			id: `redirect-chain-${red.id}`,
			category: "broken_redirect",
			severity: "warning",
			affectedUrl: src,
			entityType: "redirect",
			entityId: red.id,
			title: `Redirect chain detected: "${src}" -> "${tgt}"`,
			detail: `Target "${tgt}" is itself another active redirect rule.`,
			recommendation: "Point the source path directly to the final destination URL to eliminate redirect hops."
		});
		else if (!tgtRaw.startsWith("http") && !isKnownInternalPath(tgt)) issues.push({
			id: `redirect-404-${red.id}`,
			category: "broken_redirect",
			severity: "critical",
			affectedUrl: src,
			entityType: "redirect",
			entityId: red.id,
			title: `Broken redirect target "${tgt}" on "${src}"`,
			detail: `Active ${red.statusCode} redirect resolves to a non-existent internal route (404).`,
			recommendation: "Update targetPath to a valid live article, category, or page."
		});
	}
	if (!resolvePageSeoMeta("/admin", catalog, cleanBase).meta.robots.includes("noindex")) issues.push({
		id: "admin-index-leak",
		category: "indexing_directive",
		severity: "critical",
		affectedUrl: "/admin",
		entityType: "site",
		title: "Admin dashboard missing noindex directive",
		detail: "Private admin workspace must always carry noindex, nofollow.",
		recommendation: "Restore noindex, nofollow on /admin metadata and X-Robots-Tag headers."
	});
	if (catalog.seoConfig?.defaultRobots?.toLowerCase().includes("noindex")) issues.push({
		id: "global-default-noindex",
		category: "indexing_directive",
		severity: "critical",
		affectedUrl: "/",
		entityType: "site",
		title: "Global SEO configuration contains accidental noindex",
		detail: `seoConfig.defaultRobots is set to "${catalog.seoConfig.defaultRobots}", de-indexing public pages.`,
		recommendation: "Change Default Robots Directive in Site & SEO Settings back to \"index, follow, max-image-preview:large\"."
	});
	const locs = [...buildXmlSitemap(catalog.articles, catalog.categories, catalog.authors, cleanBase, nowIso, catalog.seoConfig?.sitemapChangeFreq || "weekly").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
	const seenLocs = /* @__PURE__ */ new Set();
	for (const loc of locs) {
		if (seenLocs.has(loc)) issues.push({
			id: `sitemap-dup-${loc}`,
			category: "invalid_sitemap_entry",
			severity: "critical",
			affectedUrl: loc,
			entityType: "sitemap",
			title: `Duplicate URL in sitemap.xml: ${loc}`,
			detail: "Duplicate <loc> entries waste crawl budget and indicate colliding slugs.",
			recommendation: "Ensure every article, category, and author uses a unique slug."
		});
		seenLocs.add(loc);
		if (!loc.startsWith("http://") && !loc.startsWith("https://")) issues.push({
			id: `sitemap-rel-${loc}`,
			category: "invalid_sitemap_entry",
			severity: "critical",
			affectedUrl: loc,
			entityType: "sitemap",
			title: `Non-absolute URL in sitemap.xml: ${loc}`,
			detail: "XML Sitemap specification requires fully qualified URLs.",
			recommendation: "Check Publisher Base URL and article canonical URL overrides."
		});
	}
	for (const slug of publicArticleSlugSet) {
		const art = catalog.articles.find((a) => a.slug === slug);
		if (art && !art.noIndex) {
			const expected = art.canonicalUrl && art.canonicalUrl.startsWith("http") ? art.canonicalUrl : `${cleanBase}/articles/${art.slug}`;
			if (!seenLocs.has(expected)) issues.push({
				id: `sitemap-missing-${art.id}`,
				category: "invalid_sitemap_entry",
				severity: "critical",
				affectedUrl: `/articles/${art.slug}`,
				entityType: "sitemap",
				title: `Indexable article "${art.title}" missing from sitemap.xml`,
				detail: "Published article was not emitted into the XML sitemap.",
				recommendation: "Verify article status, slug, and canonical URL configuration."
			});
		}
	}
	const criticalCount = issues.filter((i) => i.severity === "critical").length;
	const warningCount = issues.filter((i) => i.severity === "warning").length;
	const infoCount = issues.filter((i) => i.severity === "info").length;
	const penalty = criticalCount * 12 + warningCount * 4 + infoCount * 1;
	return {
		score: Math.max(0, Math.min(100, 100 - penalty)),
		totalCheckedUrls: locs.length + catalog.redirects.length,
		criticalCount,
		warningCount,
		infoCount,
		issues,
		auditedAt: nowIso
	};
}
// src/components/admin/SeoAuditPanel.tsx
var CATEGORY_LABELS = {
	missing_seo_title: "SEO Titles",
	missing_meta_description: "Meta Descriptions",
	duplicate_metadata: "Duplicate Metadata",
	missing_canonical: "Canonical URLs",
	broken_link: "Broken Links",
	missing_image_alt: "Image Alt Text",
	orphaned_article: "Orphaned Articles",
	indexing_directive: "Indexing Directives",
	missing_structured_data: "Structured Data",
	invalid_sitemap_entry: "Sitemap Integrity",
	broken_redirect: "Redirects"
};
function SeoAuditPanel({ catalog, baseUrl, onEditArticle, onNavigateTab }) {
	const [auditNonce, setAuditNonce] = useState(0);
	const [severityFilter, setSeverityFilter] = useState("all");
	const [categoryFilter, setCategoryFilter] = useState("all");
	const report = useMemo(() => {
		return runTechnicalSeoAudit(catalog, baseUrl);
	}, [
		catalog,
		baseUrl,
		auditNonce
	]);
	const filteredIssues = report.issues.filter((issue) => {
		if (severityFilter !== "all" && issue.severity !== severityFilter) return false;
		if (categoryFilter !== "all" && issue.category !== categoryFilter) return false;
		return true;
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "bg-white border border-[#E5E0D8] p-6 flex flex-wrap items-center justify-between gap-4",
				children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h2", {
					className: "font-serif text-2xl font-bold text-[#141413]",
					children: "Technical SEO Audit"
				}), /* @__PURE__ */ jsx("p", {
					className: "text-sm text-[#57534E]",
					children: "Live inspection of metadata completeness, canonical URLs, internal links, alt attributes, structured data, redirects, and XML sitemap entries."
				})] }), /* @__PURE__ */ jsxs("button", {
					type: "button",
					onClick: () => setAuditNonce((n) => n + 1),
					className: "inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer",
					children: [/* @__PURE__ */ jsx(RefreshCw, {
						className: "w-3.5 h-3.5",
						"aria-hidden": "true"
					}), "Re-run Audit"]
				})]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "grid grid-cols-2 lg:grid-cols-5 gap-4",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E0D8] p-5",
						children: [/* @__PURE__ */ jsx("p", {
							className: "text-xs text-[#57534E] mb-1",
							children: "SEO Health Score"
						}), /* @__PURE__ */ jsxs("p", {
							className: `text-3xl font-mono font-bold tabular-nums ${report.score >= 85 ? "text-[#14532D]" : report.score >= 60 ? "text-[#D97706]" : "text-[#B91C1C]"}`,
							children: [report.score, "/100"]
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E0D8] p-5",
						children: [/* @__PURE__ */ jsx("p", {
							className: "text-xs text-[#57534E] mb-1",
							children: "URLs & Rules Audited"
						}), /* @__PURE__ */ jsx("p", {
							className: "text-2xl font-mono font-semibold tabular-nums text-[#141413]",
							children: report.totalCheckedUrls
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E0D8] p-5",
						children: [/* @__PURE__ */ jsx("p", {
							className: "text-xs text-[#B91C1C] mb-1",
							children: "Critical Issues"
						}), /* @__PURE__ */ jsx("p", {
							className: "text-2xl font-mono font-semibold tabular-nums text-[#B91C1C]",
							children: report.criticalCount
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E0D8] p-5",
						children: [/* @__PURE__ */ jsx("p", {
							className: "text-xs text-[#B45309] mb-1",
							children: "Warnings"
						}), /* @__PURE__ */ jsx("p", {
							className: "text-2xl font-mono font-semibold tabular-nums text-[#B45309]",
							children: report.warningCount
						})]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E0D8] p-5",
						children: [/* @__PURE__ */ jsx("p", {
							className: "text-xs text-[#57534E] mb-1",
							children: "Notices"
						}), /* @__PURE__ */ jsx("p", {
							className: "text-2xl font-mono font-semibold tabular-nums text-[#141413]",
							children: report.infoCount
						})]
					})
				]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-3",
				children: [/* @__PURE__ */ jsx("div", {
					className: "flex flex-wrap gap-1.5",
					children: [
						"all",
						"critical",
						"warning",
						"info"
					].map((sev) => /* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: () => setSeverityFilter(sev),
						className: `px-3 py-1.5 text-xs font-medium capitalize border cursor-pointer ${severityFilter === sev ? "bg-[#141413] text-white border-[#141413]" : "bg-white text-[#57534E] border-[#D6CEBE]"}`,
						children: sev
					}, sev))
				}), /* @__PURE__ */ jsxs("select", {
					"aria-label": "Filter by SEO check category",
					value: categoryFilter,
					onChange: (e) => setCategoryFilter(e.target.value),
					className: "px-3 py-1.5 text-xs bg-white border border-[#D6CEBE]",
					children: [/* @__PURE__ */ jsxs("option", {
						value: "all",
						children: [
							"All Audit Categories (",
							report.issues.length,
							")"
						]
					}), Object.keys(CATEGORY_LABELS).map((cat) => /* @__PURE__ */ jsxs("option", {
						value: cat,
						children: [
							CATEGORY_LABELS[cat],
							" (",
							report.issues.filter((i) => i.category === cat).length,
							")"
						]
					}, cat))]
				})]
			}),
			/* @__PURE__ */ jsx("div", {
				className: "bg-white border border-[#E5E0D8] divide-y divide-[#E5E0D8]",
				children: filteredIssues.length === 0 ? /* @__PURE__ */ jsxs("div", {
					className: "p-8 text-center space-y-2",
					children: [
						/* @__PURE__ */ jsx(CheckCircle2, {
							className: "w-7 h-7 text-[#14532D] mx-auto",
							"aria-hidden": "true"
						}),
						/* @__PURE__ */ jsx("p", {
							className: "font-serif text-lg font-semibold text-[#141413]",
							children: "No issues match this filter"
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "text-xs text-[#57534E]",
							children: [
								"Checked ",
								report.totalCheckedUrls,
								" sitemap URLs and redirect rules at ",
								report.auditedAt.slice(0, 19).replace("T", " "),
								" UTC."
							]
						})
					]
				}) : filteredIssues.map((issue) => {
					const firstAffectedPath = issue.affectedUrl.split(",")[0].trim();
					const matchedArticle = issue.entityType === "article" && issue.entityId ? catalog.articles.find((a) => a.id === issue.entityId) : void 0;
					return /* @__PURE__ */ jsxs("div", {
						className: "p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "space-y-1.5 max-w-3xl",
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase",
									children: [
										/* @__PURE__ */ jsxs("span", {
											className: `inline-flex items-center gap-1 font-semibold ${issue.severity === "critical" ? "text-[#B91C1C]" : issue.severity === "warning" ? "text-[#B45309]" : "text-[#1E3A8A]"}`,
											children: [issue.severity === "critical" ? /* @__PURE__ */ jsx(ShieldAlert, {
												className: "w-3.5 h-3.5",
												"aria-hidden": "true"
											}) : /* @__PURE__ */ jsx(AlertTriangle, {
												className: "w-3.5 h-3.5",
												"aria-hidden": "true"
											}), issue.severity]
										}),
										/* @__PURE__ */ jsx("span", {
											className: "text-[#78716C]",
											children: "·"
										}),
										/* @__PURE__ */ jsx("span", {
											className: "text-[#57534E]",
											children: CATEGORY_LABELS[issue.category]
										}),
										/* @__PURE__ */ jsx("span", {
											className: "text-[#78716C]",
											children: "·"
										}),
										/* @__PURE__ */ jsx("span", {
											className: "text-[#141413] break-all",
											children: issue.affectedUrl
										})
									]
								}),
								/* @__PURE__ */ jsx("h3", {
									className: "font-serif text-base font-semibold text-[#141413]",
									children: issue.title
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-xs text-[#44403C]",
									children: issue.detail
								}),
								/* @__PURE__ */ jsxs("p", {
									className: "text-xs text-[#14532D] font-medium",
									children: ["Action: ", issue.recommendation]
								})
							]
						}), /* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap items-center gap-2 shrink-0",
							children: [
								matchedArticle ? /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => onEditArticle(matchedArticle.id),
									className: "px-3 py-1.5 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer",
									children: "Fix in Editor"
								}) : null,
								issue.entityType === "category" ? /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => onNavigateTab("categories"),
									className: "px-3 py-1.5 text-xs font-semibold border border-[#141413] cursor-pointer",
									children: "Edit Category"
								}) : null,
								issue.entityType === "redirect" ? /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => onNavigateTab("redirects"),
									className: "px-3 py-1.5 text-xs font-semibold border border-[#141413] cursor-pointer",
									children: "Inspect Redirects"
								}) : null,
								issue.entityType === "site" ? /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => onNavigateTab("settings"),
									className: "px-3 py-1.5 text-xs font-semibold border border-[#141413] cursor-pointer",
									children: "Open SEO Settings"
								}) : null,
								firstAffectedPath.startsWith("/") && issue.entityType !== "redirect" ? /* @__PURE__ */ jsxs(AppLink, {
									href: firstAffectedPath,
									className: "inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-[#D6CEBE] hover:border-[#141413]",
									children: ["Inspect URL", /* @__PURE__ */ jsx(ExternalLink, {
										className: "w-3 h-3",
										"aria-hidden": "true"
									})]
								}) : null
							]
						})]
					}, issue.id);
				})
			})
		]
	});
}
// src/components/admin/SiteSettingsPanel.tsx
function SiteSettingsPanel({ siteSettings, seoConfig, authors, onReload }) {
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
	const [sitemapChangeFreq, setSitemapChangeFreq] = useState(seoConfig.sitemapChangeFreq);
	const [saving, setSaving] = useState(false);
	const [statusMsg, setStatusMsg] = useState("");
	const [errorMsg, setErrorMsg] = useState("");
	const handleSave = async (e) => {
		e.preventDefault();
		setSaving(true);
		setStatusMsg("");
		setErrorMsg("");
		try {
			await Promise.all([saveSiteSettings({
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
				consentBannerText
			}), saveSeoConfig({
				titleTemplate,
				defaultTitle,
				defaultDescription,
				defaultOgImage,
				defaultRobots,
				twitterHandle,
				enableOrganizationSchema,
				enableWebsiteSchema,
				sitemapChangeFreq
			})]);
			await onReload();
			setStatusMsg("Site settings, SEO defaults, and analytics integrations saved to Firestore.");
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : "Unable to save settings.");
		} finally {
			setSaving(false);
		}
	};
	return /* @__PURE__ */ jsxs("form", {
		onSubmit: handleSave,
		className: "space-y-8",
		children: [
			errorMsg ? /* @__PURE__ */ jsx("div", {
				role: "alert",
				className: "p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]",
				children: errorMsg
			}) : null,
			statusMsg ? /* @__PURE__ */ jsx("div", {
				role: "status",
				className: "p-3.5 bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#14532D] font-medium",
				children: statusMsg
			}) : null,
			/* @__PURE__ */ jsxs("div", {
				className: "grid grid-cols-1 lg:grid-cols-2 gap-8",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "bg-white border border-[#E5E0D8] p-6 space-y-4",
					children: [
						/* @__PURE__ */ jsx("h2", {
							className: "font-serif text-xl font-semibold text-[#141413]",
							children: "Site Settings & Analytics"
						}),
						/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
							className: "block text-xs font-medium mb-1",
							children: "Publication Name"
						}), /* @__PURE__ */ jsx("input", {
							type: "text",
							required: true,
							value: siteName,
							onChange: (e) => setSiteName(e.target.value),
							className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
						})] }),
						/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
							className: "block text-xs font-medium mb-1",
							children: "Editorial Tagline"
						}), /* @__PURE__ */ jsx("input", {
							type: "text",
							required: true,
							value: tagline,
							onChange: (e) => setTagline(e.target.value),
							className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
						})] }),
						/* @__PURE__ */ jsxs("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
							children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
								className: "block text-xs font-medium mb-1",
								children: "Publisher Canonical Origin"
							}), /* @__PURE__ */ jsx("input", {
								type: "url",
								value: publisherUrl,
								onChange: (e) => setPublisherUrl(e.target.value),
								className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
							})] }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
								className: "block text-xs font-medium mb-1",
								children: "Articles Per Page"
							}), /* @__PURE__ */ jsx("input", {
								type: "number",
								min: 3,
								max: 50,
								value: postsPerPage,
								onChange: (e) => setPostsPerPage(e.target.value),
								className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
							})] })]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
							children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
								className: "block text-xs font-medium mb-1",
								children: "Default Author"
							}), /* @__PURE__ */ jsx("select", {
								value: defaultAuthorId,
								onChange: (e) => setDefaultAuthorId(e.target.value),
								className: "w-full px-3 py-2 text-xs border border-[#D6CEBE]",
								children: authors.map((a) => /* @__PURE__ */ jsx("option", {
									value: a.id,
									children: a.name
								}, a.id))
							})] }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
								className: "block text-xs font-medium mb-1",
								children: "Organization Logo URL"
							}), /* @__PURE__ */ jsx("input", {
								type: "text",
								value: logoUrl,
								onChange: (e) => setLogoUrl(e.target.value),
								className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
							})] })]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "pt-4 border-t border-[#E5E0D8] space-y-3",
							children: [
								/* @__PURE__ */ jsx("h3", {
									className: "font-serif text-base font-semibold text-[#141413]",
									children: "Google Analytics 4, Tag Manager & Search Console"
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
									children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "ga4-id",
										className: "block text-xs font-medium mb-1",
										children: "GA4 Measurement ID"
									}), /* @__PURE__ */ jsx("input", {
										id: "ga4-id",
										type: "text",
										value: ga4MeasurementId,
										onChange: (e) => setGa4MeasurementId(e.target.value),
										placeholder: "G-XXXXXXXXXX",
										className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
									})] }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
										htmlFor: "gtm-id",
										className: "block text-xs font-medium mb-1",
										children: "Google Tag Manager ID (optional)"
									}), /* @__PURE__ */ jsx("input", {
										id: "gtm-id",
										type: "text",
										value: gtmContainerId,
										onChange: (e) => setGtmContainerId(e.target.value),
										placeholder: "GTM-XXXXXXX",
										className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
									})] })]
								}),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									htmlFor: "gsc-token",
									className: "block text-xs font-medium mb-1",
									children: "Google Search Console Verification Meta Content"
								}), /* @__PURE__ */ jsx("input", {
									id: "gsc-token",
									type: "text",
									value: gscVerificationToken,
									onChange: (e) => setGscVerificationToken(e.target.value),
									placeholder: "Paste content token from Google Search Console HTML tag method",
									className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
								})] }),
								/* @__PURE__ */ jsxs("label", {
									className: "flex items-center gap-2 text-xs font-medium cursor-pointer pt-1",
									children: [/* @__PURE__ */ jsx("input", {
										type: "checkbox",
										checked: consentRequired,
										onChange: (e) => setConsentRequired(e.target.checked)
									}), "Require explicit visitor consent before loading GA4 / GTM tracking scripts"]
								}),
								/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
									className: "block text-xs font-medium mb-1",
									children: "Consent Notice Text"
								}), /* @__PURE__ */ jsx("textarea", {
									rows: 2,
									value: consentBannerText,
									onChange: (e) => setConsentBannerText(e.target.value),
									className: "w-full px-3 py-2 text-xs border border-[#D6CEBE]"
								})] })
							]
						})
					]
				}), /* @__PURE__ */ jsxs("div", {
					className: "bg-white border border-[#E5E0D8] p-6 space-y-4",
					children: [
						/* @__PURE__ */ jsx("h2", {
							className: "font-serif text-xl font-semibold text-[#141413]",
							children: "Global SEO Configuration"
						}),
						/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
							className: "block text-xs font-medium mb-1",
							children: "Title Template"
						}), /* @__PURE__ */ jsx("input", {
							type: "text",
							value: titleTemplate,
							onChange: (e) => setTitleTemplate(e.target.value),
							className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
						})] }),
						/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
							className: "block text-xs font-medium mb-1",
							children: "Homepage Default Title"
						}), /* @__PURE__ */ jsx("input", {
							type: "text",
							value: defaultTitle,
							onChange: (e) => setDefaultTitle(e.target.value),
							className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
						})] }),
						/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
							className: "block text-xs font-medium mb-1",
							children: "Default Meta Description"
						}), /* @__PURE__ */ jsx("textarea", {
							rows: 3,
							value: defaultDescription,
							onChange: (e) => setDefaultDescription(e.target.value),
							className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
						})] }),
						/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
							className: "block text-xs font-medium mb-1",
							children: "Default Open Graph Image URL"
						}), /* @__PURE__ */ jsx("input", {
							type: "text",
							value: defaultOgImage,
							onChange: (e) => setDefaultOgImage(e.target.value),
							className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
						})] }),
						/* @__PURE__ */ jsxs("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
							children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
								className: "block text-xs font-medium mb-1",
								children: "Default Robots Directive"
							}), /* @__PURE__ */ jsx("input", {
								type: "text",
								value: defaultRobots,
								onChange: (e) => setDefaultRobots(e.target.value),
								className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
							})] }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
								className: "block text-xs font-medium mb-1",
								children: "X / Twitter Handle"
							}), /* @__PURE__ */ jsx("input", {
								type: "text",
								value: twitterHandle,
								onChange: (e) => setTwitterHandle(e.target.value),
								className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
							})] })]
						}),
						/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
							className: "block text-xs font-medium mb-1",
							children: "Sitemap Article Change Frequency"
						}), /* @__PURE__ */ jsxs("select", {
							value: sitemapChangeFreq,
							onChange: (e) => setSitemapChangeFreq(e.target.value),
							className: "w-full px-3 py-2 text-xs border border-[#D6CEBE]",
							children: [
								/* @__PURE__ */ jsx("option", {
									value: "hourly",
									children: "hourly"
								}),
								/* @__PURE__ */ jsx("option", {
									value: "daily",
									children: "daily"
								}),
								/* @__PURE__ */ jsx("option", {
									value: "weekly",
									children: "weekly"
								}),
								/* @__PURE__ */ jsx("option", {
									value: "monthly",
									children: "monthly"
								})
							]
						})] }),
						/* @__PURE__ */ jsxs("div", {
							className: "space-y-2 pt-2",
							children: [/* @__PURE__ */ jsxs("label", {
								className: "flex items-center gap-2 text-xs font-medium cursor-pointer",
								children: [/* @__PURE__ */ jsx("input", {
									type: "checkbox",
									checked: enableOrganizationSchema,
									onChange: (e) => setEnableOrganizationSchema(e.target.checked)
								}), "Emit Organization JSON-LD Schema across public pages"]
							}), /* @__PURE__ */ jsxs("label", {
								className: "flex items-center gap-2 text-xs font-medium cursor-pointer",
								children: [/* @__PURE__ */ jsx("input", {
									type: "checkbox",
									checked: enableWebsiteSchema,
									onChange: (e) => setEnableWebsiteSchema(e.target.checked)
								}), "Emit WebSite SearchAction JSON-LD Schema on Homepage"]
							})]
						}),
						/* @__PURE__ */ jsx("div", {
							className: "pt-4 border-t border-[#E5E0D8]",
							children: /* @__PURE__ */ jsx("button", {
								type: "submit",
								disabled: saving,
								className: "px-6 py-2.5 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer",
								children: saving ? "Saving Configuration..." : "Save Site & SEO Settings"
							})
						})
					]
				})]
			})
		]
	});
}
// src/components/admin/TaxonomyManagers.tsx
function CategoriesManager({ categories, onReload }) {
	const [name, setName] = useState("");
	const [slug, setSlug] = useState("");
	const [description, setDescription] = useState("");
	const [seoTitle, setSeoTitle] = useState("");
	const [seoDescription, setSeoDescription] = useState("");
	const [sortOrder, setSortOrder] = useState(10);
	const [saving, setSaving] = useState(false);
	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!name.trim() || !description.trim()) return;
		setSaving(true);
		try {
			await saveCategory({
				name,
				slug: slug || buildSlug(name),
				description,
				seoTitle: seoTitle || name,
				seoDescription: seoDescription || description,
				sortOrder
			});
			setName("");
			setSlug("");
			setDescription("");
			setSeoTitle("");
			setSeoDescription("");
			await onReload();
		} finally {
			setSaving(false);
		}
	};
	return /* @__PURE__ */ jsxs("div", {
		className: "grid grid-cols-1 lg:grid-cols-12 gap-8",
		children: [/* @__PURE__ */ jsxs("form", {
			onSubmit: handleSubmit,
			className: "lg:col-span-5 bg-white border border-[#E5E0D8] p-6 space-y-4 h-fit",
			children: [
				/* @__PURE__ */ jsx("h2", {
					className: "font-serif text-xl font-semibold",
					children: "Add Category"
				}),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Name"
				}), /* @__PURE__ */ jsx("input", {
					required: true,
					value: name,
					onChange: (e) => {
						setName(e.target.value);
						if (!slug) setSlug(buildSlug(e.target.value));
					},
					className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "URL Slug"
				}), /* @__PURE__ */ jsx("input", {
					required: true,
					value: slug,
					onChange: (e) => setSlug(buildSlug(e.target.value)),
					className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Description"
				}), /* @__PURE__ */ jsx("textarea", {
					required: true,
					rows: 2,
					value: description,
					onChange: (e) => setDescription(e.target.value),
					className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsxs("div", {
					className: "grid grid-cols-2 gap-3",
					children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
						className: "block text-xs font-medium mb-1",
						children: "SEO Title"
					}), /* @__PURE__ */ jsx("input", {
						value: seoTitle,
						onChange: (e) => setSeoTitle(e.target.value),
						className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
					})] }), /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
						className: "block text-xs font-medium mb-1",
						children: "Sort Order"
					}), /* @__PURE__ */ jsx("input", {
						type: "number",
						value: sortOrder,
						onChange: (e) => setSortOrder(Number(e.target.value)),
						className: "w-full px-3 py-2 text-sm font-mono border border-[#D6CEBE]"
					})] })]
				}),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "SEO Meta Description"
				}), /* @__PURE__ */ jsx("textarea", {
					rows: 2,
					value: seoDescription,
					onChange: (e) => setSeoDescription(e.target.value),
					className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsx("button", {
					type: "submit",
					disabled: saving,
					className: "px-4 py-2 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer",
					children: saving ? "Saving..." : "Save Category"
				})
			]
		}), /* @__PURE__ */ jsx("div", {
			className: "lg:col-span-7 bg-white border border-[#E5E0D8] overflow-x-auto",
			children: /* @__PURE__ */ jsxs("table", {
				className: "w-full text-left text-sm",
				children: [/* @__PURE__ */ jsx("thead", {
					className: "bg-[#F5F1E9] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#57534E]",
					children: /* @__PURE__ */ jsxs("tr", { children: [
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4",
							children: "Category"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4",
							children: "Slug"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4 text-right",
							children: "Order"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4 text-right",
							children: "Action"
						})
					] })
				}), /* @__PURE__ */ jsx("tbody", {
					className: "divide-y divide-[#E5E0D8]",
					children: categories.map((cat) => /* @__PURE__ */ jsxs("tr", {
						className: "hover:bg-[#FBF9F5]",
						children: [
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 font-medium",
								children: cat.name
							}),
							/* @__PURE__ */ jsxs("td", {
								className: "py-3 px-4 font-mono text-xs text-[#57534E]",
								children: ["/category/", cat.slug]
							}),
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 text-right font-mono tabular-nums text-xs",
								children: cat.sortOrder
							}),
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 text-right",
								children: /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: async () => {
										await deleteCategory(cat.id);
										await onReload();
									},
									"aria-label": `Delete category ${cat.name}`,
									className: "p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer",
									children: /* @__PURE__ */ jsx(Trash2, { className: "w-4 h-4" })
								})
							})
						]
					}, cat.id))
				})]
			})
		})]
	});
}
function TagsManager({ tags, onReload }) {
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [saving, setSaving] = useState(false);
	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!name.trim()) return;
		setSaving(true);
		try {
			await saveTag({
				name,
				slug: buildSlug(name),
				description
			});
			setName("");
			setDescription("");
			await onReload();
		} finally {
			setSaving(false);
		}
	};
	return /* @__PURE__ */ jsxs("div", {
		className: "grid grid-cols-1 lg:grid-cols-12 gap-8",
		children: [/* @__PURE__ */ jsxs("form", {
			onSubmit: handleSubmit,
			className: "lg:col-span-5 bg-white border border-[#E5E0D8] p-6 space-y-4 h-fit",
			children: [
				/* @__PURE__ */ jsx("h2", {
					className: "font-serif text-xl font-semibold",
					children: "Add Tag"
				}),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Tag Name"
				}), /* @__PURE__ */ jsx("input", {
					required: true,
					value: name,
					onChange: (e) => setName(e.target.value),
					className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Description"
				}), /* @__PURE__ */ jsx("input", {
					value: description,
					onChange: (e) => setDescription(e.target.value),
					className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsx("button", {
					type: "submit",
					disabled: saving,
					className: "px-4 py-2 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer",
					children: saving ? "Saving..." : "Save Tag"
				})
			]
		}), /* @__PURE__ */ jsx("div", {
			className: "lg:col-span-7 bg-white border border-[#E5E0D8] overflow-x-auto",
			children: /* @__PURE__ */ jsxs("table", {
				className: "w-full text-left text-sm",
				children: [/* @__PURE__ */ jsx("thead", {
					className: "bg-[#F5F1E9] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#57534E]",
					children: /* @__PURE__ */ jsxs("tr", { children: [
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4",
							children: "Tag"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4",
							children: "Slug"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4 text-right",
							children: "Action"
						})
					] })
				}), /* @__PURE__ */ jsx("tbody", {
					className: "divide-y divide-[#E5E0D8]",
					children: tags.map((tag) => /* @__PURE__ */ jsxs("tr", {
						className: "hover:bg-[#FBF9F5]",
						children: [
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 font-medium",
								children: tag.name
							}),
							/* @__PURE__ */ jsxs("td", {
								className: "py-3 px-4 font-mono text-xs text-[#57534E]",
								children: ["#", tag.slug]
							}),
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 text-right",
								children: /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: async () => {
										await deleteTag(tag.id);
										await onReload();
									},
									"aria-label": `Delete tag ${tag.name}`,
									className: "p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer",
									children: /* @__PURE__ */ jsx(Trash2, { className: "w-4 h-4" })
								})
							})
						]
					}, tag.id))
				})]
			})
		})]
	});
}
function AuthorsManager({ authors, onReload }) {
	const [name, setName] = useState("");
	const [role, setRole] = useState("");
	const [bio, setBio] = useState("");
	const [avatarUrl, setAvatarUrl] = useState("/src/assets/images/author_elena_rostova_1796664437195.jpg");
	const [expertise, setExpertise] = useState("");
	const [saving, setSaving] = useState(false);
	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!name.trim() || !role.trim() || bio.trim().length < 10) return;
		setSaving(true);
		try {
			await saveAuthor({
				name,
				slug: buildSlug(name),
				role,
				bio,
				avatarUrl,
				avatarAlt: `Portrait of ${name}`,
				expertise
			});
			setName("");
			setRole("");
			setBio("");
			setExpertise("");
			await onReload();
		} finally {
			setSaving(false);
		}
	};
	return /* @__PURE__ */ jsxs("div", {
		className: "grid grid-cols-1 lg:grid-cols-12 gap-8",
		children: [/* @__PURE__ */ jsxs("form", {
			onSubmit: handleSubmit,
			className: "lg:col-span-5 bg-white border border-[#E5E0D8] p-6 space-y-4 h-fit",
			children: [
				/* @__PURE__ */ jsx("h2", {
					className: "font-serif text-xl font-semibold",
					children: "Add Author"
				}),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Full Name"
				}), /* @__PURE__ */ jsx("input", {
					required: true,
					value: name,
					onChange: (e) => setName(e.target.value),
					className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Newsroom Role"
				}), /* @__PURE__ */ jsx("input", {
					required: true,
					value: role,
					onChange: (e) => setRole(e.target.value),
					className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Biography (min 10 chars)"
				}), /* @__PURE__ */ jsx("textarea", {
					required: true,
					rows: 3,
					value: bio,
					onChange: (e) => setBio(e.target.value),
					className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Portrait URL"
				}), /* @__PURE__ */ jsx("input", {
					required: true,
					value: avatarUrl,
					onChange: (e) => setAvatarUrl(e.target.value),
					className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Coverage Beats"
				}), /* @__PURE__ */ jsx("input", {
					value: expertise,
					onChange: (e) => setExpertise(e.target.value),
					className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsx("button", {
					type: "submit",
					disabled: saving,
					className: "px-4 py-2 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer",
					children: saving ? "Saving..." : "Save Author"
				})
			]
		}), /* @__PURE__ */ jsx("div", {
			className: "lg:col-span-7 bg-white border border-[#E5E0D8] overflow-x-auto",
			children: /* @__PURE__ */ jsxs("table", {
				className: "w-full text-left text-sm",
				children: [/* @__PURE__ */ jsx("thead", {
					className: "bg-[#F5F1E9] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#57534E]",
					children: /* @__PURE__ */ jsxs("tr", { children: [
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4",
							children: "Author"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4",
							children: "Role"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4",
							children: "Profile URL"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4 text-right",
							children: "Action"
						})
					] })
				}), /* @__PURE__ */ jsx("tbody", {
					className: "divide-y divide-[#E5E0D8]",
					children: authors.map((au) => /* @__PURE__ */ jsxs("tr", {
						className: "hover:bg-[#FBF9F5]",
						children: [
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 font-medium",
								children: au.name
							}),
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 text-xs text-[#57534E]",
								children: au.role
							}),
							/* @__PURE__ */ jsxs("td", {
								className: "py-3 px-4 font-mono text-xs text-[#57534E]",
								children: ["/author/", au.slug]
							}),
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 text-right",
								children: /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: async () => {
										await deleteAuthor(au.id);
										await onReload();
									},
									"aria-label": `Delete author ${au.name}`,
									className: "p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer",
									children: /* @__PURE__ */ jsx(Trash2, { className: "w-4 h-4" })
								})
							})
						]
					}, au.id))
				})]
			})
		})]
	});
}
function RedirectsManager({ redirects, onReload }) {
	const [sourcePath, setSourcePath] = useState("");
	const [targetPath, setTargetPath] = useState("");
	const [statusCode, setStatusCode] = useState(301);
	const [notes, setNotes] = useState("");
	const [saving, setSaving] = useState(false);
	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!sourcePath.trim() || !targetPath.trim()) return;
		setSaving(true);
		try {
			await saveRedirect({
				sourcePath,
				targetPath,
				statusCode,
				active: true,
				notes
			});
			setSourcePath("");
			setTargetPath("");
			setNotes("");
			await onReload();
		} finally {
			setSaving(false);
		}
	};
	return /* @__PURE__ */ jsxs("div", {
		className: "grid grid-cols-1 lg:grid-cols-12 gap-8",
		children: [/* @__PURE__ */ jsxs("form", {
			onSubmit: handleSubmit,
			className: "lg:col-span-5 bg-white border border-[#E5E0D8] p-6 space-y-4 h-fit",
			children: [
				/* @__PURE__ */ jsx("h2", {
					className: "font-serif text-xl font-semibold",
					children: "Add Redirect Rule"
				}),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Source Path"
				}), /* @__PURE__ */ jsx("input", {
					required: true,
					placeholder: "/old-slug",
					value: sourcePath,
					onChange: (e) => setSourcePath(e.target.value),
					className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Target Path"
				}), /* @__PURE__ */ jsx("input", {
					required: true,
					placeholder: "/articles/new-slug",
					value: targetPath,
					onChange: (e) => setTargetPath(e.target.value),
					className: "w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "HTTP Status Code"
				}), /* @__PURE__ */ jsxs("select", {
					value: statusCode,
					onChange: (e) => setStatusCode(Number(e.target.value) === 302 ? 302 : 301),
					className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]",
					children: [/* @__PURE__ */ jsx("option", {
						value: 301,
						children: "301 Permanent Redirect"
					}), /* @__PURE__ */ jsx("option", {
						value: 302,
						children: "302 Temporary Redirect"
					})]
				})] }),
				/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("label", {
					className: "block text-xs font-medium mb-1",
					children: "Notes"
				}), /* @__PURE__ */ jsx("input", {
					value: notes,
					onChange: (e) => setNotes(e.target.value),
					className: "w-full px-3 py-2 text-sm border border-[#D6CEBE]"
				})] }),
				/* @__PURE__ */ jsx("button", {
					type: "submit",
					disabled: saving,
					className: "px-4 py-2 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer",
					children: saving ? "Saving..." : "Create Redirect"
				})
			]
		}), /* @__PURE__ */ jsx("div", {
			className: "lg:col-span-7 bg-white border border-[#E5E0D8] overflow-x-auto",
			children: /* @__PURE__ */ jsxs("table", {
				className: "w-full text-left text-sm",
				children: [/* @__PURE__ */ jsx("thead", {
					className: "bg-[#F5F1E9] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#57534E]",
					children: /* @__PURE__ */ jsxs("tr", { children: [
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4",
							children: "Source"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4",
							children: "Target"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4 text-right",
							children: "Code"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "py-3 px-4 text-right",
							children: "Action"
						})
					] })
				}), /* @__PURE__ */ jsx("tbody", {
					className: "divide-y divide-[#E5E0D8]",
					children: redirects.map((r) => /* @__PURE__ */ jsxs("tr", {
						className: "hover:bg-[#FBF9F5]",
						children: [
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 font-mono text-xs",
								children: r.sourcePath
							}),
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 font-mono text-xs text-[#9A3412]",
								children: r.targetPath
							}),
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 text-right font-mono tabular-nums text-xs",
								children: r.statusCode
							}),
							/* @__PURE__ */ jsx("td", {
								className: "py-3 px-4 text-right",
								children: /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: async () => {
										await deleteRedirect(r.id);
										await onReload();
									},
									"aria-label": `Delete redirect ${r.sourcePath}`,
									className: "p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer",
									children: /* @__PURE__ */ jsx(Trash2, { className: "w-4 h-4" })
								})
							})
						]
					}, r.id))
				})]
			})
		})]
	});
}
// src/pages/AdminPage.tsx
function AdminPage() {
	const [authReady, setAuthReady] = useState(false);
	const [user, setUser] = useState(null);
	const [isAdmin, setIsAdmin] = useState(false);
	const [authError, setAuthError] = useState("");
	const [tab, setTab] = useState("overview");
	const [statusFilter, setStatusFilter] = useState("all");
	const [searchTerm, setSearchTerm] = useState("");
	const [editingArticle, setEditingArticle] = useState(void 0);
	const { baseUrl } = useRouter();
	const [articles, setArticles] = useState([]);
	const [categories, setCategories] = useState([]);
	const [tags, setTags] = useState([]);
	const [authors, setAuthors] = useState([]);
	const [redirects, setRedirects] = useState([]);
	const [siteSettings, setSiteSettings] = useState(SEED_SITE_SETTINGS);
	const [seoConfig, setSeoConfig] = useState(SEED_SEO_CONFIG);
	const [mediaAssets, setMediaAssets] = useState([]);
	const [subscribers, setSubscribers] = useState([]);
	const [messages, setMessages] = useState([]);
	const [loadingData, setLoadingData] = useState(false);
	const [seeding, setSeeding] = useState(false);
	useEffect(() => {
		const authInstance = getClientAuth();
		const unsub = onAuthStateChanged(authInstance, async (nextUser) => {
			setUser(nextUser);
			if (nextUser) {
				const verified = await checkIsVerifiedAdmin(nextUser);
				setIsAdmin(verified);
				if (verified) await syncAdminProfile(nextUser).catch(() => {});
			} else setIsAdmin(false);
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
				listSubscribersAndMessages()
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
		if (authReady && isAdmin) loadAdminData();
	}, [
		authReady,
		isAdmin,
		loadAdminData
	]);
	const handleSignIn = async () => {
		setAuthError("");
		try {
			await signInWithGoogleAdmin();
		} catch (err) {
			setAuthError(err instanceof Error ? err.message : "Unable to complete Google sign-in.");
		}
	};
	const handleQuickStatus = async (art, nextStatus) => {
		if (!user) return;
		await saveAdminArticle({
			...art,
			status: nextStatus,
			publishedAt: nextStatus === "published" ? art.publishedAt || (/* @__PURE__ */ new Date()).toISOString() : art.publishedAt
		}, user, `Changed status to ${nextStatus}`);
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
	if (!authReady) return /* @__PURE__ */ jsx("main", {
		className: "min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6",
		children: /* @__PURE__ */ jsx("p", {
			className: "text-sm text-[#57534E]",
			children: "Verifying editorial session..."
		})
	});
	if (!user) return /* @__PURE__ */ jsx("main", {
		className: "min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-w-md w-full bg-white border border-[#E5E0D8] p-8",
			children: [
				/* @__PURE__ */ jsx("p", {
					className: "text-xs uppercase tracking-widest text-[#9A3412] font-medium mb-2",
					children: "Restricted Newsroom Workspace"
				}),
				/* @__PURE__ */ jsxs("h1", {
					className: "font-serif text-3xl font-bold text-[#141413] mb-3",
					children: [SITE_NAME, " Admin Studio"]
				}),
				/* @__PURE__ */ jsx("p", {
					className: "text-sm text-[#57534E] leading-relaxed mb-6",
					children: "Sign in with your verified Google editor account to publish articles, manage SEO metadata, configure redirects, and review reader correspondence. This console is excluded from search indexing."
				}),
				authError ? /* @__PURE__ */ jsx("p", {
					role: "alert",
					className: "text-xs text-[#B91C1C] mb-4",
					children: authError
				}) : null,
				/* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: handleSignIn,
					className: "w-full py-2.5 px-4 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] transition-colors cursor-pointer",
					children: "Sign in with Google"
				}),
				/* @__PURE__ */ jsx("div", {
					className: "mt-6 pt-4 border-t border-[#E5E0D8]",
					children: /* @__PURE__ */ jsxs(AppLink, {
						href: "/",
						className: "inline-flex items-center gap-1.5 text-xs text-[#57534E] hover:text-[#141413]",
						children: [/* @__PURE__ */ jsx(ArrowLeft, {
							className: "w-3.5 h-3.5",
							"aria-hidden": "true"
						}), "Return to Public Website"]
					})
				})
			]
		})
	});
	if (!isAdmin) return /* @__PURE__ */ jsx("main", {
		className: "min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-w-md w-full bg-white border border-[#E5E0D8] p-8",
			children: [
				/* @__PURE__ */ jsx("h1", {
					className: "font-serif text-2xl font-bold text-[#141413] mb-2",
					children: "Access Restricted"
				}),
				/* @__PURE__ */ jsxs("p", {
					className: "text-sm text-[#57534E] mb-6",
					children: [
						"Signed in as ",
						/* @__PURE__ */ jsx("span", {
							className: "font-mono text-xs",
							children: user.email
						}),
						", which does not have administrator privileges on this publication."
					]
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "flex items-center gap-3",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: () => signOutAdmin(),
						className: "px-4 py-2 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer",
						children: "Sign Out"
					}), /* @__PURE__ */ jsx(AppLink, {
						href: "/",
						className: "px-4 py-2 text-xs font-medium border border-[#D6CEBE]",
						children: "Public Site"
					})]
				})
			]
		})
	});
	const filteredArticles = articles.filter((a) => {
		if (statusFilter !== "all" && a.status !== statusFilter) return false;
		if (searchTerm.trim()) {
			const q = searchTerm.toLowerCase();
			return a.title.toLowerCase().includes(q) || a.slug.toLowerCase().includes(q);
		}
		return true;
	});
	const publishedCount = articles.filter((a) => a.status === "published").length;
	const scheduledCount = articles.filter((a) => a.status === "scheduled").length;
	const draftCount = articles.filter((a) => a.status === "draft").length;
	const adminCatalog = {
		articles,
		categories,
		tags,
		authors,
		redirects,
		siteSettings,
		seoConfig
	};
	const seoAuditSummary = runTechnicalSeoAudit(adminCatalog, baseUrl);
	return /* @__PURE__ */ jsxs("div", {
		className: "min-h-screen bg-[#F5F2EC] text-[#141413] flex flex-col lg:flex-row",
		children: [/* @__PURE__ */ jsxs("aside", {
			className: "w-full lg:w-64 bg-[#141413] text-[#E7E5E4] shrink-0 flex flex-col",
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: "p-5 border-b border-[#292524]",
					children: [/* @__PURE__ */ jsx("p", {
						className: "font-serif text-lg font-bold text-white",
						children: SITE_NAME
					}), /* @__PURE__ */ jsx("p", {
						className: "text-[11px] uppercase tracking-widest text-[#A8A29E] mt-0.5",
						children: "Editorial Admin"
					})]
				}),
				/* @__PURE__ */ jsx("nav", {
					"aria-label": "Admin sections",
					className: "p-3 flex lg:flex-col gap-1 overflow-x-auto",
					children: [
						{
							id: "overview",
							label: "Overview",
							icon: LayoutDashboard
						},
						{
							id: "articles",
							label: "Articles",
							icon: FileText
						},
						{
							id: "audit",
							label: "SEO Audit",
							icon: ShieldCheck
						},
						{
							id: "settings",
							label: "Site & Analytics",
							icon: Settings
						},
						{
							id: "categories",
							label: "Categories",
							icon: FolderOpen
						},
						{
							id: "tags",
							label: "Tags",
							icon: Tags
						},
						{
							id: "authors",
							label: "Authors",
							icon: Users
						},
						{
							id: "redirects",
							label: "Redirects",
							icon: Link
						},
						{
							id: "media",
							label: "Media Library",
							icon: Image$1
						},
						{
							id: "audience",
							label: "Subscribers & Inbox",
							icon: Mail
						}
					].map((item) => {
						const Icon = item.icon;
						const active = tab === item.id && editingArticle === void 0;
						return /* @__PURE__ */ jsxs("button", {
							type: "button",
							onClick: () => {
								setEditingArticle(void 0);
								setTab(item.id);
							},
							className: `flex items-center gap-2.5 px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${active ? "bg-[#9A3412] text-white" : "text-[#D6D3D1] hover:bg-[#292524] hover:text-white"}`,
							children: [/* @__PURE__ */ jsx(Icon, {
								className: "w-4 h-4 shrink-0",
								"aria-hidden": "true"
							}), item.label]
						}, item.id);
					})
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "mt-auto p-4 border-t border-[#292524] space-y-2 text-xs",
					children: [/* @__PURE__ */ jsx("p", {
						className: "text-[#A8A29E] truncate",
						children: user.email
					}), /* @__PURE__ */ jsxs("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ jsx(AppLink, {
							href: "/",
							className: "text-white hover:underline",
							children: "View Site"
						}), /* @__PURE__ */ jsxs("button", {
							type: "button",
							onClick: () => signOutAdmin(),
							className: "inline-flex items-center gap-1 text-[#A8A29E] hover:text-white cursor-pointer",
							children: [/* @__PURE__ */ jsx(LogOut, {
								className: "w-3.5 h-3.5",
								"aria-hidden": "true"
							}), "Sign out"]
						})]
					})]
				})
			]
		}), /* @__PURE__ */ jsxs("div", {
			className: "flex-1 min-w-0",
			children: [/* @__PURE__ */ jsxs("header", {
				className: "bg-white border-b border-[#E5E0D8] px-6 py-4 flex flex-wrap items-center justify-between gap-4",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "text-xs font-mono text-[#57534E]",
					children: ["Admin Studio / ", /* @__PURE__ */ jsx("span", {
						className: "text-[#141413] font-semibold capitalize",
						children: editingArticle !== void 0 ? "Article Editor" : tab
					})]
				}), /* @__PURE__ */ jsxs("button", {
					type: "button",
					onClick: () => {
						setTab("articles");
						setEditingArticle(null);
					},
					className: "inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer",
					children: [/* @__PURE__ */ jsx(Plus, {
						className: "w-3.5 h-3.5",
						"aria-hidden": "true"
					}), "New Article"]
				})]
			}), /* @__PURE__ */ jsxs("main", {
				className: "p-6 max-w-7xl mx-auto",
				children: [
					editingArticle !== void 0 ? /* @__PURE__ */ jsx(ArticleEditorPanel, {
						initialArticle: editingArticle,
						allArticles: articles,
						categories,
						tags,
						authors,
						mediaAssets,
						user,
						onSaved: async () => {
							setEditingArticle(void 0);
							setTab("articles");
							await loadAdminData();
						},
						onCancel: () => setEditingArticle(void 0)
					}) : null,
					editingArticle === void 0 && tab === "overview" ? /* @__PURE__ */ jsxs("div", {
						className: "space-y-8",
						children: [
							/* @__PURE__ */ jsx("div", {
								className: "grid grid-cols-2 md:grid-cols-4 gap-4",
								children: [
									{
										label: "Published Articles",
										val: publishedCount
									},
									{
										label: "Scheduled Queue",
										val: scheduledCount
									},
									{
										label: "Drafts in Progress",
										val: draftCount
									},
									{
										label: "Active Redirects",
										val: redirects.filter((r) => r.active).length
									},
									{
										label: "Coverage Categories",
										val: categories.length
									},
									{
										label: "Editorial Authors",
										val: authors.length
									},
									{
										label: "Newsletter Subscribers",
										val: subscribers.length
									},
									{
										label: "Reader Messages",
										val: messages.length
									}
								].map((stat) => /* @__PURE__ */ jsxs("div", {
									className: "bg-white border border-[#E5E0D8] p-5",
									children: [/* @__PURE__ */ jsx("p", {
										className: "text-xs text-[#57534E] mb-1",
										children: stat.label
									}), /* @__PURE__ */ jsx("p", {
										className: "text-2xl font-mono font-semibold tabular-nums text-[#141413]",
										children: stat.val
									})]
								}, stat.label))
							}),
							articles.length === 0 && !loadingData ? /* @__PURE__ */ jsxs("div", {
								className: "bg-white border border-[#E5E0D8] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4",
								children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h2", {
									className: "font-serif text-lg font-semibold",
									children: "Firestore Editorial Catalog is Empty"
								}), /* @__PURE__ */ jsx("p", {
									className: "text-sm text-[#57534E]",
									children: "Import the starter reporting catalog (6 articles, 4 categories, 6 tags, 2 authors, 2 redirects) into Firestore to begin editing live records."
								})] }), /* @__PURE__ */ jsx("button", {
									type: "button",
									disabled: seeding,
									onClick: handleSeedStarter,
									className: "px-4 py-2 text-xs font-semibold bg-[#9A3412] text-white hover:bg-[#7C2D12] whitespace-nowrap shrink-0 cursor-pointer",
									children: seeding ? "Publishing Catalog..." : "Publish Starter Catalog"
								})]
							}) : null,
							/* @__PURE__ */ jsxs("div", {
								className: "bg-white border border-[#E5E0D8] p-6",
								children: [/* @__PURE__ */ jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2 mb-4",
									children: [/* @__PURE__ */ jsx("h2", {
										className: "font-serif text-lg font-semibold",
										children: "Technical SEO & Analytics Readiness"
									}), /* @__PURE__ */ jsxs("button", {
										type: "button",
										onClick: () => setTab("audit"),
										className: "text-xs font-semibold text-[#9A3412] hover:underline cursor-pointer",
										children: [
											"Open Full SEO Audit (",
											seoAuditSummary.score,
											"/100) →"
										]
									})]
								}), /* @__PURE__ */ jsxs("div", {
									className: "grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs",
									children: [
										/* @__PURE__ */ jsxs("div", {
											className: "p-4 bg-[#FBF9F5] border border-[#E5E0D8]",
											children: [/* @__PURE__ */ jsx("p", {
												className: "font-semibold mb-1",
												children: "Dynamic XML Sitemap"
											}), /* @__PURE__ */ jsx("a", {
												href: "/sitemap.xml",
												target: "_blank",
												rel: "noopener noreferrer",
												className: "font-mono text-[#9A3412] hover:underline",
												children: "/sitemap.xml"
											})]
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "p-4 bg-[#FBF9F5] border border-[#E5E0D8]",
											children: [/* @__PURE__ */ jsx("p", {
												className: "font-semibold mb-1",
												children: "Crawler Directives"
											}), /* @__PURE__ */ jsx("a", {
												href: "/robots.txt",
												target: "_blank",
												rel: "noopener noreferrer",
												className: "font-mono text-[#9A3412] hover:underline",
												children: "/robots.txt"
											})]
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "p-4 bg-[#FBF9F5] border border-[#E5E0D8]",
											children: [/* @__PURE__ */ jsx("p", {
												className: "font-semibold mb-1",
												children: "Admin Robots Protection"
											}), /* @__PURE__ */ jsx("p", {
												className: "font-mono text-[#14532D]",
												children: "noindex, nofollow active"
											})]
										}),
										/* @__PURE__ */ jsxs("div", {
											className: "p-4 bg-[#FBF9F5] border border-[#E5E0D8]",
											children: [/* @__PURE__ */ jsx("p", {
												className: "font-semibold mb-1",
												children: "GA4 / Search Console"
											}), /* @__PURE__ */ jsx("p", {
												className: "font-mono text-[#57534E]",
												children: siteSettings.ga4MeasurementId || siteSettings.gtmContainerId || "Not configured"
											})]
										})
									]
								})]
							})
						]
					}) : null,
					editingArticle === void 0 && tab === "articles" ? /* @__PURE__ */ jsxs("div", {
						className: "space-y-4",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "flex flex-wrap items-center justify-between gap-3",
							children: [/* @__PURE__ */ jsx("div", {
								className: "flex items-center gap-1.5",
								children: [
									"all",
									"published",
									"scheduled",
									"draft"
								].map((st) => /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => setStatusFilter(st),
									className: `px-3 py-1.5 text-xs font-medium capitalize border cursor-pointer ${statusFilter === st ? "bg-[#141413] text-white border-[#141413]" : "bg-white text-[#57534E] border-[#D6CEBE]"}`,
									children: st
								}, st))
							}), /* @__PURE__ */ jsx("input", {
								type: "search",
								value: searchTerm,
								onChange: (e) => setSearchTerm(e.target.value),
								placeholder: "Filter articles...",
								className: "px-3 py-1.5 text-xs bg-white border border-[#D6CEBE] w-64"
							})]
						}), /* @__PURE__ */ jsx("div", {
							className: "bg-white border border-[#E5E0D8] overflow-x-auto",
							children: /* @__PURE__ */ jsxs("table", {
								className: "w-full text-left text-sm",
								children: [/* @__PURE__ */ jsx("thead", {
									className: "bg-[#F5F1E9] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#57534E]",
									children: /* @__PURE__ */ jsxs("tr", { children: [
										/* @__PURE__ */ jsx("th", {
											className: "py-3 px-4",
											children: "Title & Slug"
										}),
										/* @__PURE__ */ jsx("th", {
											className: "py-3 px-4",
											children: "Desk"
										}),
										/* @__PURE__ */ jsx("th", {
											className: "py-3 px-4",
											children: "Status"
										}),
										/* @__PURE__ */ jsx("th", {
											className: "py-3 px-4",
											children: "Updated"
										}),
										/* @__PURE__ */ jsx("th", {
											className: "py-3 px-4 text-right",
											children: "Actions"
										})
									] })
								}), /* @__PURE__ */ jsxs("tbody", {
									className: "divide-y divide-[#E5E0D8]",
									children: [filteredArticles.map((art) => /* @__PURE__ */ jsxs("tr", {
										className: "hover:bg-[#FBF9F5]",
										children: [
											/* @__PURE__ */ jsxs("td", {
												className: "py-3 px-4",
												children: [/* @__PURE__ */ jsx("p", {
													className: "font-medium text-[#141413]",
													children: art.title
												}), /* @__PURE__ */ jsxs("p", {
													className: "font-mono text-xs text-[#78716C]",
													children: ["/articles/", art.slug]
												})]
											}),
											/* @__PURE__ */ jsx("td", {
												className: "py-3 px-4 text-xs",
												children: art.categoryName
											}),
											/* @__PURE__ */ jsx("td", {
												className: "py-3 px-4 text-xs font-mono uppercase",
												children: /* @__PURE__ */ jsx("span", {
													className: art.status === "published" ? "text-[#14532D]" : art.status === "scheduled" ? "text-[#1E3A8A]" : "text-[#9A3412]",
													children: art.status
												})
											}),
											/* @__PURE__ */ jsx("td", {
												className: "py-3 px-4 text-xs font-mono tabular-nums text-[#57534E]",
												children: formatDisplayDate(art.updatedAt)
											}),
											/* @__PURE__ */ jsxs("td", {
												className: "py-3 px-4 text-right whitespace-nowrap space-x-2",
												children: [
													/* @__PURE__ */ jsx("button", {
														type: "button",
														onClick: () => setEditingArticle(art),
														className: "px-2.5 py-1 text-xs border border-[#D6CEBE] hover:border-[#141413] cursor-pointer",
														children: "Edit"
													}),
													art.status !== "published" ? /* @__PURE__ */ jsx("button", {
														type: "button",
														onClick: () => handleQuickStatus(art, "published"),
														className: "px-2.5 py-1 text-xs bg-[#14532D] text-white cursor-pointer",
														children: "Publish"
													}) : /* @__PURE__ */ jsx("button", {
														type: "button",
														onClick: () => handleQuickStatus(art, "draft"),
														className: "px-2.5 py-1 text-xs border border-[#D6CEBE] text-[#57534E] cursor-pointer",
														children: "Unpublish"
													}),
													/* @__PURE__ */ jsx("button", {
														type: "button",
														onClick: async () => {
															await deleteAdminArticle(art.id);
															await loadAdminData();
														},
														"aria-label": `Delete ${art.title}`,
														className: "p-1.5 text-[#78716C] hover:text-[#B91C1C] align-middle cursor-pointer",
														children: /* @__PURE__ */ jsx(Trash2, { className: "w-4 h-4" })
													})
												]
											})
										]
									}, art.id)), filteredArticles.length === 0 ? /* @__PURE__ */ jsx("tr", { children: /* @__PURE__ */ jsx("td", {
										colSpan: 5,
										className: "py-10 text-center text-sm text-[#57534E]",
										children: "No articles found in Firestore. Create a new article or publish the starter catalog from Overview."
									}) }) : null]
								})]
							})
						})]
					}) : null,
					editingArticle === void 0 && tab === "audit" ? /* @__PURE__ */ jsx(SeoAuditPanel, {
						catalog: adminCatalog,
						baseUrl,
						onEditArticle: (articleId) => {
							const found = articles.find((a) => a.id === articleId);
							if (found) {
								setTab("articles");
								setEditingArticle(found);
							}
						},
						onNavigateTab: (targetTab) => setTab(targetTab)
					}) : null,
					editingArticle === void 0 && tab === "settings" ? /* @__PURE__ */ jsx(SiteSettingsPanel, {
						siteSettings,
						seoConfig,
						authors,
						onReload: loadAdminData
					}) : null,
					editingArticle === void 0 && tab === "categories" ? /* @__PURE__ */ jsx(CategoriesManager, {
						categories,
						onReload: loadAdminData
					}) : null,
					editingArticle === void 0 && tab === "tags" ? /* @__PURE__ */ jsx(TagsManager, {
						tags,
						onReload: loadAdminData
					}) : null,
					editingArticle === void 0 && tab === "authors" ? /* @__PURE__ */ jsx(AuthorsManager, {
						authors,
						onReload: loadAdminData
					}) : null,
					editingArticle === void 0 && tab === "redirects" ? /* @__PURE__ */ jsx(RedirectsManager, {
						redirects,
						onReload: loadAdminData
					}) : null,
					editingArticle === void 0 && tab === "media" ? /* @__PURE__ */ jsxs("div", {
						className: "bg-white border border-[#E5E0D8] p-6",
						children: [/* @__PURE__ */ jsxs("h2", {
							className: "font-serif text-xl font-semibold mb-4",
							children: [
								"Uploaded Media Assets (",
								mediaAssets.length,
								")"
							]
						}), mediaAssets.length > 0 ? /* @__PURE__ */ jsx("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4",
							children: mediaAssets.map((m) => /* @__PURE__ */ jsxs("div", {
								className: "border border-[#E5E0D8] p-3",
								children: [
									/* @__PURE__ */ jsx("img", {
										src: m.url,
										alt: m.alt,
										className: "w-full aspect-video object-cover mb-2 bg-[#EBE6DF]"
									}),
									/* @__PURE__ */ jsx("p", {
										className: "text-xs font-semibold truncate",
										children: m.title
									}),
									/* @__PURE__ */ jsx("p", {
										className: "text-[11px] font-mono text-[#57534E] truncate",
										children: m.url
									}),
									/* @__PURE__ */ jsxs("p", {
										className: "text-[11px] font-mono tabular-nums text-[#78716C] mt-1",
										children: [
											m.width,
											"×",
											m.height,
											" · ",
											Math.round(m.sizeBytes / 1024),
											" KB"
										]
									})
								]
							}, m.id))
						}) : /* @__PURE__ */ jsx("p", {
							className: "text-sm text-[#57534E]",
							children: "Upload featured images inside the Article Editor to populate your WebP media library."
						})]
					}) : null,
					editingArticle === void 0 && tab === "audience" ? /* @__PURE__ */ jsxs("div", {
						className: "grid grid-cols-1 lg:grid-cols-2 gap-8",
						children: [/* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-6",
							children: [/* @__PURE__ */ jsxs("h2", {
								className: "font-serif text-xl font-semibold mb-4",
								children: [
									"Newsletter Subscribers (",
									subscribers.length,
									")"
								]
							}), /* @__PURE__ */ jsxs("ul", {
								className: "divide-y divide-[#E5E0D8] text-xs",
								children: [subscribers.map((s) => /* @__PURE__ */ jsxs("li", {
									className: "py-2.5 flex justify-between gap-2",
									children: [/* @__PURE__ */ jsx("span", {
										className: "font-mono",
										children: s.email
									}), /* @__PURE__ */ jsx("span", {
										className: "text-[#78716C]",
										children: s.sourcePage
									})]
								}, s.id)), subscribers.length === 0 ? /* @__PURE__ */ jsx("li", {
									className: "py-4 text-[#57534E]",
									children: "No subscribers yet."
								}) : null]
							})]
						}), /* @__PURE__ */ jsxs("div", {
							className: "bg-white border border-[#E5E0D8] p-6",
							children: [/* @__PURE__ */ jsxs("h2", {
								className: "font-serif text-xl font-semibold mb-4",
								children: [
									"Contact Messages (",
									messages.length,
									")"
								]
							}), /* @__PURE__ */ jsxs("ul", {
								className: "divide-y divide-[#E5E0D8] text-xs space-y-3",
								children: [messages.map((m) => /* @__PURE__ */ jsxs("li", {
									className: "pt-3 first:pt-0",
									children: [/* @__PURE__ */ jsxs("p", {
										className: "font-semibold",
										children: [
											m.name,
											" (",
											m.email,
											") · ",
											m.topic
										]
									}), /* @__PURE__ */ jsx("p", {
										className: "text-[#44403C] mt-1",
										children: m.message
									})]
								}, m.id)), messages.length === 0 ? /* @__PURE__ */ jsx("li", {
									className: "py-4 text-[#57534E]",
									children: "No contact messages yet."
								}) : null]
							})]
						})]
					}) : null
				]
			})]
		})]
	});
}
export { AdminPage as default };
