import { X } from 'lucide-react';
import { useEffect } from 'react';
import type { PublicProfile } from '../types';
import { Avatar } from './Avatar';

interface ConnectionsModalProps {
  title: 'Followers' | 'Following';
  profiles: PublicProfile[];
  currentUid: string | null;
  followingIds: Set<string>;
  onToggleFollow: (profile: PublicProfile) => void;
  onOpenProfile: (uid: string) => void;
  onClose: () => void;
  emptyMessage?: string;
}

export function ConnectionsModal({
  title,
  profiles,
  currentUid,
  followingIds,
  onToggleFollow,
  onOpenProfile,
  onClose,
  emptyMessage,
}: ConnectionsModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden animate-modal-in"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            {title}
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

        <div className="max-h-96 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {profiles.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center py-12 px-6">
              {emptyMessage ||
                (title === 'Followers' ? 'No followers to display yet.' : 'Not following anyone yet.')}
            </p>
          ) : (
            profiles.map((person) => {
              const isMe = person.uid === currentUid;
              const isFollowing = followingIds.has(person.uid);
              return (
                <div
                  key={person.uid}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProfile(person.uid);
                    }}
                    className="flex items-center gap-3 text-left min-w-0 cursor-pointer group"
                  >
                    <Avatar
                      src={person.avatarUrl}
                      name={person.displayName}
                      color={person.avatarColor}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 group-hover:underline truncate">
                        {person.username}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {person.displayName}
                      </p>
                    </div>
                  </button>

                  {!isMe && (
                    <button
                      type="button"
                      onClick={() => onToggleFollow(person)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0 ${
                        isFollowing
                          ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                          : 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
