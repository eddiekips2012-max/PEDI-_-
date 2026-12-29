import { Bookmark, Heart, Pencil, Send, Trash2, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { type CommentItem, LIMITS, type PostItem } from '../types';
import { formatCount, formatRelativeTime } from '../utils/media';
import { Avatar } from './Avatar';
import { SmartImage } from './SmartImage';

interface PostDetailModalProps {
  post: PostItem;
  comments: CommentItem[];
  loadingComments: boolean;
  isLiked: boolean;
  isSaved: boolean;
  currentUid: string | null;
  onClose: () => void;
  onToggleLike: (post: PostItem) => void;
  onToggleSave: (post: PostItem) => void;
  onAddComment: (post: PostItem, text: string) => Promise<void>;
  onDeleteComment: (post: PostItem, comment: CommentItem) => void;
  onEditPost: (post: PostItem) => void;
  onDeletePost: (post: PostItem) => void;
  onSharePost: (post: PostItem) => void;
  onOpenProfile: (uid: string) => void;
}

export function PostDetailModal({
  post,
  comments,
  loadingComments,
  isLiked,
  isSaved,
  currentUid,
  onClose,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onDeleteComment,
  onEditPost,
  onDeletePost,
  onSharePost,
  onOpenProfile,
}: PostDetailModalProps) {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onAddComment(post, trimmed);
      setText('');
    } finally {
      setSubmitting(false);
    }
  };

  const isPostOwner = currentUid === post.authorId && !post.isFeatured;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Post by ${post.authorUsername}`}
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close post"
        className="absolute top-3 right-3 sm:top-5 sm:right-5 z-20 min-w-[44px] min-h-[44px] rounded-full bg-black/40 sm:bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
      >
        <X className="w-5 h-5" />
      </button>

      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full h-full sm:h-auto sm:max-h-[88vh] sm:max-w-5xl bg-white dark:bg-[#111113] sm:rounded-2xl overflow-hidden flex flex-col lg:grid lg:grid-cols-[1.25fr_1fr] animate-modal-in"
      >
        {/* Left: Full photo */}
        <div className="bg-zinc-950 flex items-center justify-center aspect-square lg:aspect-auto lg:min-h-[540px] max-h-[50vh] lg:max-h-[88vh] overflow-hidden shrink-0">
          <SmartImage
            src={post.imageUrl}
            alt={post.caption || `Photo by ${post.authorUsername}`}
            filter={post.filter}
            loading="eager"
            className="w-full h-full object-contain lg:object-cover"
          />
        </div>

        {/* Right: Caption & Comments */}
        <div className="flex flex-col flex-1 min-h-0 bg-white dark:bg-[#111113]">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800/80 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile(post.authorId);
              }}
              className="flex items-center gap-3 text-left min-w-0 cursor-pointer group"
            >
              <Avatar
                src={post.authorAvatarUrl}
                name={post.authorDisplayName}
                color={post.authorAvatarColor}
                size="sm"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 group-hover:underline truncate">
                  {post.authorUsername}
                </p>
                {post.location && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {post.location}
                  </p>
                )}
              </div>
            </button>

            {isPostOwner && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onEditPost(post)}
                  aria-label="Edit post"
                  className="min-w-[38px] min-h-[38px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePost(post)}
                  aria-label="Delete post"
                  className="min-w-[38px] min-h-[38px] rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/40 text-zinc-500 hover:text-rose-600 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 min-h-0">
            {/* Caption as first entry */}
            {post.caption && (
              <div className="flex items-start gap-3">
                <Avatar
                  src={post.authorAvatarUrl}
                  name={post.authorDisplayName}
                  color={post.authorAvatarColor}
                  size="sm"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100 mr-1.5">
                      {post.authorUsername}
                    </span>
                    {post.caption}
                  </p>
                  <p className="text-xs text-zinc-400 mt-1 tabular-nums">
                    {formatRelativeTime(post.createdAtMs)} · {post.category}
                  </p>
                </div>
              </div>
            )}

            {/* Comments list */}
            {loadingComments ? (
              <div className="py-8 flex justify-center">
                <div className="w-6 h-6 rounded-full border-2 border-zinc-300 dark:border-zinc-700 border-t-zinc-800 dark:border-t-zinc-200 animate-spin" />
              </div>
            ) : comments.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400 py-6 text-center">
                No comments yet. Start the conversation.
              </p>
            ) : (
              comments.map((comment) => {
                const canDelete =
                  !comment.isFeatured &&
                  (currentUid === comment.authorId || currentUid === post.authorId);
                return (
                  <div key={comment.id} className="flex items-start gap-3 group">
                    <Avatar
                      src={comment.authorAvatarUrl}
                      name={comment.authorDisplayName}
                      color={comment.authorAvatarColor}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed break-words">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100 mr-1.5">
                          {comment.authorUsername}
                        </span>
                        {comment.text}
                      </p>
                      <div className="flex items-center gap-3 mt-1 text-xs text-zinc-400 tabular-nums">
                        <span>{formatRelativeTime(comment.createdAtMs)}</span>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteComment(post, comment)}
                            className="hover:text-rose-600 cursor-pointer transition-colors"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Actions & Composer */}
          <div className="border-t border-zinc-200/80 dark:border-zinc-800/80 px-4 pt-2.5 pb-4 shrink-0">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center -ml-2">
                <button
                  type="button"
                  onClick={() => onToggleLike(post)}
                  aria-label={isLiked ? 'Unlike' : 'Like'}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
                >
                  <Heart
                    className={`w-[22px] h-[22px] ${
                      isLiked
                        ? 'text-rose-600 fill-rose-600'
                        : 'text-zinc-800 dark:text-zinc-200'
                    }`}
                    strokeWidth={1.8}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onSharePost(post)}
                  aria-label="Share"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-800 dark:text-zinc-200 cursor-pointer"
                >
                  <Send className="w-[19px] h-[19px]" strokeWidth={1.8} />
                </button>
              </div>
              <button
                type="button"
                onClick={() => onToggleSave(post)}
                aria-label={isSaved ? 'Unsave' : 'Save'}
                className="min-w-[40px] min-h-[40px] -mr-2 flex items-center justify-center text-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                <Bookmark
                  className={`w-[21px] h-[21px] ${
                    isSaved ? 'fill-zinc-900 dark:fill-zinc-100' : ''
                  }`}
                  strokeWidth={1.8}
                />
              </button>
            </div>

            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums mb-2.5">
              {formatCount(post.likesCount)} {post.likesCount === 1 ? 'like' : 'likes'}
            </p>

            <div className="flex items-center gap-1 mb-2">
              {['👏', '🤍', '🔥', '✨', '📷', '😍'].map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() =>
                    setText((prev) => (prev + emoji).slice(0, LIMITS.COMMENT_MAX))
                  }
                  className="w-7 h-7 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm cursor-pointer"
                  aria-label={`Insert ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80"
            >
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, LIMITS.COMMENT_MAX))}
                placeholder="Write a comment..."
                className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!text.trim() || submitting}
                className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 disabled:text-zinc-300 dark:disabled:text-zinc-600 cursor-pointer disabled:cursor-default whitespace-nowrap shrink-0"
              >
                {submitting ? 'Posting...' : 'Post'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
