import type { PublicProfile } from '../types';
import { Avatar } from './Avatar';

interface SuggestionsSidebarProps {
  currentProfile: PublicProfile | null;
  suggestedProfiles: PublicProfile[];
  followingIds: Set<string>;
  onToggleFollow: (profile: PublicProfile) => void;
  onOpenProfile: (uid: string) => void;
  onSignIn: () => void;
  onOpenCreate: () => void;
  onSeeAllPeople: () => void;
}

export function SuggestionsSidebar({
  currentProfile,
  suggestedProfiles,
  followingIds,
  onToggleFollow,
  onOpenProfile,
  onSignIn,
  onOpenCreate,
  onSeeAllPeople,
}: SuggestionsSidebarProps) {
  return (
    <aside className="hidden xl:block w-[300px] shrink-0">
      <div className="sticky top-8 space-y-6">
        {/* Current User Card */}
        {currentProfile ? (
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onOpenProfile(currentProfile.uid)}
              className="flex items-center gap-3 text-left min-w-0 cursor-pointer group"
            >
              <Avatar
                src={currentProfile.avatarUrl}
                name={currentProfile.displayName}
                color={currentProfile.avatarColor}
                size="md"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 group-hover:underline truncate">
                  {currentProfile.username}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {currentProfile.displayName}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={onOpenCreate}
              className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              New post
            </button>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-5">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
              Join PEDI(^_^)
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed mb-4">
              Sign in with Google to share photos, post stories, comment, follow creators, and message friends.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full py-2.5 text-sm font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-xl hover:opacity-90 transition-opacity cursor-pointer"
            >
              Continue with Google
            </button>
          </div>
        )}

        {/* Suggested Photographers */}
        {suggestedProfiles.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                Suggested for you
              </h2>
              <button
                type="button"
                onClick={onSeeAllPeople}
                className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:underline cursor-pointer"
              >
                See all
              </button>
            </div>

            <div className="space-y-3">
              {suggestedProfiles.slice(0, 5).map((person) => {
                const isFollowing = followingIds.has(person.uid);
                return (
                  <div
                    key={person.uid}
                    className="flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProfile(person.uid)}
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

                    <button
                      type="button"
                      onClick={() => onToggleFollow(person)}
                      className={`text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        isFollowing
                          ? 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                          : 'text-rose-600 dark:text-rose-400 hover:text-rose-700'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <footer className="pt-2 text-[11px] text-zinc-400 dark:text-zinc-500 leading-relaxed">
          <p>About · Help · Privacy · Terms</p>
          <p className="mt-1.5">© 2026 PEDI(^_^)</p>
        </footer>
      </div>
    </aside>
  );
}
