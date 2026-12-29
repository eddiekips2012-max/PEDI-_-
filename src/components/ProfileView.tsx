import {
  ArrowLeftRight,
  Bookmark,
  Grid,
  Heart,
  Link as LinkIcon,
  LogOut,
  MessageCircle,
  Settings,
  Share2,
} from 'lucide-react';
import { useState } from 'react';
import type { PostItem, PublicProfile } from '../types';
import { formatCount } from '../utils/media';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';
import { SmartImage } from './SmartImage';

interface ProfileViewProps {
  profile: PublicProfile | null;
  isOwnProfile: boolean;
  isFollowing: boolean;
  posts: PostItem[];
  savedPosts: PostItem[];
  likedPosts: PostItem[];
  onEditProfile: () => void;
  onToggleFollow: (profile: PublicProfile) => void;
  onMessageUser: (profile: PublicProfile) => void;
  onOpenConnections: (kind: 'Followers' | 'Following') => void;
  onOpenDetail: (post: PostItem) => void;
  onOpenCreate: () => void;
  onSignIn: () => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
  onShareProfile: (profile: PublicProfile) => void;
}

export function ProfileView({
  profile,
  isOwnProfile,
  isFollowing,
  posts,
  savedPosts,
  likedPosts,
  onEditProfile,
  onToggleFollow,
  onMessageUser,
  onOpenConnections,
  onOpenDetail,
  onOpenCreate,
  onSignIn,
  onSwitchAccount,
  onSignOut,
  onShareProfile,
}: ProfileViewProps) {
  const [subTab, setSubTab] = useState<'posts' | 'saved' | 'liked'>('posts');

  if (!profile) {
    return (
      <div className="max-w-md mx-auto py-20 px-6 text-center bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl">
        <h1 className="font-wordmark italic text-3xl font-semibold text-zinc-900 dark:text-zinc-50 mb-2">
          Your profile
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed mb-6">
          Sign in with Google to customize your PEDI(^_^) profile, publish photos, and save your favorite posts.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-6 py-2.5 text-sm font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-xl hover:opacity-90 transition-opacity cursor-pointer"
        >
          Continue with Google
        </button>
      </div>
    );
  }

  const displayedPosts =
    subTab === 'saved' && isOwnProfile
      ? savedPosts
      : subTab === 'liked' && isOwnProfile
        ? likedPosts
        : posts;

  return (
    <div className="max-w-4xl mx-auto">
      {/* Profile Header */}
      <header className="flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-12 pb-8 border-b border-zinc-200/80 dark:border-zinc-800/80">
        <Avatar
          src={profile.avatarUrl}
          name={profile.displayName}
          color={profile.avatarColor}
          size="xl"
          className="ring-1 ring-zinc-200 dark:ring-zinc-700"
        />

        <div className="flex-1 min-w-0 w-full">
          <div className="flex flex-wrap items-center gap-2.5 mb-4">
            <h1 className="text-xl sm:text-2xl font-semibold text-zinc-900 dark:text-zinc-50 tracking-tight mr-1">
              {profile.username}
            </h1>

            {isOwnProfile ? (
              <>
                <button
                  type="button"
                  onClick={onEditProfile}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Edit profile
                </button>
                <button
                  type="button"
                  onClick={onSwitchAccount}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Switch
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
                <button
                  type="button"
                  onClick={() => onShareProfile(profile)}
                  aria-label="Share profile link"
                  title="Copy profile link"
                  className="inline-flex items-center justify-center p-1.5 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <PWAInstallButton compact />
              </>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFollow(profile)}
                  className={`px-5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    isFollowing
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                      : 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90'
                  }`}
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </button>
                {!profile.isFeatured && (
                  <button
                    type="button"
                    onClick={() => onMessageUser(profile)}
                    className="px-4 py-1.5 text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer"
                  >
                    Message
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onShareProfile(profile)}
                  aria-label="Share profile link"
                  title="Copy profile link"
                  className="inline-flex items-center justify-center p-1.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Clickable Stats row */}
          <div className="flex items-center gap-6 sm:gap-8 text-sm mb-4">
            <span className="tabular-nums text-zinc-600 dark:text-zinc-400">
              <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                {formatCount(posts.length)}
              </strong>{' '}
              {posts.length === 1 ? 'post' : 'posts'}
            </span>
            <button
              type="button"
              onClick={() => onOpenConnections('Followers')}
              className="tabular-nums text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
            >
              <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                {formatCount(profile.followersCount)}
              </strong>{' '}
              followers
            </button>
            <button
              type="button"
              onClick={() => onOpenConnections('Following')}
              className="tabular-nums text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
            >
              <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                {formatCount(profile.followingCount)}
              </strong>{' '}
              following
            </button>
          </div>

          <div className="space-y-1">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {profile.displayName}
            </p>
            {profile.bio && (
              <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-lg leading-relaxed">
                {profile.bio}
              </p>
            )}
            {profile.website && (
              <a
                href={
                  profile.website.startsWith('http')
                    ? profile.website
                    : `https://${profile.website}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:underline pt-0.5"
              >
                <LinkIcon className="w-3 h-3" />
                {profile.website.replace(/^https?:\/\//, '')}
              </a>
            )}
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex items-center justify-center gap-8 sm:gap-12 mb-6">
        <button
          type="button"
          onClick={() => setSubTab('posts')}
          className={`flex items-center gap-2 py-3.5 text-xs font-semibold border-t-2 -mt-px transition-colors cursor-pointer ${
            subTab === 'posts'
              ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
              : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
          Posts
        </button>

        {isOwnProfile && (
          <>
            <button
              type="button"
              onClick={() => setSubTab('saved')}
              className={`flex items-center gap-2 py-3.5 text-xs font-semibold border-t-2 -mt-px transition-colors cursor-pointer ${
                subTab === 'saved'
                  ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              Saved
            </button>
            <button
              type="button"
              onClick={() => setSubTab('liked')}
              className={`flex items-center gap-2 py-3.5 text-xs font-semibold border-t-2 -mt-px transition-colors cursor-pointer ${
                subTab === 'liked'
                  ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <Heart className="w-3.5 h-3.5" />
              Liked
            </button>
          </>
        )}
      </div>

      {/* Grid */}
      {displayedPosts.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-1">
            {subTab === 'saved'
              ? 'No saved posts yet'
              : subTab === 'liked'
                ? 'No liked posts yet'
                : 'No posts yet'}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
            {subTab === 'saved'
              ? 'Bookmark photos from your feed to revisit them here.'
              : subTab === 'liked'
                ? 'Double-tap photos you love to collect them here.'
                : isOwnProfile
                  ? 'Share your first photograph to start your gallery.'
                  : 'This creator has not published any photos yet.'}
          </p>
          {subTab === 'posts' && isOwnProfile && (
            <button
              type="button"
              onClick={onOpenCreate}
              className="px-4 py-2 text-xs font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-lg hover:opacity-90 cursor-pointer"
            >
              Share a photo
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
          {displayedPosts.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => onOpenDetail(post)}
              className="group relative aspect-square bg-zinc-100 dark:bg-zinc-900 rounded-lg sm:rounded-xl overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400"
            >
              <SmartImage
                src={post.imageUrl}
                alt={post.caption || `Post by ${post.authorUsername}`}
                filter={post.filter}
                fallbackLabel={post.location || post.authorUsername}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/45 transition-colors flex items-center justify-center gap-4 opacity-0 group-hover:opacity-100 text-white">
                <span className="flex items-center gap-1 text-xs sm:text-sm font-semibold tabular-nums">
                  <Heart className="w-4 h-4 fill-white" />
                  {formatCount(post.likesCount)}
                </span>
                <span className="flex items-center gap-1 text-xs sm:text-sm font-semibold tabular-nums">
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
