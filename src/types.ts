export type PhotoFilter = 'normal' | 'clarendon' | 'gingham' | 'moon' | 'lark' | 'warm';

export type PostCategory =
  | 'Travel'
  | 'Architecture'
  | 'Food'
  | 'Street'
  | 'Nature'
  | 'Portraits'
  | 'Lifestyle';

export type NavTab = 'home' | 'explore' | 'reels' | 'notifications' | 'messages' | 'profile';

export type ReelMediaType = 'video' | 'photo';
export type ReelMotion = 'none' | 'zoom' | 'pan' | 'pulse';

export const REEL_MOTIONS: { id: ReelMotion; label: string }[] = [
  { id: 'zoom', label: 'Slow Zoom' },
  { id: 'pan', label: 'Cinema Pan' },
  { id: 'pulse', label: 'Drift' },
  { id: 'none', label: 'Still' },
];

export const REEL_AUDIO_PRESETS: string[] = [
  'Original audio',
  'Lo-fi Sunrise',
  'Golden Hour Acoustic',
  'City Rain',
  'Midnight Synth',
  'Coastal Breeze',
];

export const PHOTO_FILTERS: { id: PhotoFilter; label: string; className: string }[] = [
  { id: 'normal', label: 'Original', className: 'filter-normal' },
  { id: 'clarendon', label: 'Clarendon', className: 'filter-clarendon' },
  { id: 'gingham', label: 'Gingham', className: 'filter-gingham' },
  { id: 'lark', label: 'Lark', className: 'filter-lark' },
  { id: 'warm', label: 'Warm Film', className: 'filter-warm' },
  { id: 'moon', label: 'Moon', className: 'filter-moon' },
];

export const POST_CATEGORIES: PostCategory[] = [
  'Travel',
  'Architecture',
  'Food',
  'Street',
  'Nature',
  'Portraits',
  'Lifestyle',
];

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  ID_MAX: 128,
  USERNAME_MIN: 2,
  USERNAME_MAX: 30,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 60,
  BIO_MAX: 200,
  WEBSITE_MAX: 160,
  CAPTION_MAX: 1000,
  REEL_CAPTION_MAX: 500,
  REEL_AUDIO_MAX: 60,
  REEL_MIN_DURATION: 3,
  REEL_MAX_DURATION: 180,
  STORY_CAPTION_MAX: 160,
  LOCATION_MAX: 80,
  COMMENT_MAX: 400,
  MESSAGE_MAX: 1000,
  GROUP_TITLE_MAX: 60,
  GROUP_MEMBERS_MAX: 20,
  CALL_PARTICIPANTS_MAX: 12,
  HASHTAGS_MAX: 10,
  HASHTAG_LEN_MAX: 40,
  IMAGE_URL_MAX: 500,
  DATA_URL_MAX: 600000,
} as const;

export const PATTERNS = {
  ID: /^[a-zA-Z0-9_-]+$/,
  USERNAME: /^[a-zA-Z0-9._-]+$/,
} as const;

export interface PublicProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  avatarColor: string;
  website: string;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
  isFeatured?: boolean;
}

export interface PostItem {
  id: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  authorAvatarColor: string;
  imageUrl: string;
  filter: PhotoFilter;
  caption: string;
  location: string;
  category: PostCategory;
  hashtags: string[];
  likesCount: number;
  commentsCount: number;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtMs: number;
  isFeatured?: boolean;
}

export interface CommentItem {
  id: string;
  postId: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  authorAvatarColor: string;
  text: string;
  createdAt?: unknown;
  createdAtMs: number;
  isFeatured?: boolean;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  authorAvatarColor: string;
  imageUrl: string;
  filter: PhotoFilter;
  caption: string;
  visibility: 'public';
  createdAt?: unknown;
  createdAtMs: number;
  isFeatured?: boolean;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  actorUsername: string;
  actorDisplayName: string;
  actorAvatarUrl: string;
  type: 'like' | 'comment' | 'follow';
  postId: string;
  preview: string;
  read: boolean;
  createdAt?: unknown;
  createdAtMs: number;
}

export type ConversationType = 'direct' | 'group';
export type CallMode = 'audio' | 'video';

export interface ConversationItem {
  id: string;
  type: ConversationType;
  title: string;
  createdBy: string;
  participantIds: string[];
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAt?: unknown;
  lastMessageAtMs: number;
  activeCallId: string;
  activeCallMode: 'none' | CallMode;
  activeCallBy: string;
  activeCallParticipantIds: string[];
  createdAt?: unknown;
}

export interface DirectMessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  createdAt?: unknown;
  createdAtMs: number;
}

export interface CallSessionItem {
  id: string;
  conversationId: string;
  mode: CallMode;
  status: 'active' | 'ended';
  startedBy: string;
  participantIds: string[];
  startedAtMs: number;
  updatedAtMs: number;
}

export interface CallSignalItem {
  id: string;
  fromUid: string;
  toUid: string;
  type: 'offer' | 'answer' | 'ice';
  payload: string;
  createdAtMs: number;
}

export interface ReelItem {
  id: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  authorAvatarColor: string;
  mediaType: ReelMediaType;
  mediaUrl: string;
  filter: PhotoFilter;
  motion: ReelMotion;
  audioTitle: string;
  caption: string;
  hashtags: string[];
  durationSec: number;
  likesCount: number;
  commentsCount: number;
  visibility: 'public';
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtMs: number;
  isFeatured?: boolean;
}

export interface ReelCommentItem {
  id: string;
  reelId: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  authorAvatarColor: string;
  text: string;
  createdAt?: unknown;
  createdAtMs: number;
  isFeatured?: boolean;
}
