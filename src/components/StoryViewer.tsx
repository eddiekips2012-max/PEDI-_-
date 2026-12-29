import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Pause,
  Play,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import type { StoryItem } from '../types';
import { formatRelativeTime } from '../utils/media';
import { Avatar } from './Avatar';
import { SmartImage } from './SmartImage';

interface StoryViewerProps {
  stories: StoryItem[];
  initialIndex: number;
  currentUid: string | null;
  likedStoryIds: Set<string>;
  onToggleLikeStory: (story: StoryItem) => void;
  onReplyStory: (story: StoryItem, text: string) => Promise<void>;
  onDeleteStory: (story: StoryItem) => void;
  onClose: () => void;
  onMarkSeen: (storyId: string) => void;
}

const STORY_DURATION_MS = 6500;

export function StoryViewer({
  stories,
  initialIndex,
  currentUid,
  likedStoryIds,
  onToggleLikeStory,
  onReplyStory,
  onDeleteStory,
  onClose,
  onMarkSeen,
}: StoryViewerProps) {
  const [index, setIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const story = stories[index];

  useEffect(() => {
    if (!story) {
      onClose();
      return;
    }
    onMarkSeen(story.id);
    setProgress(0);
  }, [story, onMarkSeen, onClose]);

  useEffect(() => {
    if (!story || paused) return;
    const stepMs = 60;
    const increment = (stepMs / STORY_DURATION_MS) * 100;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + increment >= 100) {
          if (index < stories.length - 1) {
            setIndex((i) => i + 1);
          } else {
            onClose();
          }
          return 0;
        }
        return prev + increment;
      });
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [story, paused, index, stories.length, onClose]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Escape') onClose();
        return;
      }
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        if (index < stories.length - 1) setIndex((i) => i + 1);
        else onClose();
      }
      if (e.key === 'ArrowLeft' && index > 0) setIndex((i) => i - 1);
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [index, stories.length, onClose]);

  if (!story) return null;

  const isOwner = Boolean(currentUid && !story.isFeatured && story.authorId === currentUid);
  const isLiked = likedStoryIds.has(story.id);

  const handleReplySubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onReplyStory(story, trimmed);
      setReplyText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Story by ${story.authorUsername}`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close story"
        className="absolute top-4 right-4 z-20 min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>

      {index > 0 && (
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          aria-label="Previous story"
          className="hidden sm:flex absolute left-6 z-20 min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}

      {/* Story Frame */}
      <div className="relative w-full h-full sm:w-[420px] sm:h-[750px] sm:max-h-[92vh] sm:rounded-2xl overflow-hidden bg-zinc-950 select-none animate-modal-in">
        <SmartImage
          src={story.imageUrl}
          alt={story.caption || `Story by ${story.authorUsername}`}
          filter={story.filter}
          loading="eager"
          className="w-full h-full object-cover"
        />

        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/75 via-black/30 to-transparent pointer-events-none" />

        {/* Progress bars */}
        <div className="absolute top-3 inset-x-3 z-10 flex gap-1">
          {stories.map((s, i) => (
            <div key={s.id} className="h-[2.5px] flex-1 bg-white/30 rounded-full overflow-hidden">
              <div
                className="h-full bg-white transition-[width] duration-75 linear"
                style={{
                  width: i < index ? '100%' : i === index ? `${progress}%` : '0%',
                }}
              />
            </div>
          ))}
        </div>

        {/* Author Header */}
        <div className="absolute top-6 inset-x-4 z-20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Avatar
              src={story.authorAvatarUrl}
              name={story.authorDisplayName}
              color={story.authorAvatarColor}
              size="sm"
            />
            <div className="leading-tight">
              <p className="text-sm font-semibold text-white">{story.authorUsername}</p>
              <p className="text-[11px] text-white/75">{formatRelativeTime(story.createdAtMs)}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Play story' : 'Pause story'}
              className="min-w-[38px] min-h-[38px] rounded-full bg-black/35 hover:bg-black/55 text-white flex items-center justify-center cursor-pointer"
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  onDeleteStory(story);
                  if (stories.length <= 1) onClose();
                  else setIndex((i) => Math.max(0, i - 1));
                }}
                aria-label="Delete story"
                className="min-w-[38px] min-h-[38px] rounded-full bg-black/35 hover:bg-rose-600/85 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Tap Zones */}
        <button
          type="button"
          aria-label="Previous"
          onClick={() => index > 0 && setIndex((i) => i - 1)}
          className="absolute inset-y-20 left-0 w-1/3 z-10 cursor-pointer"
        />
        <button
          type="button"
          aria-label="Next"
          onClick={() => {
            if (index < stories.length - 1) setIndex((i) => i + 1);
            else onClose();
          }}
          className="absolute inset-y-20 right-0 w-1/3 z-10 cursor-pointer"
        />

        {/* Caption + Interactive Reply Bar */}
        <div className="absolute inset-x-0 bottom-0 pt-16 pb-5 px-4 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent space-y-3">
          {story.caption && (
            <p className="text-sm text-white leading-relaxed px-1">{story.caption}</p>
          )}

          {!isOwner && (
            <form onSubmit={handleReplySubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={replyText}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                onChange={(e) => setReplyText(e.target.value.slice(0, 200))}
                placeholder={`Reply to ${story.authorUsername}...`}
                aria-label="Reply to story"
                className="flex-1 px-4 py-2.5 text-sm rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white placeholder:text-white/70 focus:outline-none focus:border-white/60"
              />
              <button
                type="button"
                onClick={() => onToggleLikeStory(story)}
                aria-label={isLiked ? 'Unlike story' : 'Like story'}
                className="min-w-[42px] min-h-[42px] rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
              >
                <Heart
                  className={`w-5 h-5 ${isLiked ? 'text-rose-500 fill-rose-500' : ''}`}
                  strokeWidth={1.8}
                />
              </button>
              {replyText.trim() && (
                <button
                  type="submit"
                  disabled={sending}
                  aria-label="Send reply"
                  className="min-w-[42px] min-h-[42px] rounded-full bg-white text-zinc-900 flex items-center justify-center cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </form>
          )}
        </div>
      </div>

      {index < stories.length - 1 && (
        <button
          type="button"
          onClick={() => setIndex((i) => Math.min(stories.length - 1, i + 1))}
          aria-label="Next story"
          className="hidden sm:flex absolute right-6 z-20 min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
