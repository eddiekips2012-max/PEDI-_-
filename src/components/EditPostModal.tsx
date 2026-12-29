import { X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import {
  LIMITS,
  PHOTO_FILTERS,
  POST_CATEGORIES,
  type PhotoFilter,
  type PostCategory,
  type PostItem,
} from '../types';
import { getFilterClass } from '../utils/media';
import { SmartImage } from './SmartImage';

interface EditPostModalProps {
  post: PostItem;
  onClose: () => void;
  onSave: (
    post: PostItem,
    updates: {
      caption: string;
      location: string;
      category: PostCategory;
      filter: PhotoFilter;
    },
  ) => Promise<void>;
}

export function EditPostModal({ post, onClose, onSave }: EditPostModalProps) {
  const [caption, setCaption] = useState(post.caption);
  const [location, setLocation] = useState(post.location);
  const [category, setCategory] = useState<PostCategory>(post.category);
  const [filter, setFilter] = useState<PhotoFilter>(post.filter);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(post, { caption, location, category, filter });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update post.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Edit post"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden animate-modal-in"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Edit post
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-[1fr_1.1fr] divide-y md:divide-y-0 md:divide-x divide-zinc-200/80 dark:divide-zinc-800/80"
        >
          <div className="p-5 space-y-3">
            <div className="aspect-square rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900">
              <SmartImage
                src={post.imageUrl}
                alt={caption || 'Post preview'}
                filter={filter}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {PHOTO_FILTERS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setFilter(preset.id)}
                  className={`py-1.5 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                    filter === preset.id
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-zinc-400'
                  } ${getFilterClass('normal')}`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 flex flex-col gap-4">
            <div>
              <label
                htmlFor="edit-post-caption"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Caption
              </label>
              <textarea
                id="edit-post-caption"
                rows={4}
                value={caption}
                onChange={(e) => setCaption(e.target.value.slice(0, LIMITS.CAPTION_MAX))}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400 resize-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-post-location"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Location
              </label>
              <input
                id="edit-post-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value.slice(0, LIMITS.LOCATION_MAX))}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
              />
            </div>

            <div>
              <label
                htmlFor="edit-post-category"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Category
              </label>
              <select
                id="edit-post-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as PostCategory)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
              >
                {POST_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {error && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
            )}

            <div className="mt-auto flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-xl hover:opacity-90 disabled:opacity-40 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
