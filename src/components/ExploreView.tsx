import { Heart, MessageCircle, Search, X } from 'lucide-react';
import { POST_CATEGORIES, type PostCategory, type PostItem, type PublicProfile } from '../types';
import { formatCount } from '../utils/media';
import { Avatar } from './Avatar';
import { SmartImage } from './SmartImage';

interface ExploreViewProps {
  posts: PostItem[];
  profiles: PublicProfile[];
  currentUid: string | null;
  followingIds: Set<string>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  exploreMode: 'posts' | 'people';
  onExploreModeChange: (mode: 'posts' | 'people') => void;
  selectedCategory: 'All' | PostCategory;
  onSelectCategory: (cat: 'All' | PostCategory) => void;
  onOpenDetail: (post: PostItem) => void;
  onOpenProfile: (uid: string) => void;
  onToggleFollow: (profile: PublicProfile) => void;
}

export function ExploreView({
  posts,
  profiles,
  currentUid,
  followingIds,
  searchQuery,
  onSearchChange,
  exploreMode,
  onExploreModeChange,
  selectedCategory,
  onSelectCategory,
  onOpenDetail,
  onOpenProfile,
  onToggleFollow,
}: ExploreViewProps) {
  const query = searchQuery.trim().toLowerCase().replace(/^#/, '');

  const popularTags = Array.from(
    posts.reduce((map, p) => {
      p.hashtags.forEach((tag) => {
        map.set(tag, (map.get(tag) || 0) + 1);
      });
      return map;
    }, new Map<string, number>()),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag]) => tag);

  const filteredPosts = posts.filter((post) => {
    const matchesCategory =
      selectedCategory === 'All' || post.category === selectedCategory;
    if (!matchesCategory) return false;
    if (!query) return true;
    return (
      post.caption.toLowerCase().includes(query) ||
      post.authorUsername.toLowerCase().includes(query) ||
      post.authorDisplayName.toLowerCase().includes(query) ||
      post.location.toLowerCase().includes(query) ||
      post.category.toLowerCase().includes(query) ||
      post.hashtags.some((t) => t.toLowerCase().includes(query))
    );
  });

  const filteredProfiles = profiles.filter((person) => {
    if (!query) return true;
    return (
      person.username.toLowerCase().includes(query) ||
      person.displayName.toLowerCase().includes(query) ||
      person.bio.toLowerCase().includes(query)
    );
  });

  const categories: ('All' | PostCategory)[] = ['All', ...POST_CATEGORIES];

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Explore
          </h1>

          <div className="flex items-center gap-1 p-1 bg-zinc-200/60 dark:bg-zinc-900 rounded-lg">
            <button
              type="button"
              onClick={() => onExploreModeChange('posts')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                exploreMode === 'posts'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              Posts
            </button>
            <button
              type="button"
              onClick={() => onExploreModeChange('people')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                exploreMode === 'people'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              People
            </button>
          </div>
        </div>

        <div className="relative mb-3.5">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              exploreMode === 'people'
                ? 'Search creators by name, username, or bio'
                : 'Search photos, locations, people, or #tags'
            }
            aria-label="Search explore"
            className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {exploreMode === 'posts' && (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-2.5">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onSelectCategory(cat)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                        : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/80 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {popularTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 px-0.5">
                <span className="font-medium text-zinc-400">Trending:</span>
                {popularTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onSearchChange(`#${tag}`)}
                    className="hover:text-zinc-900 dark:hover:text-zinc-100 hover:underline cursor-pointer"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {exploreMode === 'people' ? (
        filteredProfiles.length === 0 ? (
          <div className="py-20 text-center bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-1">
              No matching creators
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Try a different name or username.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredProfiles.map((person) => {
              const isMe = person.uid === currentUid;
              const isFollowing = followingIds.has(person.uid);
              return (
                <div
                  key={person.uid}
                  className="bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-5 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(person.uid)}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                    >
                      <Avatar
                        src={person.avatarUrl}
                        name={person.displayName}
                        color={person.avatarColor}
                        size="md"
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

                  {person.bio && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                      {person.bio}
                    </p>
                  )}

                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums mt-auto">
                    {formatCount(person.followersCount)} followers ·{' '}
                    {formatCount(person.postsCount)} posts
                  </p>
                </div>
              );
            })}
          </div>
        )
      ) : filteredPosts.length === 0 ? (
        <div className="py-20 text-center bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-1">
            No matching posts
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Try another keyword or clear the category filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
          {filteredPosts.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => onOpenDetail(post)}
              className="group relative aspect-square bg-zinc-100 dark:bg-zinc-900 rounded-xl overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
            >
              <SmartImage
                src={post.imageUrl}
                alt={post.caption || `Post by ${post.authorUsername}`}
                filter={post.filter}
                fallbackLabel={post.location || post.authorUsername}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/45 transition-colors flex items-center justify-center gap-5 opacity-0 group-hover:opacity-100 text-white">
                <span className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">
                  <Heart className="w-4 h-4 fill-white" />
                  {formatCount(post.likesCount)}
                </span>
                <span className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">
                  <MessageCircle className="w-4 h-4 fill-white" />
                  {post.commentsCount}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
