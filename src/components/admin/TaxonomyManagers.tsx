import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  deleteAuthor,
  deleteCategory,
  deleteRedirect,
  deleteTag,
  saveAuthor,
  saveCategory,
  saveRedirect,
  saveTag,
} from '../../lib/firestoreAdmin';
import { buildSlug } from '../../lib/seo';
import type { Author, Category, RedirectRule, Tag } from '../../types/publishing';

export function CategoriesManager({
  categories,
  onReload,
}: {
  categories: Category[];
  onReload: () => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [sortOrder, setSortOrder] = useState(10);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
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
        sortOrder,
      });
      setName('');
      setSlug('');
      setDescription('');
      setSeoTitle('');
      setSeoDescription('');
      await onReload();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-[#E5E0D8] p-6 space-y-4 h-fit">
        <h2 className="font-serif text-xl font-semibold">Add Category</h2>
        <div>
          <label className="block text-xs font-medium mb-1">Name</label>
          <input
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slug) setSlug(buildSlug(e.target.value));
            }}
            className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">URL Slug</label>
          <input
            required
            value={slug}
            onChange={(e) => setSlug(buildSlug(e.target.value))}
            className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Description</label>
          <textarea
            required
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">SEO Title</label>
            <input
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Sort Order</label>
            <input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono border border-[#D6CEBE]"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">SEO Meta Description</label>
          <textarea
            rows={2}
            value={seoDescription}
            onChange={(e) => setSeoDescription(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#D6CEBE]"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Category'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-white border border-[#E5E0D8] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F5F1E9] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#57534E]">
            <tr>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Slug</th>
              <th className="py-3 px-4 text-right">Order</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8]">
            {categories.map((cat) => (
              <tr key={cat.id} className="hover:bg-[#FBF9F5]">
                <td className="py-3 px-4 font-medium">{cat.name}</td>
                <td className="py-3 px-4 font-mono text-xs text-[#57534E]">/category/{cat.slug}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">{cat.sortOrder}</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCategory(cat.id);
                      await onReload();
                    }}
                    aria-label={`Delete category ${cat.name}`}
                    className="p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TagsManager({ tags, onReload }: { tags: Tag[]; onReload: () => Promise<void> }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await saveTag({ name, slug: buildSlug(name), description });
      setName('');
      setDescription('');
      await onReload();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-[#E5E0D8] p-6 space-y-4 h-fit">
        <h2 className="font-serif text-xl font-semibold">Add Tag</h2>
        <div>
          <label className="block text-xs font-medium mb-1">Tag Name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D6CEBE]" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Description</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D6CEBE]" />
        </div>
        <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer">
          {saving ? 'Saving...' : 'Save Tag'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-white border border-[#E5E0D8] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F5F1E9] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#57534E]">
            <tr>
              <th className="py-3 px-4">Tag</th>
              <th className="py-3 px-4">Slug</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8]">
            {tags.map((tag) => (
              <tr key={tag.id} className="hover:bg-[#FBF9F5]">
                <td className="py-3 px-4 font-medium">{tag.name}</td>
                <td className="py-3 px-4 font-mono text-xs text-[#57534E]">#{tag.slug}</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteTag(tag.id);
                      await onReload();
                    }}
                    aria-label={`Delete tag ${tag.name}`}
                    className="p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AuthorsManager({ authors, onReload }: { authors: Author[]; onReload: () => Promise<void> }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('/src/assets/images/author_elena_rostova_1796664437195.jpg');
  const [expertise, setExpertise] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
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
        expertise,
      });
      setName('');
      setRole('');
      setBio('');
      setExpertise('');
      await onReload();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-[#E5E0D8] p-6 space-y-4 h-fit">
        <h2 className="font-serif text-xl font-semibold">Add Author</h2>
        <div>
          <label className="block text-xs font-medium mb-1">Full Name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D6CEBE]" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Newsroom Role</label>
          <input required value={role} onChange={(e) => setRole(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D6CEBE]" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Biography (min 10 chars)</label>
          <textarea required rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D6CEBE]" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Portrait URL</label>
          <input required value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Coverage Beats</label>
          <input value={expertise} onChange={(e) => setExpertise(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D6CEBE]" />
        </div>
        <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer">
          {saving ? 'Saving...' : 'Save Author'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-white border border-[#E5E0D8] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F5F1E9] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#57534E]">
            <tr>
              <th className="py-3 px-4">Author</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Profile URL</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8]">
            {authors.map((au) => (
              <tr key={au.id} className="hover:bg-[#FBF9F5]">
                <td className="py-3 px-4 font-medium">{au.name}</td>
                <td className="py-3 px-4 text-xs text-[#57534E]">{au.role}</td>
                <td className="py-3 px-4 font-mono text-xs text-[#57534E]">/author/{au.slug}</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteAuthor(au.id);
                      await onReload();
                    }}
                    aria-label={`Delete author ${au.name}`}
                    className="p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function RedirectsManager({ redirects, onReload }: { redirects: RedirectRule[]; onReload: () => Promise<void> }) {
  const [sourcePath, setSourcePath] = useState('');
  const [targetPath, setTargetPath] = useState('');
  const [statusCode, setStatusCode] = useState<301 | 302>(301);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourcePath.trim() || !targetPath.trim()) return;
    setSaving(true);
    try {
      await saveRedirect({ sourcePath, targetPath, statusCode, active: true, notes });
      setSourcePath('');
      setTargetPath('');
      setNotes('');
      await onReload();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white border border-[#E5E0D8] p-6 space-y-4 h-fit">
        <h2 className="font-serif text-xl font-semibold">Add Redirect Rule</h2>
        <div>
          <label className="block text-xs font-medium mb-1">Source Path</label>
          <input required placeholder="/old-slug" value={sourcePath} onChange={(e) => setSourcePath(e.target.value)} className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Target Path</label>
          <input required placeholder="/articles/new-slug" value={targetPath} onChange={(e) => setTargetPath(e.target.value)} className="w-full px-3 py-2 text-xs font-mono border border-[#D6CEBE]" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">HTTP Status Code</label>
          <select value={statusCode} onChange={(e) => setStatusCode(Number(e.target.value) === 302 ? 302 : 301)} className="w-full px-3 py-2 text-sm border border-[#D6CEBE]">
            <option value={301}>301 Permanent Redirect</option>
            <option value={302}>302 Temporary Redirect</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Notes</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D6CEBE]" />
        </div>
        <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold bg-[#141413] text-white hover:bg-[#9A3412] cursor-pointer">
          {saving ? 'Saving...' : 'Create Redirect'}
        </button>
      </form>

      <div className="lg:col-span-7 bg-white border border-[#E5E0D8] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F5F1E9] border-b border-[#E5E0D8] text-xs uppercase tracking-wider text-[#57534E]">
            <tr>
              <th className="py-3 px-4">Source</th>
              <th className="py-3 px-4">Target</th>
              <th className="py-3 px-4 text-right">Code</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E0D8]">
            {redirects.map((r) => (
              <tr key={r.id} className="hover:bg-[#FBF9F5]">
                <td className="py-3 px-4 font-mono text-xs">{r.sourcePath}</td>
                <td className="py-3 px-4 font-mono text-xs text-[#9A3412]">{r.targetPath}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">{r.statusCode}</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteRedirect(r.id);
                      await onReload();
                    }}
                    aria-label={`Delete redirect ${r.sourcePath}`}
                    className="p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
