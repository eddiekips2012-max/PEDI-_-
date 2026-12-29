import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Heart,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { LIMITS, type PublicProfile, type ReelCommentItem, type ReelItem } from '../types';
import { formatCount, formatRelativeTime, getFilterClass } from '../utils/media';
import { Avatar } from './Avatar';
import { SmartImage } from './SmartImage';

interface ReelsViewProps {
  reels: ReelItem[];
  loading: boolean;
  currentProfile: PublicProfile | null;
  profiles: PublicProfile[];
  likedReelIds: Set<string>;
  savedReelIds: Set<string>;
  followingIds: Set<string>;
  initialReelId?: string | null;
  onInitialReelConsumed?: () => void;
  onToggleLike: (reel: ReelItem) => void;
  onToggleSave: (reel: ReelItem) => void;
  onToggleFollow: (profile: PublicProfile) => void;
  onShareReel: (reel: ReelItem) => void;
  onDeleteReel: (reel: ReelItem) => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onHashtagClick: (tag: string) => void;
  onOpenCreateReel: () => void;
  onLoadComments: (reel: ReelItem) => Promise<ReelCommentItem[]>;
  onAddComment: (reel: ReelItem, text: string) => Promise<ReelCommentItem | null>;
  onDeleteComment: (reel: ReelItem, commentId: string) => Promise<void>;
}

const COMMENT_EMOJIS = ['🔥', '❤️', '👏', '✨', '😍', '🙌'];

function getMotionClass(motion: ReelItem['motion'], isVideo: boolean): string {
  if (isVideo) return '';
  if (motion === 'zoom') return 'reel-motion-zoom';
  if (motion === 'pan') return 'reel-motion-pan';
  if (motion === 'pulse') return 'reel-motion-pulse';
  return '';
}

interface ReelSlideProps {
  reel: ReelItem;
  isActive: boolean;
  isLiked: boolean;
  isSaved: boolean;
  isFollowing: boolean;
  isOwner: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onToggleLike: (reel: ReelItem) => void;
  onToggleSave: (reel: ReelItem) => void;
  onToggleFollow: () => void;
  onShareReel: (reel: ReelItem) => void;
  onOpenComments: (reel: ReelItem) => void;
  onOpenProfile: (uid: string) => void;
  onHashtagClick: (tag: string) => void;
  onDeleteReel: (reel: ReelItem) => Promise<void>;
}

function ReelSlide({
  reel,
  isActive,
  isLiked,
  isSaved,
  isFollowing,
  isOwner,
  muted,
  onToggleMute,
  onToggleLike,
  onToggleSave,
  onToggleFollow,
  onShareReel,
  onOpenComments,
  onOpenProfile,
  onHashtagClick,
  onDeleteReel,
}: ReelSlideProps) {
  const [paused, setPaused] = useState(false);
  const [expandedCaption, setExpandedCaption] = useState(false);
  const [showBurst, setShowBurst] = useState(false);
  const [progress, setProgress] = useState(0);
  const [videoFailed, setVideoFailed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastTapRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);

  const isVideo = reel.mediaType === 'video' && !videoFailed;

  // Reset pause & progress when leaving/entering view
  useEffect(() => {
    if (!isActive) {
      setPaused(false);
      setConfirmDelete(false);
      elapsedRef.current = 0;
      setProgress(0);
      if (videoRef.current) {
        videoRef.current.pause();
        try {
          videoRef.current.currentTime = 0;
        } catch {
          // ignore
        }
      }
      return;
    }

    if (isVideo && videoRef.current) {
      videoRef.current.muted = muted;
      void videoRef.current.play().catch(() => {
        // Autoplay might be blocked by browser policy
      });
    }
  }, [isActive, isVideo, muted]);

  // Sync play/pause & mute for video reels
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !isVideo || !isActive) return;
    el.muted = muted;
    if (paused) el.pause();
    else void el.play().catch(() => {});
  }, [paused, muted, isVideo, isActive]);

  // Simulated smooth progress loop for photo motion reels
  useEffect(() => {
    if (!isActive || paused || isVideo) return;
    const durationMs = Math.max(3, reel.durationSec || 10) * 1000;
    const tickMs = 80;
    const id = window.setInterval(() => {
      elapsedRef.current = (elapsedRef.current + tickMs) % durationMs;
      setProgress((elapsedRef.current / durationMs) * 100);
    }, tickMs);
    return () => window.clearInterval(id);
  }, [isActive, paused, isVideo, reel.durationSec]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    };
  }, []);

  const triggerLikeBurst = () => {
    setShowBurst(false);
    window.requestAnimationFrame(() => {
      setShowBurst(true);
      window.setTimeout(() => setShowBurst(false), 740);
    });
  };

  const handleStageTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 260) {
      if (tapTimerRef.current) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      if (!isLiked) onToggleLike(reel);
      triggerLikeBurst();
    } else {
      tapTimerRef.current = window.setTimeout(() => {
        setPaused((p) => !p);
        tapTimerRef.current = null;
      }, 220);
    }
    lastTapRef.current = now;
  };

  const handleConfirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await onDeleteReel(reel);
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const renderCaption = (text: string) => {
    const parts = text.split(/(#[a-zA-Z0-9_]+)/g);
    return parts.map((part, idx) => {
      if (/^#[a-zA-Z0-9_]+$/.test(part)) {
        const tag = part.slice(1);
        return (
          <button
            key={`${tag}-${idx}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onHashtagClick(tag);
            }}
            className="font-semibold text-white hover:underline cursor-pointer"
          >
            {part}
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const motionClass = getMotionClass(reel.motion, isVideo);
  const pausedClass = !isActive || paused ? 'reel-paused' : '';

  return (
    <div
      data-reel-id={reel.id}
      className="relative w-full h-full shrink-0 snap-start snap-always overflow-hidden bg-zinc-950 select-none"
    >
      {/* Visual Surface (Video or Animated Motion Photo) */}
      <div
        role="button"
        tabIndex={0}
        aria-label={paused ? 'Play reel' : 'Pause reel'}
        onClick={handleStageTap}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            setPaused((p) => !p);
          }
        }}
        className="relative w-full h-full cursor-pointer overflow-hidden"
      >
        {isVideo ? (
          <video
            ref={videoRef}
            src={reel.mediaUrl}
            playsInline
            loop
            muted={muted}
            preload={isActive ? 'auto' : 'metadata'}
            onError={() => setVideoFailed(true)}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              if (el.duration > 0) setProgress((el.currentTime / el.duration) * 100);
            }}
            className={`w-full h-full object-cover ${getFilterClass(reel.filter)}`}
          />
        ) : (
          <div className={`w-full h-full ${motionClass} ${pausedClass}`}>
            <SmartImage
              src={reel.mediaUrl}
              alt={reel.caption || `${reel.authorUsername}'s reel`}
              filter={reel.filter}
              loading={isActive ? 'eager' : 'lazy'}
              className="w-full h-full object-cover"
              fallbackLabel={reel.audioTitle}
            />
          </div>
        )}

        {/* Top & Bottom subtle legibility scrims */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/55 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-60 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />

        {/* Paused Indicator */}
        {paused && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-black/50 backdrop-blur-xs text-white flex items-center justify-center">
              <Play className="w-8 h-8 fill-white ml-1" />
            </div>
          </div>
        )}

        {/* Double-tap Heart Burst */}
        {showBurst && (
          <Heart
            className="pointer-events-none absolute top-1/2 left-1/2 w-24 h-24 text-rose-500 fill-rose-500 drop-shadow-2xl animate-heart-burst"
            strokeWidth={1.5}
          />
        )}
      </div>

      {/* Right-side Action Rail */}
      <div className="absolute right-3 bottom-6 z-20 flex flex-col items-center gap-4">
        <button
          type="button"
          onClick={() => onToggleLike(reel)}
          aria-label={isLiked ? 'Unlike reel' : 'Like reel'}
          className="flex flex-col items-center gap-1 text-white cursor-pointer group"
        >
          <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-xs flex items-center justify-center group-active:scale-90 transition-transform">
            <Heart
              className={`w-6 h-6 transition-colors ${isLiked ? 'text-rose-500 fill-rose-500' : 'text-white'}`}
              strokeWidth={1.9}
            />
          </span>
          <span className="text-[11px] font-semibold tabular-nums drop-shadow">
            {formatCount(reel.likesCount)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenComments(reel)}
          aria-label="Comments"
          className="flex flex-col items-center gap-1 text-white cursor-pointer group"
        >
          <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-xs flex items-center justify-center group-active:scale-90 transition-transform">
            <MessageCircle className="w-6 h-6" strokeWidth={1.9} />
          </span>
          <span className="text-[11px] font-semibold tabular-nums drop-shadow">
            {formatCount(reel.commentsCount)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onToggleSave(reel)}
          aria-label={isSaved ? 'Remove bookmark' : 'Save reel'}
          className="flex flex-col items-center gap-1 text-white cursor-pointer group"
        >
          <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-xs flex items-center justify-center group-active:scale-90 transition-transform">
            <Bookmark
              className={`w-6 h-6 ${isSaved ? 'fill-white text-white' : 'text-white'}`}
              strokeWidth={1.9}
            />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onShareReel(reel)}
          aria-label="Share reel"
          className="flex flex-col items-center gap-1 text-white cursor-pointer group"
        >
          <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-xs flex items-center justify-center group-active:scale-90 transition-transform">
            <Send className="w-5 h-5" strokeWidth={1.9} />
          </span>
        </button>

        {isVideo && (
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute video' : 'Mute video'}
            className="w-10 h-10 rounded-full bg-black/35 backdrop-blur-xs text-white flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        )}

        {isOwner && !reel.isFeatured && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label="Delete reel"
            className="w-10 h-10 rounded-full bg-black/35 backdrop-blur-xs text-white/90 hover:text-rose-400 flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}

        {/* Spinning Vinyl Audio Disc */}
        <div
          className={`w-9 h-9 rounded-full border-2 border-white/80 overflow-hidden bg-zinc-800 shadow-lg reel-disc-spin ${pausedClass}`}
          title={reel.audioTitle}
        >
          <SmartImage
            src={reel.authorAvatarUrl || reel.mediaUrl}
            alt={reel.authorUsername}
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Bottom-left Author, Caption & Audio Metadata */}
      <div className="absolute left-4 right-20 bottom-6 z-20 text-white space-y-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenProfile(reel.authorId)}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer"
          >
            <Avatar
              src={reel.authorAvatarUrl}
              name={reel.authorDisplayName}
              color={reel.authorAvatarColor}
              size="sm"
              className="ring-2 ring-white/80 shrink-0"
            />
            <span className="text-sm font-semibold truncate drop-shadow">
              @{reel.authorUsername}
            </span>
          </button>

          {!isOwner && (
            <button
              type="button"
              onClick={onToggleFollow}
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer shrink-0 ${
                isFollowing
                  ? 'bg-white/20 border-white/40 text-white backdrop-blur-xs'
                  : 'bg-transparent border-white text-white hover:bg-white hover:text-zinc-950'
              }`}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
        </div>

        {reel.caption && (
          <div className="text-[13px] leading-snug text-white/95 drop-shadow">
            <p className={expandedCaption ? '' : 'line-clamp-2'}>
              {renderCaption(reel.caption)}
            </p>
            {reel.caption.length > 90 && (
              <button
                type="button"
                onClick={() => setExpandedCaption((e) => !e)}
                className="text-[11px] font-semibold text-white/75 hover:text-white mt-0.5 cursor-pointer"
              >
                {expandedCaption ? 'less' : 'more'}
              </button>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 text-xs text-white/90">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/35 backdrop-blur-xs max-w-full">
            <Music2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate font-medium">{reel.audioTitle || 'Original audio'}</span>
          </span>
          <span className="text-[11px] text-white/65 shrink-0">
            {formatRelativeTime(reel.createdAtMs)}
          </span>
          {!isVideo && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Resume motion' : 'Pause motion'}
              className="w-6 h-6 rounded-full bg-black/35 backdrop-blur-xs flex items-center justify-center text-white/90 shrink-0 cursor-pointer"
            >
              {paused ? <Play className="w-3 h-3 fill-white ml-0.5" /> : <Pause className="w-3 h-3" />}
            </button>
          )}
        </div>
      </div>

      {/* Thin Progress Bar at Bottom Edge */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-white/20 z-30">
        <div
          className="h-full bg-white transition-[width] duration-100 ease-linear"
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      </div>

      {/* Inline Delete Confirmation Overlay */}
      {confirmDelete && (
        <div
          className="absolute inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Delete reel"
        >
          <div className="w-full max-w-xs bg-white dark:bg-[#141416] rounded-2xl p-5 text-center space-y-3 border border-zinc-200 dark:border-zinc-800">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              Delete this reel?
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              This will permanently remove the reel from PEDI(^_^).
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="flex-1 py-2 text-xs font-semibold rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="flex-1 py-2 text-xs font-semibold rounded-xl bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReelsView({
  reels,
  loading,
  currentProfile,
  profiles,
  likedReelIds,
  savedReelIds,
  followingIds,
  initialReelId,
  onInitialReelConsumed,
  onToggleLike,
  onToggleSave,
  onToggleFollow,
  onShareReel,
  onDeleteReel,
  onOpenProfile,
  onHashtagClick,
  onOpenCreateReel,
  onLoadComments,
  onAddComment,
  onDeleteComment,
}: ReelsViewProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);

  // Comments Drawer state
  const [commentReel, setCommentReel] = useState<ReelItem | null>(null);
  const [comments, setComments] = useState<ReelCommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const profileMap = new Map(profiles.map((p) => [p.uid, p]));

  // Track which reel is currently snapped into view
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || reels.length === 0) return;

    const onScroll = () => {
      const h = el.clientHeight || 1;
      const idx = Math.round(el.scrollTop / h);
      setActiveIndex(Math.max(0, Math.min(reels.length - 1, idx)));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [reels.length]);

  // Deep link scroll to initialReelId
  useEffect(() => {
    if (!initialReelId || reels.length === 0 || !scrollerRef.current) return;
    const idx = reels.findIndex((r) => r.id === initialReelId);
    if (idx >= 0) {
      scrollerRef.current.scrollTo({
        top: idx * scrollerRef.current.clientHeight,
        behavior: 'auto',
      });
      setActiveIndex(idx);
    }
    onInitialReelConsumed?.();
  }, [initialReelId, reels, onInitialReelConsumed]);

  const scrollToIndex = useCallback(
    (idx: number) => {
      const el = scrollerRef.current;
      if (!el || reels.length === 0) return;
      const bounded = Math.max(0, Math.min(reels.length - 1, idx));
      el.scrollTo({ top: bounded * el.clientHeight, behavior: 'smooth' });
      setActiveIndex(bounded);
    },
    [reels.length],
  );

  // Keyboard navigation (ArrowUp / ArrowDown, Escape to close comments)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        if (e.key === 'Escape' && commentReel) setCommentReel(null);
        return;
      }
      if (e.key === 'Escape' && commentReel) {
        setCommentReel(null);
        return;
      }
      if (commentReel) return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, commentReel, scrollToIndex]);

  const handleOpenComments = async (reel: ReelItem) => {
    setCommentReel(reel);
    setCommentText('');
    setLoadingComments(true);
    try {
      const list = await onLoadComments(reel);
      setComments(list);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleSubmitComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentReel || !commentText.trim() || postingComment) return;
    setPostingComment(true);
    try {
      const created = await onAddComment(commentReel, commentText.trim());
      if (created) {
        setComments((prev) => [...prev, created]);
        setCommentText('');
      }
    } finally {
      setPostingComment(false);
    }
  };

  const handleRemoveComment = async (commentId: string) => {
    if (!commentReel) return;
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    await onDeleteComment(commentReel, commentId);
  };

  if (loading && reels.length === 0) {
    return (
      <div className="h-[calc(100dvh-108px)] md:h-[calc(100vh-40px)] flex items-center justify-center">
        <div className="w-full max-w-[420px] h-full md:max-h-[820px] md:rounded-2xl bg-zinc-900 animate-pulse" />
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="max-w-md mx-auto py-24 px-6 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-900 mx-auto flex items-center justify-center text-zinc-500">
          <Clapperboard className="w-8 h-8" strokeWidth={1.6} />
        </div>
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">No reels yet</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Share a looping video URL or an animated photo reel with your friends.
        </p>
        <button
          type="button"
          onClick={onOpenCreateReel}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-semibold cursor-pointer hover:opacity-90"
        >
          <Plus className="w-4 h-4" />
          Create Reel
        </button>
      </div>
    );
  }

  const liveCommentReel = commentReel
    ? reels.find((r) => r.id === commentReel.id) || commentReel
    : null;

  return (
    <div className="relative h-[calc(100dvh-108px)] md:h-screen md:py-5 flex items-center justify-center md:gap-5 px-0 md:px-4">
      {/* Main Vertical Reel Frame */}
      <div className="relative w-full h-full md:w-auto md:h-full md:max-h-[840px] md:aspect-[9/16] md:rounded-2xl overflow-hidden bg-zinc-950 md:shadow-2xl md:border md:border-zinc-200/20 dark:md:border-zinc-800">
        {/* Floating Top Overlay */}
        <div className="pointer-events-none absolute top-0 inset-x-0 z-30 flex items-center justify-between px-4 pt-3.5 pb-2">
          <h1 className="text-lg font-bold tracking-tight text-white drop-shadow flex items-center gap-2">
            <Clapperboard className="w-5 h-5" />
            Reels
          </h1>
          <button
            type="button"
            onClick={onOpenCreateReel}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md text-white text-xs font-semibold border border-white/25 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Create
          </button>
        </div>

        {/* Snap-scrolling Vertical Feed */}
        <div
          ref={scrollerRef}
          className="w-full h-full overflow-y-scroll snap-y snap-mandatory no-scrollbar"
        >
          {reels.map((reel, idx) => {
            const authorProfile = profileMap.get(reel.authorId) || {
              uid: reel.authorId,
              username: reel.authorUsername,
              displayName: reel.authorDisplayName,
              bio: '',
              avatarUrl: reel.authorAvatarUrl,
              avatarColor: reel.authorAvatarColor,
              website: '',
              postsCount: 0,
              followersCount: 0,
              followingCount: 0,
              visibility: 'public' as const,
              isFeatured: reel.isFeatured,
            };
            const isOwner =
              Boolean(currentProfile) && !reel.isFeatured && reel.authorId === currentProfile?.uid;

            return (
              <ReelSlide
                key={reel.id}
                reel={reel}
                isActive={idx === activeIndex}
                isLiked={likedReelIds.has(reel.id)}
                isSaved={savedReelIds.has(reel.id)}
                isFollowing={followingIds.has(reel.authorId)}
                isOwner={isOwner}
                muted={muted}
                onToggleMute={() => setMuted((m) => !m)}
                onToggleLike={onToggleLike}
                onToggleSave={onToggleSave}
                onToggleFollow={() => onToggleFollow(authorProfile)}
                onShareReel={onShareReel}
                onOpenComments={handleOpenComments}
                onOpenProfile={onOpenProfile}
                onHashtagClick={onHashtagClick}
                onDeleteReel={onDeleteReel}
              />
            );
          })}
        </div>
      </div>

      {/* Desktop Up / Down Controls */}
      <div className="hidden md:flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => scrollToIndex(activeIndex - 1)}
          disabled={activeIndex === 0}
          aria-label="Previous reel"
          className="w-11 h-11 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center shadow-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-35 cursor-pointer disabled:cursor-default transition-colors"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
        <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
          {activeIndex + 1}/{reels.length}
        </span>
        <button
          type="button"
          onClick={() => scrollToIndex(activeIndex + 1)}
          disabled={activeIndex >= reels.length - 1}
          aria-label="Next reel"
          className="w-11 h-11 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center shadow-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-35 cursor-pointer disabled:cursor-default transition-colors"
        >
          <ChevronDown className="w-5 h-5" />
        </button>
      </div>

      {/* Comments Drawer (Bottom Sheet on mobile, Side Modal on desktop) */}
      {liveCommentReel && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reel comments"
          onClick={() => setCommentReel(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:max-w-md max-h-[75vh] md:max-h-[600px] bg-white dark:bg-[#111113] rounded-t-3xl md:rounded-2xl border border-zinc-200 dark:border-zinc-800 flex flex-col overflow-hidden animate-modal-in"
          >
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800/80 shrink-0">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Comments{' '}
                <span className="text-zinc-400 font-normal tabular-nums">
                  ({liveCommentReel.commentsCount})
                </span>
              </h2>
              <button
                type="button"
                onClick={() => setCommentReel(null)}
                aria-label="Close comments"
                className="w-8 h-8 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
              {loadingComments ? (
                <div className="space-y-3 py-4">
                  {[1, 2, 3].map((k) => (
                    <div key={k} className="flex gap-3 animate-pulse">
                      <div className="w-8 h-8 rounded-full bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="w-24 h-3 rounded bg-zinc-200 dark:bg-zinc-800" />
                        <div className="w-3/4 h-3 rounded bg-zinc-100 dark:bg-zinc-900" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : comments.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    No comments yet
                  </p>
                  <p className="text-xs text-zinc-500 mt-1">Start the conversation below.</p>
                </div>
              ) : (
                comments.map((cmt) => {
                  const canDelete =
                    !cmt.isFeatured &&
                    currentProfile &&
                    (cmt.authorId === currentProfile.uid ||
                      liveCommentReel.authorId === currentProfile.uid);
                  return (
                    <div key={cmt.id} className="flex items-start gap-3 group">
                      <button
                        type="button"
                        onClick={() => {
                          setCommentReel(null);
                          onOpenProfile(cmt.authorId);
                        }}
                        className="shrink-0 cursor-pointer"
                      >
                        <Avatar
                          src={cmt.authorAvatarUrl}
                          name={cmt.authorDisplayName}
                          color={cmt.authorAvatarColor}
                          size="xs"
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] leading-snug text-zinc-900 dark:text-zinc-100 break-words">
                          <span className="font-semibold mr-1.5">{cmt.authorUsername}</span>
                          {cmt.text}
                        </p>
                        <span className="text-[11px] text-zinc-400">
                          {formatRelativeTime(cmt.createdAtMs)}
                        </span>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleRemoveComment(cmt.id)}
                          aria-label="Delete comment"
                          className="p-1 text-zinc-400 hover:text-rose-500 opacity-70 group-hover:opacity-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t border-zinc-200/80 dark:border-zinc-800/80 p-3 shrink-0 space-y-2">
              <div className="flex items-center gap-1">
                {COMMENT_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setCommentText((prev) => (prev + em).slice(0, LIMITS.COMMENT_MAX))}
                    className="w-8 h-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-base cursor-pointer"
                  >
                    {em}
                  </button>
                ))}
              </div>
              <form onSubmit={handleSubmitComment} className="flex items-center gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value.slice(0, LIMITS.COMMENT_MAX))}
                  placeholder="Add a comment..."
                  className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-400"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim() || postingComment}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  {postingComment ? '...' : 'Post'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
