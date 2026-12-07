import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { getClientAuth } from '../../lib/firebase';
import type { Article } from '../../types/publishing';

interface OutlineResult {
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

interface KeywordsResult {
  primaryKeyword: string;
  secondaryKeywords: string[];
  searchIntent: string;
  intentExplanation: string;
  contentGaps: string[];
  duplicateWarnings: Array<{
    existingSlug: string;
    existingTitle: string;
    riskLevel: string;
    reason: string;
  }>;
}

interface OptimizeResult {
  seoTitleSuggestions: string[];
  metaDescriptionSuggestions: string[];
  headingRecommendations: string[];
  contentImprovements: string[];
  contentGaps: string[];
  duplicateWarnings: Array<{
    existingSlug: string;
    existingTitle: string;
    riskLevel: string;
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

interface AiSeoAssistantPanelProps {
  title: string;
  excerpt: string;
  contentHtml: string;
  categoryName: string;
  featuredImageCaption: string;
  featuredImageAlt: string;
  otherArticles: Article[];
  onApplyHeadline: (val: string) => void;
  onApplyExcerpt: (val: string) => void;
  onInsertOutlineHtml: (html: string) => void;
  onApplySeoTitle: (val: string) => void;
  onApplyMetaDescription: (val: string) => void;
  onApplyImageAlt: (val: string) => void;
  onAddInternalLink: (slug: string, anchorText: string) => void;
}

export function AiSeoAssistantPanel({
  title,
  excerpt,
  contentHtml,
  categoryName,
  featuredImageCaption,
  featuredImageAlt,
  otherArticles,
  onApplyHeadline,
  onApplyExcerpt,
  onInsertOutlineHtml,
  onApplySeoTitle,
  onApplyMetaDescription,
  onApplyImageAlt,
  onAddInternalLink,
}: AiSeoAssistantPanelProps) {
  const [topicInput, setTopicInput] = useState('');
  const [activeMode, setActiveMode] = useState<'outline' | 'keywords' | 'optimize_seo' | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [outlineData, setOutlineData] = useState<OutlineResult | null>(null);
  const [keywordsData, setKeywordsData] = useState<KeywordsResult | null>(null);
  const [optimizeData, setOptimizeData] = useState<OptimizeResult | null>(null);

  const runAssist = async (mode: 'outline' | 'keywords' | 'optimize_seo') => {
    const queryTopic = topicInput.trim() || title.trim();
    if (queryTopic.length < 3) {
      setErrorMsg('Enter a working headline or topic (at least 3 characters) first.');
      return;
    }

    setLoading(true);
    setActiveMode(mode);
    setErrorMsg('');

    try {
      const token = await getClientAuth().currentUser?.getIdToken();
      if (!token) throw new Error('Editorial session token unavailable. Please re-authenticate.');

      const resp = await fetch('/api/ai/seo-assist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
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
            excerpt: a.excerpt,
          })),
        }),
      });

      const json = await resp.json();
      if (!resp.ok) {
        throw new Error(json.error || 'AI SEO Assistant request failed.');
      }

      if (mode === 'outline') setOutlineData(json.result as OutlineResult);
      if (mode === 'keywords') setKeywordsData(json.result as KeywordsResult);
      if (mode === 'optimize_seo') setOptimizeData(json.result as OptimizeResult);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI SEO Assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="AI Writing and SEO Assistant"
      className="bg-white border border-[#E5E0D8] p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5E0D8]">
        <div>
          <h3 className="font-serif text-lg font-semibold text-[#141413] inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#9A3412]" aria-hidden="true" />
            AI Writing &amp; SEO Assistant
          </h3>
          <p className="text-xs text-[#57534E] mt-0.5">
            Suggestions are generated for human editorial review and never auto-published. Verify all facts from primary records.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <label htmlFor="ai-topic-input" className="block text-xs font-semibold uppercase tracking-wider text-[#57534E] mb-1">
            Topic or Working Angle (defaults to Headline)
          </label>
          <input
            id="ai-topic-input"
            type="text"
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder={title || 'e.g., Municipal heat-pump district grids in Northern Europe'}
            className="w-full px-3 py-2 text-xs border border-[#D6CEBE] bg-[#FBF9F5]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => runAssist('outline')}
            className="px-3.5 py-2 text-xs font-semibold border border-[#141413] bg-white text-[#141413] hover:bg-[#F5F1E9] disabled:opacity-60 cursor-pointer"
          >
            {loading && activeMode === 'outline' ? 'Generating Outline...' : 'Generate Outline'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => runAssist('keywords')}
            className="px-3.5 py-2 text-xs font-semibold border border-[#141413] bg-white text-[#141413] hover:bg-[#F5F1E9] disabled:opacity-60 cursor-pointer"
          >
            {loading && activeMode === 'keywords' ? 'Analyzing Intent...' : 'Keyword & Intent Analysis'}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => runAssist('optimize_seo')}
            className="px-3.5 py-2 text-xs font-semibold bg-[#9A3412] text-white hover:bg-[#7C2D12] disabled:opacity-60 cursor-pointer"
          >
            {loading && activeMode === 'optimize_seo'
              ? 'Running Full SEO Review...'
              : 'Full SEO, Readability & Link Audit'}
          </button>
        </div>
      </div>

      {errorMsg ? (
        <div role="alert" className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
          {errorMsg}
        </div>
      ) : null}

      {/* Outline Results */}
      {outlineData ? (
        <div className="p-4 bg-[#FBF9F5] border border-[#E5E0D8] space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-serif text-base font-semibold text-[#141413]">Proposed Article Outline</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onApplyHeadline(outlineData.suggestedHeadline)}
                className="px-2.5 py-1 border border-[#D6CEBE] bg-white hover:border-[#141413] cursor-pointer"
              >
                Use Headline
              </button>
              <button
                type="button"
                onClick={() => onApplyExcerpt(outlineData.suggestedExcerpt)}
                className="px-2.5 py-1 border border-[#D6CEBE] bg-white hover:border-[#141413] cursor-pointer"
              >
                Use Excerpt
              </button>
              <button
                type="button"
                onClick={() => onInsertOutlineHtml(outlineData.outlineHtml)}
                className="px-2.5 py-1 bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer"
              >
                Insert Outline into Draft
              </button>
            </div>
          </div>
          <p className="text-[#44403C]">
            <span className="font-semibold">Suggested Headline:</span> {outlineData.suggestedHeadline}
          </p>
          <p className="text-[#44403C]">
            <span className="font-semibold">Suggested Deck:</span> {outlineData.suggestedExcerpt}
          </p>
          <div className="space-y-2 pt-2 border-t border-[#E5E0D8]">
            {outlineData.sections.map((sec, idx) => (
              <div key={idx} className="bg-white border border-[#E5E0D8] p-3 space-y-1">
                <p className="font-semibold text-[#141413]">H2: {sec.heading}</p>
                <p className="text-[#57534E]">{sec.focus}</p>
                {sec.subheadings.length > 0 ? (
                  <p className="text-[#57534E]">H3s: {sec.subheadings.join(' · ')}</p>
                ) : null}
                {sec.questionsToVerify.length > 0 ? (
                  <ul className="list-disc pl-4 text-[#9A3412]">
                    {sec.questionsToVerify.map((q, qIdx) => (
                      <li key={qIdx}>Verify: {q}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#78716C]">{outlineData.editorialVerificationNotice}</p>
        </div>
      ) : null}

      {/* Keywords & Intent Results */}
      {keywordsData ? (
        <div className="p-4 bg-[#FBF9F5] border border-[#E5E0D8] space-y-3 text-xs">
          <p className="font-serif text-base font-semibold text-[#141413]">Keyword &amp; Search Intent Analysis</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white border border-[#E5E0D8] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#78716C]">Primary Keyword</p>
              <p className="font-semibold text-sm text-[#141413] mt-0.5">{keywordsData.primaryKeyword}</p>
              <p className="text-[11px] text-[#57534E] mt-2">
                Secondary: {keywordsData.secondaryKeywords.join(', ')}
              </p>
            </div>
            <div className="bg-white border border-[#E5E0D8] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#78716C]">Search Intent</p>
              <p className="font-semibold text-sm text-[#141413] capitalize mt-0.5">{keywordsData.searchIntent}</p>
              <p className="text-[11px] text-[#57534E] mt-1">{keywordsData.intentExplanation}</p>
            </div>
          </div>
          {keywordsData.contentGaps.length > 0 ? (
            <div>
              <p className="font-semibold text-[#141413] mb-1">Content Gaps to Address</p>
              <ul className="list-disc pl-4 space-y-1 text-[#44403C]">
                {keywordsData.contentGaps.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {keywordsData.duplicateWarnings.length > 0 ? (
            <div className="p-3 bg-[#FFFBEB] border border-[#FDE68A]">
              <p className="font-semibold text-[#92400E] mb-1">Duplicate / Cannibalization Warnings</p>
              <ul className="space-y-1 text-[#78350F]">
                {keywordsData.duplicateWarnings.map((w, i) => (
                  <li key={i}>
                    <span className="font-mono uppercase">[{w.riskLevel}]</span> {w.existingTitle} (/{w.existingSlug}): {w.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Full SEO & Readability Review */}
      {optimizeData ? (
        <div className="p-4 bg-[#FBF9F5] border border-[#E5E0D8] space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-serif text-base font-semibold text-[#141413]">SEO, Readability &amp; Internal Link Audit</p>
            <span className="font-mono text-[#14532D] font-semibold">
              Clarity {optimizeData.readability.clarityScore}/100 · {optimizeData.readability.gradeLevel}
            </span>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-[#141413]">SEO Title Suggestions (click to apply)</p>
            <div className="space-y-1.5">
              {optimizeData.seoTitleSuggestions.map((t, i) => (
                <div key={i} className="flex items-center justify-between gap-2 bg-white border border-[#E5E0D8] p-2.5">
                  <span className="text-[#292524]">{t} ({t.length} chars)</span>
                  <button
                    type="button"
                    onClick={() => onApplySeoTitle(t)}
                    className="px-2.5 py-1 border border-[#141413] text-[#141413] hover:bg-[#141413] hover:text-white shrink-0 cursor-pointer"
                  >
                    Apply SEO Title
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-[#141413]">Meta Description Suggestions</p>
            <div className="space-y-1.5">
              {optimizeData.metaDescriptionSuggestions.map((d, i) => (
                <div key={i} className="flex items-start justify-between gap-2 bg-white border border-[#E5E0D8] p-2.5">
                  <span className="text-[#292524]">{d} ({d.length} chars)</span>
                  <button
                    type="button"
                    onClick={() => onApplyMetaDescription(d)}
                    className="px-2.5 py-1 border border-[#141413] text-[#141413] hover:bg-[#141413] hover:text-white shrink-0 cursor-pointer"
                  >
                    Apply Meta
                  </button>
                </div>
              ))}
            </div>
          </div>

          {optimizeData.imageAltSuggestions.length > 0 ? (
            <div className="space-y-2">
              <p className="font-semibold text-[#141413]">Image Alt Text Suggestions</p>
              <div className="space-y-1.5">
                {optimizeData.imageAltSuggestions.map((alt, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 bg-white border border-[#E5E0D8] p-2.5">
                    <span className="text-[#292524]">{alt}</span>
                    <button
                      type="button"
                      onClick={() => onApplyImageAlt(alt)}
                      className="px-2.5 py-1 border border-[#D6CEBE] hover:border-[#141413] shrink-0 cursor-pointer"
                    >
                      Use Alt Text
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {optimizeData.internalLinkSuggestions.length > 0 ? (
            <div className="space-y-2">
              <p className="font-semibold text-[#141413]">Recommended Internal Links</p>
              <div className="space-y-1.5">
                {optimizeData.internalLinkSuggestions.map((link, i) => (
                  <div key={i} className="flex items-start justify-between gap-2 bg-white border border-[#E5E0D8] p-2.5">
                    <div>
                      <p className="font-medium text-[#141413]">
                        {link.targetTitle} <span className="font-mono text-[#78716C]">(/articles/{link.targetSlug})</span>
                      </p>
                      <p className="text-[#57534E]">
                        Anchor: &ldquo;{link.suggestedAnchorText}&rdquo; — {link.rationale}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddInternalLink(link.targetSlug, link.suggestedAnchorText)}
                      className="px-2.5 py-1 bg-[#141413] text-white hover:bg-[#9A3412] shrink-0 cursor-pointer"
                    >
                      Add Link
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E5E0D8] p-3 space-y-1">
              <p className="font-semibold text-[#141413]">Heading &amp; Content Improvements</p>
              <ul className="list-disc pl-4 space-y-1 text-[#44403C]">
                {optimizeData.headingRecommendations.map((h, i) => (
                  <li key={`h-${i}`}>{h}</li>
                ))}
                {optimizeData.contentImprovements.map((c, i) => (
                  <li key={`c-${i}`}>{c}</li>
                ))}
              </ul>
            </div>
            <div className="bg-white border border-[#E5E0D8] p-3 space-y-1">
              <p className="font-semibold text-[#141413]">Readability &amp; Content Gaps</p>
              <p className="text-[#57534E]">{optimizeData.readability.summary}</p>
              <ul className="list-disc pl-4 space-y-1 text-[#44403C]">
                {optimizeData.readability.edits.map((e, i) => (
                  <li key={`r-${i}`}>{e}</li>
                ))}
                {optimizeData.contentGaps.map((g, i) => (
                  <li key={`g-${i}`}>Gap: {g}</li>
                ))}
              </ul>
            </div>
          </div>

          {optimizeData.duplicateWarnings.length > 0 ? (
            <div className="p-3 bg-[#FFFBEB] border border-[#FDE68A]">
              <p className="font-semibold text-[#92400E] mb-1">Duplicate Content Check</p>
              <ul className="space-y-1 text-[#78350F]">
                {optimizeData.duplicateWarnings.map((w, i) => (
                  <li key={i}>
                    <span className="font-mono uppercase">[{w.riskLevel}]</span> {w.existingTitle}: {w.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
