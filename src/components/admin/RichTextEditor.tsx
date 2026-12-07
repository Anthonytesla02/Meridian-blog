import React, { useEffect, useRef, useState } from 'react';
import { Bold, Code, Heading2, Heading3, Italic, Link as LinkIcon, List, ListOrdered, Quote } from 'lucide-react';
import { sanitizeEditorialHtml } from '../../lib/sanitize';
import type { Article } from '../../types/publishing';

interface RichTextEditorProps {
  value: string;
  onChange: (nextHtml: string) => void;
  availableArticles: Article[];
}

export function RichTextEditor({ value, onChange, availableArticles }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [sourceMode, setSourceMode] = useState(false);
  const [linkPickerOpen, setLinkPickerOpen] = useState(false);
  const [customHref, setCustomHref] = useState('');
  const [customAnchor, setCustomAnchor] = useState('');

  useEffect(() => {
    if (!sourceMode && editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || '<p></p>';
    }
  }, [value, sourceMode]);

  const exec = (command: string, arg?: string) => {
    if (sourceMode) return;
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    if (editorRef.current) {
      onChange(sanitizeEditorialHtml(editorRef.current.innerHTML));
    }
  };

  const insertInternalLink = (slug: string, title: string) => {
    const label = customAnchor.trim() || title;
    const html = `<a href="/articles/${slug}">${label}</a>`;
    if (sourceMode) {
      onChange(`${value}\n<p>${html}</p>`);
    } else {
      editorRef.current?.focus();
      document.execCommand('insertHTML', false, html);
      if (editorRef.current) {
        onChange(sanitizeEditorialHtml(editorRef.current.innerHTML));
      }
    }
    setLinkPickerOpen(false);
    setCustomAnchor('');
  };

  const insertCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customHref.trim()) return;
    const label = customAnchor.trim() || customHref.trim();
    const html = `<a href="${customHref.trim()}">${label}</a>`;
    if (sourceMode) {
      onChange(`${value}\n<p>${html}</p>`);
    } else {
      editorRef.current?.focus();
      document.execCommand('insertHTML', false, html);
      if (editorRef.current) {
        onChange(sanitizeEditorialHtml(editorRef.current.innerHTML));
      }
    }
    setLinkPickerOpen(false);
    setCustomHref('');
    setCustomAnchor('');
  };

  return (
    <div className="border border-[#D6CEBE] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F5F1E9] border-b border-[#D6CEBE]">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => exec('formatBlock', '<h2>')}
            disabled={sourceMode}
            title="Heading 2"
            aria-label="Heading 2"
            className="p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer"
          >
            <Heading2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => exec('formatBlock', '<h3>')}
            disabled={sourceMode}
            title="Heading 3"
            aria-label="Heading 3"
            className="p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer"
          >
            <Heading3 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => exec('bold')}
            disabled={sourceMode}
            title="Bold"
            aria-label="Bold"
            className="p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer"
          >
            <Bold className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => exec('italic')}
            disabled={sourceMode}
            title="Italic"
            aria-label="Italic"
            className="p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer"
          >
            <Italic className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => exec('formatBlock', '<blockquote>')}
            disabled={sourceMode}
            title="Blockquote"
            aria-label="Blockquote"
            className="p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer"
          >
            <Quote className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => exec('insertUnorderedList')}
            disabled={sourceMode}
            title="Bullet List"
            aria-label="Bullet List"
            className="p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer"
          >
            <List className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => exec('insertOrderedList')}
            disabled={sourceMode}
            title="Ordered List"
            aria-label="Ordered List"
            className="p-1.5 text-xs border border-transparent hover:border-[#D6CEBE] hover:bg-white disabled:opacity-40 cursor-pointer"
          >
            <ListOrdered className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setLinkPickerOpen((prev) => !prev)}
            title="Insert Internal or External Link"
            aria-label="Insert Link"
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium border border-[#D6CEBE] bg-white hover:border-[#141413] cursor-pointer"
          >
            <LinkIcon className="w-3.5 h-3.5" aria-hidden="true" />
            Insert Link
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSourceMode((prev) => !prev)}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono border border-[#D6CEBE] bg-white hover:border-[#141413] cursor-pointer"
        >
          <Code className="w-3.5 h-3.5" aria-hidden="true" />
          {sourceMode ? 'Visual Editor' : 'HTML Source'}
        </button>
      </div>

      {linkPickerOpen ? (
        <div className="p-3 bg-[#FBF9F5] border-b border-[#D6CEBE] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={customAnchor}
              onChange={(e) => setCustomAnchor(e.target.value)}
              placeholder="Anchor text (optional)"
              className="px-2.5 py-1.5 text-xs border border-[#D6CEBE] bg-white"
            />
            <form onSubmit={insertCustomUrl} className="flex gap-2">
              <input
                type="url"
                value={customHref}
                onChange={(e) => setCustomHref(e.target.value)}
                placeholder="https://... or /category/..."
                className="flex-1 px-2.5 py-1.5 text-xs border border-[#D6CEBE] bg-white"
              />
              <button type="submit" className="px-3 py-1.5 text-xs font-medium bg-[#141413] text-white cursor-pointer">
                Add
              </button>
            </form>
          </div>
          {availableArticles.length > 0 ? (
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#57534E] mb-1.5">Quick Internal Article Links</p>
              <div className="flex flex-wrap gap-1.5">
                {availableArticles.slice(0, 6).map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => insertInternalLink(art.slug, art.title)}
                    className="px-2.5 py-1 text-xs border border-[#D6CEBE] bg-white hover:border-[#9A3412] text-left truncate max-w-[260px] cursor-pointer"
                  >
                    {art.title}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {sourceMode ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={16}
          aria-label="Article HTML source"
          className="w-full p-4 font-mono text-xs leading-relaxed text-[#141413] bg-white focus:outline-none"
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          aria-label="Rich text article editor"
          onInput={(e) => onChange(e.currentTarget.innerHTML)}
          onBlur={(e) => onChange(sanitizeEditorialHtml(e.currentTarget.innerHTML))}
          className="editorial-prose min-h-[340px] max-h-[560px] overflow-y-auto p-5 focus:outline-none"
        />
      )}
    </div>
  );
}
