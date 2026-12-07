import { GoogleGenAI, Type } from '@google/genai';
import { stripHtmlToText } from './sanitize';

const GEMINI_MODEL = 'gemini-4-hydrogen';

export type AiSeoAssistMode = 'outline' | 'keywords' | 'optimize_seo';

export interface ExistingArticleSummary {
  slug: string;
  title: string;
  categoryName: string;
  excerpt: string;
}

export interface AiSeoAssistRequest {
  mode: AiSeoAssistMode;
  topicOrTitle: string;
  excerpt?: string;
  contentHtml?: string;
  categoryName?: string;
  featuredImageCaption?: string;
  currentImageAlt?: string;
  existingArticles: ExistingArticleSummary[];
}

export interface AiOutlineResult {
  suggestedHeadline: string;
  suggestedExcerpt: string;
  sections: Array<{
    heading: string;
    focus: string;
    subheadings: string[];
    questionsToVerify: string[];
  }>;
  outlineHtml: string;
  editorialVerificationNotice: string;
}

export interface AiKeywordsResult {
  primaryKeyword: string;
  secondaryKeywords: string[];
  searchIntent: string;
  intentExplanation: string;
  contentGaps: string[];
  duplicateWarnings: Array<{
    existingSlug: string;
    existingTitle: string;
    riskLevel: 'high' | 'moderate' | 'low';
    reason: string;
  }>;
}

export interface AiOptimizeResult {
  seoTitleSuggestions: string[];
  metaDescriptionSuggestions: string[];
  headingRecommendations: string[];
  contentImprovements: string[];
  contentGaps: string[];
  duplicateWarnings: Array<{
    existingSlug: string;
    existingTitle: string;
    riskLevel: 'high' | 'moderate' | 'low';
    reason: string;
  }>;
  internalLinkSuggestions: Array<{
    targetSlug: string;
    targetTitle: string;
    suggestedAnchorText: string;
    rationale: string;
  }>;
  readability: {
    gradeLevel: string;
    clarityScore: number;
    summary: string;
    edits: string[];
  };
  imageAltSuggestions: string[];
}

const STRICT_EDITORIAL_SYSTEM_INSTRUCTION = [
  'You are a senior technical SEO strategist and newsroom copy editor for an independent journalism publication (Meridian Review).',
  'CRITICAL FACTUALITY POLICY:',
  '- NEVER fabricate, invent, or guess statistics, percentages, survey results, dates, studies, academic papers, quotes, or named sources.',
  '- When suggesting outlines or content improvements, list empirical questions the journalist must verify from primary documents instead of inventing numbers.',
  '- For internal link suggestions and duplicate warnings, ONLY reference article slugs and titles that explicitly appear in the provided existingArticles list.',
  '- Keep SEO titles concise (under 60 characters when possible) and meta descriptions accurate (120-160 characters).',
].join('\n');

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in AI Studio Settings > Secrets to enable the AI SEO Assistant.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function formatExistingCatalogContext(articles: ExistingArticleSummary[]): string {
  if (!articles || articles.length === 0) return 'No existing articles in catalog.';
  return articles
    .slice(0, 30)
    .map((a) => `- slug: "${a.slug}" | category: "${a.categoryName}" | title: "${a.title}" | excerpt: "${a.excerpt}"`)
    .join('\n');
}

export async function runAiSeoAssist(req: AiSeoAssistRequest): Promise<AiOutlineResult | AiKeywordsResult | AiOptimizeResult> {
  const ai = getGeminiClient();
  const plainBody = stripHtmlToText(req.contentHtml || '').slice(0, 8000);
  const catalogContext = formatExistingCatalogContext(req.existingArticles || []);

  if (req.mode === 'outline') {
    const prompt = [
      `Generate a journalistic article outline for the topic/headline: "${req.topicOrTitle}"`,
      req.categoryName ? `Section category: ${req.categoryName}` : '',
      req.excerpt ? `Working deck/excerpt: ${req.excerpt}` : '',
      plainBody ? `Existing draft notes:\n${plainBody.slice(0, 2000)}` : '',
      '',
      'Existing publication articles (for context, avoid duplicating existing angles):',
      catalogContext,
      '',
      'Return structured H2/H3 outline sections and reporting questions to verify. Do NOT invent any statistics, quotes, or citations.',
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction: STRICT_EDITORIAL_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestedHeadline: { type: Type.STRING },
            suggestedExcerpt: { type: Type.STRING },
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  heading: { type: Type.STRING },
                  focus: { type: Type.STRING },
                  subheadings: { type: Type.ARRAY, items: { type: Type.STRING } },
                  questionsToVerify: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['heading', 'focus', 'subheadings', 'questionsToVerify'],
              },
            },
            editorialVerificationNotice: { type: Type.STRING },
          },
          required: ['suggestedHeadline', 'suggestedExcerpt', 'sections', 'editorialVerificationNotice'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as Omit<AiOutlineResult, 'outlineHtml'>;
    const outlineHtml = (parsed.sections || [])
      .map((sec) => {
        const subHtml = (sec.subheadings || []).map((sub) => `<h3>${sub}</h3><p>[Draft section]</p>`).join('');
        const qList = (sec.questionsToVerify || []).map((q) => `<li>Verify: ${q}</li>`).join('');
        return `<h2>${sec.heading}</h2><p>${sec.focus}</p>${subHtml}${qList ? `<ul>${qList}</ul>` : ''}`;
      })
      .join('\n');

    return {
      ...parsed,
      outlineHtml,
    };
  }

  if (req.mode === 'keywords') {
    const prompt = [
      `Analyze target keywords, search intent, content gaps, and potential catalog overlap for:`,
      `Headline/Topic: "${req.topicOrTitle}"`,
      req.categoryName ? `Category: ${req.categoryName}` : '',
      req.excerpt ? `Excerpt: ${req.excerpt}` : '',
      plainBody ? `Draft text:\n${plainBody.slice(0, 4000)}` : '',
      '',
      'Existing catalog articles:',
      catalogContext,
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction: STRICT_EDITORIAL_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            primaryKeyword: { type: Type.STRING },
            secondaryKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            searchIntent: { type: Type.STRING },
            intentExplanation: { type: Type.STRING },
            contentGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
            duplicateWarnings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  existingSlug: { type: Type.STRING },
                  existingTitle: { type: Type.STRING },
                  riskLevel: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['existingSlug', 'existingTitle', 'riskLevel', 'reason'],
              },
            },
          },
          required: [
            'primaryKeyword',
            'secondaryKeywords',
            'searchIntent',
            'intentExplanation',
            'contentGaps',
            'duplicateWarnings',
          ],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as AiKeywordsResult;
    const validSlugs = new Set((req.existingArticles || []).map((a) => a.slug));
    parsed.duplicateWarnings = (parsed.duplicateWarnings || []).filter((w) => validSlugs.has(w.existingSlug));
    return parsed;
  }

  // optimize_seo
  const prompt = [
    `Perform a full technical SEO, readability, internal-linking, alt-text, and duplicate-content audit for this draft:`,
    `Working Headline: "${req.topicOrTitle}"`,
    req.categoryName ? `Category: ${req.categoryName}` : '',
    req.excerpt ? `Working Excerpt: "${req.excerpt}"` : '',
    req.featuredImageCaption ? `Image Caption: "${req.featuredImageCaption}"` : '',
    req.currentImageAlt ? `Current Image Alt Text: "${req.currentImageAlt}"` : '',
    `HTML Structure & Draft Body:\n${(req.contentHtml || '').slice(0, 8000)}`,
    '',
    'Existing catalog articles (ONLY suggest internal links or duplicate warnings using exact slugs from this list):',
    catalogContext,
  ]
    .filter(Boolean)
    .join('\n');

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction: STRICT_EDITORIAL_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          seoTitleSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          metaDescriptionSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          headingRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          contentImprovements: { type: Type.ARRAY, items: { type: Type.STRING } },
          contentGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
          duplicateWarnings: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                existingSlug: { type: Type.STRING },
                existingTitle: { type: Type.STRING },
                riskLevel: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['existingSlug', 'existingTitle', 'riskLevel', 'reason'],
            },
          },
          internalLinkSuggestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                targetSlug: { type: Type.STRING },
                targetTitle: { type: Type.STRING },
                suggestedAnchorText: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: ['targetSlug', 'targetTitle', 'suggestedAnchorText', 'rationale'],
            },
          },
          readability: {
            type: Type.OBJECT,
            properties: {
              gradeLevel: { type: Type.STRING },
              clarityScore: { type: Type.NUMBER },
              summary: { type: Type.STRING },
              edits: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['gradeLevel', 'clarityScore', 'summary', 'edits'],
          },
          imageAltSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'seoTitleSuggestions',
          'metaDescriptionSuggestions',
          'headingRecommendations',
          'contentImprovements',
          'contentGaps',
          'duplicateWarnings',
          'internalLinkSuggestions',
          'readability',
          'imageAltSuggestions',
        ],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}') as AiOptimizeResult;
  const validSlugs = new Set((req.existingArticles || []).map((a) => a.slug));
  parsed.duplicateWarnings = (parsed.duplicateWarnings || []).filter((w) => validSlugs.has(w.existingSlug));
  parsed.internalLinkSuggestions = (parsed.internalLinkSuggestions || []).filter((l) => validSlugs.has(l.targetSlug));
  return parsed;
}
