import { Camera, X } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { uploadMediaDataUrl } from '../services/firestoreService';
import { LIMITS, type PublicProfile } from '../types';
import { compressImageFile } from '../utils/media';
import { Avatar } from './Avatar';

interface EditProfileModalProps {
  profile: PublicProfile;
  onClose: () => void;
  onSave: (updates: {
    username: string;
    displayName: string;
    bio: string;
    website: string;
    avatarUrl: string;
  }) => Promise<void>;
}

export function EditProfileModal({ profile, onClose, onSave }: EditProfileModalProps) {
  const [username, setUsername] = useState(profile.username);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [website, setWebsite] = useState(profile.website);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingAvatar(true);
    try {
      const compressed = await compressImageFile(file, 420);
      const refUrl = await uploadMediaDataUrl(profile.uid, compressed);
      setAvatarUrl(refUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload avatar.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (username.trim().length < LIMITS.USERNAME_MIN) {
      setError('Username must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await onSave({ username, displayName, bio, website, avatarUrl });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Edit profile"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden animate-modal-in"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Edit profile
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="flex items-center gap-4 pb-2">
            <div className="relative shrink-0">
              <Avatar
                src={avatarUrl}
                name={displayName || profile.displayName}
                color={profile.avatarColor}
                size="lg"
              />
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileRef.current?.click()}
                aria-label="Upload profile photo"
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center ring-2 ring-white dark:ring-[#111113] cursor-pointer hover:opacity-90"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
                {uploadingAvatar ? 'Uploading photo...' : 'Profile photo'}
              </p>
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileRef.current?.click()}
                className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer mb-1.5 block"
              >
                Upload from device
              </button>
              <input
                id="edit-avatar"
                type="text"
                value={avatarUrl.startsWith('postmedia://') ? '' : avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value.slice(0, LIMITS.IMAGE_URL_MAX))}
                placeholder="Or paste an image URL"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-username"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
            >
              Username
            </label>
            <input
              id="edit-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value.slice(0, LIMITS.USERNAME_MAX))}
              className="w-full px-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
            />
          </div>

          <div>
            <label
              htmlFor="edit-display-name"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
            >
              Display name
            </label>
            <input
              id="edit-display-name"
              type="text"
              value={displayName}
              onChange={(e) =>
                setDisplayName(e.target.value.slice(0, LIMITS.DISPLAY_NAME_MAX))
              }
              className="w-full px-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
            />
          </div>

          <div>
            <label
              htmlFor="edit-bio"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
            >
              Bio
            </label>
            <textarea
              id="edit-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value.slice(0, LIMITS.BIO_MAX))}
              placeholder="Tell people a little about your photography..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400 resize-none"
            />
          </div>

          <div>
            <label
              htmlFor="edit-website"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
            >
              Website
            </label>
            <input
              id="edit-website"
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value.slice(0, LIMITS.WEBSITE_MAX))}
              placeholder="yourportfolio.com"
              className="w-full px-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
            />
          </div>

          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingAvatar}
              className="px-5 py-2 text-sm font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-xl hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
