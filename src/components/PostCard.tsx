import {
  Bookmark,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Send,
  Trash2,
} from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { LIMITS, type PostItem } from '../types';
import { formatCount, formatRelativeTime } from '../utils/media';
import { Avatar } from './Avatar';
import { SmartImage } from './SmartImage';

interface PostCardProps {
  post: PostItem;
  isLiked: boolean;
  isSaved: boolean;
  isOwner: boolean;
  onToggleLike: (post: PostItem) => void;
  onToggleSave: (post: PostItem) => void;
  onOpenDetail: (post: PostItem) => void;
  onOpenProfile: (uid: string) => void;
  onAddComment: (post: PostItem, text: string) => Promise<void>;
  onEditPost: (post: PostItem) => void;
  onDeletePost: (post: PostItem) => void;
  onSharePost: (post: PostItem) => void;
  onHashtagClick: (tag: string) => void;
}

export function PostCard({
  post,
  isLiked,
  isSaved,
  isOwner,
  onToggleLike,
  onToggleSave,
  onOpenDetail,
  onOpenProfile,
  onAddComment,
  onEditPost,
  onDeletePost,
  onSharePost,
  onHashtagClick,
}: PostCardProps) {
  const [heartBurst, setHeartBurst] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const lastTapRef = useRef(0);

  const handleImageClick = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 320) {
      if (!isLiked) onToggleLike(post);
      setHeartBurst(true);
      window.setTimeout(() => setHeartBurst(false), 760);
    }
    lastTapRef.current = now;
  };

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onAddComment(post, trimmed);
      setCommentText('');
    } finally {
      setSubmitting(false);
    }
  };

  const renderCaption = (caption: string) => {
    const parts = caption.split(/(#[a-zA-Z0-9_]+)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('#') && part.length > 1) {
        const tag = part.slice(1).toLowerCase();
        return (
          <button
            key={`${tag}-${idx}`}
            type="button"
            onClick={() => onHashtagClick(tag)}
            className="text-zinc-900 dark:text-zinc-100 font-medium hover:underline cursor-pointer"
          >
            {part}
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  return (
    <article className="bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <button
          type="button"
          onClick={() => onOpenProfile(post.authorId)}
          className="flex items-center gap-3 text-left min-w-0 cursor-pointer group focus-visible:outline-none"
        >
          <Avatar
            src={post.authorAvatarUrl}
            name={post.authorDisplayName}
            color={post.authorAvatarColor}
            size="sm"
          />
          <div className="min-w-0 leading-snug">
            <div className="flex items-center gap-1.5 text-sm">
              <span className="font-semibold text-zinc-900 dark:text-zinc-100 group-hover:underline truncate">
                {post.authorUsername}
              </span>
              <span className="text-zinc-400" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0 tabular-nums">
                {formatRelativeTime(post.createdAtMs)}
              </span>
            </div>
            {post.location && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {post.location}
              </p>
            )}
          </div>
        </button>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Post options"
            className="min-w-[40px] min-h-[40px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 dark:text-zinc-400 cursor-pointer transition-colors"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setMenuOpen(false)}
                aria-hidden="true"
              />
              <div className="absolute right-0 mt-1 w-44 z-20 bg-white dark:bg-[#18181B] border border-zinc-200 dark:border-zinc-800 rounded-xl py-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenDetail(post);
                  }}
                  className="w-full text-left px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Open post
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSharePost(post);
                  }}
                  className="w-full text-left px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  Copy link
                </button>
                {isOwner && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onEditPost(post);
                      }}
                      className="w-full text-left px-3.5 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-2 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      Edit post
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDeletePost(post);
                      }}
                      className="w-full text-left px-3.5 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete post
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Photo Frame with Double-Tap Heart Burst */}
      <div
        onClick={handleImageClick}
        className="relative aspect-square w-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-pointer select-none"
      >
        <SmartImage
          src={post.imageUrl}
          alt={post.caption || `Photo by ${post.authorUsername}`}
          filter={post.filter}
          fallbackLabel={post.location || post.authorUsername}
          className="w-full h-full object-cover"
        />

        {heartBurst && (
          <Heart
            className="w-24 h-24 text-white drop-shadow-xl absolute top-1/2 left-1/2 pointer-events-none animate-heart-burst"
            fill="#ffffff"
            strokeWidth={0}
          />
        )}
      </div>

      {/* Actions & Caption */}
      <div className="px-4 pt-3 pb-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center -ml-2">
            <button
              type="button"
              onClick={() => onToggleLike(post)}
              aria-label={isLiked ? 'Unlike post' : 'Like post'}
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer active:scale-90"
            >
              <Heart
                className={`w-[23px] h-[23px] transition-colors ${
                  isLiked
                    ? 'text-rose-600 fill-rose-600'
                    : 'text-zinc-800 dark:text-zinc-200'
                }`}
                strokeWidth={1.8}
              />
            </button>
            <button
              type="button"
              onClick={() => onOpenDetail(post)}
              aria-label="View comments"
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              <MessageCircle className="w-[22px] h-[22px]" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => onSharePost(post)}
              aria-label="Share post"
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
            >
              <Send className="w-[20px] h-[20px]" strokeWidth={1.8} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onToggleSave(post)}
            aria-label={isSaved ? 'Remove bookmark' : 'Save post'}
            className="min-w-[42px] min-h-[42px] -mr-2 flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer"
          >
            <Bookmark
              className={`w-[22px] h-[22px] ${
                isSaved ? 'fill-zinc-900 dark:fill-zinc-100' : ''
              }`}
              strokeWidth={1.8}
            />
          </button>
        </div>

        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums mb-1.5">
          {formatCount(post.likesCount)} {post.likesCount === 1 ? 'like' : 'likes'}
        </p>

        {post.caption && (
          <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed mb-1.5">
            <button
              type="button"
              onClick={() => onOpenProfile(post.authorId)}
              className="font-semibold text-zinc-900 dark:text-zinc-100 mr-1.5 hover:underline cursor-pointer"
            >
              {post.authorUsername}
            </button>
            {renderCaption(post.caption)}
          </p>
        )}

        {post.hashtags.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400 mb-2">
            {post.hashtags.slice(0, 5).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onHashtagClick(tag)}
                className="hover:text-zinc-900 dark:hover:text-zinc-100 hover:underline cursor-pointer"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        {post.commentsCount > 0 && (
          <button
            type="button"
            onClick={() => onOpenDetail(post)}
            className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 mb-2.5 cursor-pointer block tabular-nums"
          >
            View all {post.commentsCount} {post.commentsCount === 1 ? 'comment' : 'comments'}
          </button>
        )}

        {/* Inline comment composer */}
        <form
          onSubmit={handleCommentSubmit}
          className="flex items-center gap-2 pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80"
        >
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value.slice(0, LIMITS.COMMENT_MAX))}
            placeholder="Add a comment..."
            aria-label="Add a comment"
            className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none min-w-0"
          />
          <button
            type="submit"
            disabled={!commentText.trim() || submitting}
            className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 disabled:text-zinc-300 dark:disabled:text-zinc-600 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap shrink-0"
          >
            {submitting ? 'Posting...' : 'Post'}
          </button>
        </form>
      </div>
    </article>
  );
}
