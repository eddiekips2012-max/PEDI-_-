import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Phone, PhoneOff, Video } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CallModal } from './components/CallModal';
import { ConnectionsModal } from './components/ConnectionsModal';
import { CreateModal } from './components/CreateModal';
import { EditPostModal } from './components/EditPostModal';
import { EditProfileModal } from './components/EditProfileModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExploreView } from './components/ExploreView';
import { MessagesView } from './components/MessagesView';
import { NotificationsView } from './components/NotificationsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PostCard } from './components/PostCard';
import { PostDetailModal } from './components/PostDetailModal';
import { ProfileView } from './components/ProfileView';
import { ReelsView } from './components/ReelsView';
import { ShareToChatModal } from './components/ShareToChatModal';
import { Sidebar } from './components/Sidebar';
import { StoriesBar } from './components/StoriesBar';
import { StoryViewer } from './components/StoryViewer';
import { SuggestionsSidebar } from './components/SuggestionsSidebar';
import {
  FEATURED_COMMENTS,
  FEATURED_POSTS,
  FEATURED_PROFILES,
  FEATURED_REEL_COMMENTS,
  FEATURED_REELS,
  FEATURED_STORIES,
} from './data/featured';
import {
  auth,
  db,
  getAuthErrorMessage,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase';
import {
  addComment,
  addReelComment,
  createPost,
  createReel,
  createStory,
  deleteComment,
  deleteNotification,
  deletePost,
  deleteReel,
  deleteReelComment,
  deleteStory,
  ensureConversation,
  ensureUserProfile,
  fetchComments,
  fetchFeedPosts,
  fetchFollowingIds,
  fetchPublicProfiles,
  fetchReelComments,
  fetchReels,
  fetchSavedPostIds,
  fetchSavedReelIds,
  fetchStories,
  fetchUserLikedPostIds,
  fetchUserLikedReelIds,
  joinCallSession,
  mapConversationDoc,
  markNotificationsRead,
  sendDirectMessage,
  startCallSession,
  toggleFollowUser,
  togglePostLike,
  toggleReelLike,
  toggleSavedPost,
  toggleSavedReel,
  updatePost,
  updateUserProfile,
} from './services/firestoreService';
import type {
  CallMode,
  CommentItem,
  ConversationItem,
  NavTab,
  NotificationItem,
  PhotoFilter,
  PostCategory,
  PostItem,
  PublicProfile,
  ReelCommentItem,
  ReelItem,
  ReelMediaType,
  ReelMotion,
  StoryItem,
} from './types';
import { toMillis } from './utils/media';

const STORAGE_DARK_MODE = 'eddie_dark_mode';

function getScopedKey(scope: string, suffix: string): string {
  return `eddie:${scope}:${suffix}`;
}

function readJsonSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeJsonSet(key: string, values: Set<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(values)));
  } catch {
    // ignore storage errors
  }
}

function readFeaturedComments(scope: string): Record<string, CommentItem[]> {
  try {
    const raw = localStorage.getItem(getScopedKey(scope, 'featured_comments'));
    if (!raw) return FEATURED_COMMENTS;
    const parsed = JSON.parse(raw) as Record<string, CommentItem[]>;
    const merged: Record<string, CommentItem[]> = { ...FEATURED_COMMENTS };
    Object.keys(parsed).forEach((postId) => {
      if (Array.isArray(parsed[postId])) merged[postId] = parsed[postId];
    });
    return merged;
  } catch {
    return FEATURED_COMMENTS;
  }
}

function readFeaturedReelComments(scope: string): Record<string, ReelCommentItem[]> {
  try {
    const raw = localStorage.getItem(getScopedKey(scope, 'featured_reel_comments'));
    if (!raw) return FEATURED_REEL_COMMENTS;
    const parsed = JSON.parse(raw) as Record<string, ReelCommentItem[]>;
    const merged: Record<string, ReelCommentItem[]> = { ...FEATURED_REEL_COMMENTS };
    Object.keys(parsed).forEach((reelId) => {
      if (Array.isArray(parsed[reelId])) merged[reelId] = parsed[reelId];
    });
    return merged;
  } catch {
    return FEATURED_REEL_COMMENTS;
  }
}

interface ScopedLocalState {
  scope: string;
  featuredLikedIds: Set<string>;
  featuredSavedIds: Set<string>;
  featuredFollowingIds: Set<string>;
  featuredComments: Record<string, CommentItem[]>;
  featuredReelLikedIds: Set<string>;
  featuredReelSavedIds: Set<string>;
  featuredReelComments: Record<string, ReelCommentItem[]>;
  seenStoryIds: Set<string>;
  likedStoryIds: Set<string>;
}

function loadScopedLocalState(scope: string): ScopedLocalState {
  return {
    scope,
    featuredLikedIds: readJsonSet(getScopedKey(scope, 'featured_likes')),
    featuredSavedIds: readJsonSet(getScopedKey(scope, 'featured_saves')),
    featuredFollowingIds: readJsonSet(getScopedKey(scope, 'featured_follows')),
    featuredComments: readFeaturedComments(scope),
    featuredReelLikedIds: readJsonSet(getScopedKey(scope, 'featured_reel_likes')),
    featuredReelSavedIds: readJsonSet(getScopedKey(scope, 'featured_reel_saves')),
    featuredReelComments: readFeaturedReelComments(scope),
    seenStoryIds: readJsonSet(getScopedKey(scope, 'seen_stories')),
    likedStoryIds: readJsonSet(getScopedKey(scope, 'liked_stories')),
  };
}

function parseProfileErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error && /permission/i.test(parsed.error)) {
        return 'Permission denied while loading your account profile. Please retry or switch accounts.';
      }
      if (parsed.error && /offline|network/i.test(parsed.error)) {
        return 'Network issue while loading your profile. Check your connection and retry.';
      }
    } catch {
      if (/permission/i.test(error.message)) {
        return 'Permission denied while loading your account profile. Please retry or switch accounts.';
      }
    }
  }
  return 'Could not load your account profile right now. Please try again.';
}

function EddieApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [currentProfile, setCurrentProfile] = useState<PublicProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const authSeqRef = useRef(0);
  const prevUidRef = useRef<string | null>(null);
  const detailSeqRef = useRef(0);

  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    try {
      const param = new URLSearchParams(window.location.search).get('tab');
      if (
        param === 'home' ||
        param === 'explore' ||
        param === 'reels' ||
        param === 'notifications' ||
        param === 'messages' ||
        param === 'profile'
      ) {
        return param;
      }
    } catch {
      // ignore
    }
    return 'home';
  });
  const [feedFilter, setFeedFilter] = useState<'forYou' | 'following'>('forYou');
  const [viewingProfileUid, setViewingProfileUid] = useState<string | null>(null);
  const [initialConversationId, setInitialConversationId] = useState<string | null>(null);
  const [initialReelId, setInitialReelId] = useState<string | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_DARK_MODE) === 'true';
    } catch {
      return false;
    }
  });

  // Live Firestore collections
  const [remotePosts, setRemotePosts] = useState<PostItem[]>([]);
  const [remoteReels, setRemoteReels] = useState<ReelItem[]>([]);
  const [remoteProfiles, setRemoteProfiles] = useState<PublicProfile[]>([]);
  const [remoteStories, setRemoteStories] = useState<StoryItem[]>([]);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [activeCall, setActiveCall] = useState<{
    conversationId: string;
    callId: string;
    mode: CallMode;
  } | null>(null);
  const [dismissedCallIds, setDismissedCallIds] = useState<Set<string>>(new Set());

  // User interaction state (remote + local featured preview)
  const [remoteLikedIds, setRemoteLikedIds] = useState<Set<string>>(new Set());
  const [remoteSavedIds, setRemoteSavedIds] = useState<Set<string>>(new Set());
  const [remoteReelLikedIds, setRemoteReelLikedIds] = useState<Set<string>>(new Set());
  const [remoteReelSavedIds, setRemoteReelSavedIds] = useState<Set<string>>(new Set());
  const [remoteFollowingIds, setRemoteFollowingIds] = useState<Set<string>>(new Set());

  const accountScope = user?.uid || 'guest';
  const [scopedLocal, setScopedLocal] = useState<ScopedLocalState>(() =>
    loadScopedLocalState('guest'),
  );
  const {
    featuredLikedIds,
    featuredSavedIds,
    featuredFollowingIds,
    featuredComments,
    featuredReelLikedIds,
    featuredReelSavedIds,
    featuredReelComments,
    seenStoryIds,
    likedStoryIds,
  } = scopedLocal.scope === accountScope ? scopedLocal : loadScopedLocalState(accountScope);

  // Explore state
  const [searchQuery, setSearchQuery] = useState('');
  const [exploreMode, setExploreMode] = useState<'posts' | 'people'>('posts');
  const [selectedCategory, setSelectedCategory] = useState<'All' | PostCategory>('All');

  // Modals & viewers
  const [createMode, setCreateMode] = useState<'post' | 'story' | 'reel' | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [connectionsModal, setConnectionsModal] = useState<'Followers' | 'Following' | null>(null);
  const [storyViewerIndex, setStoryViewerIndex] = useState<number | null>(null);
  const [selectedPost, setSelectedPost] = useState<PostItem | null>(null);
  const [sharingPost, setSharingPost] = useState<PostItem | null>(null);
  const [selectedPostComments, setSelectedPostComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const handledDeepLinkRef = useRef(false);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_DARK_MODE, String(darkMode));
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Test Firestore connectivity on mount
  useEffect(() => {
    void testConnection();
  }, []);

  const clearAccountScopedUi = useCallback((resetTabOnSignOut: boolean) => {
    setRemoteLikedIds(new Set());
    setRemoteSavedIds(new Set());
    setRemoteReelLikedIds(new Set());
    setRemoteReelSavedIds(new Set());
    setRemoteFollowingIds(new Set());
    setConversations([]);
    setNotifications([]);
    setActiveCall(null);
    setDismissedCallIds(new Set());
    setInitialConversationId(null);
    setInitialReelId(null);
    setSelectedPost(null);
    setSharingPost(null);
    setSelectedPostComments([]);
    setEditingPost(null);
    setEditingProfile(false);
    setConnectionsModal(null);
    setCreateMode(null);
    setStoryViewerIndex(null);
    setViewingProfileUid(null);
    if (resetTabOnSignOut) {
      setActiveTab((prev) =>
        prev === 'messages' || prev === 'notifications' || prev === 'profile' ? 'home' : prev,
      );
    }
  }, []);

  const loadUserProfile = useCallback(async (targetUser: User, seq: number) => {
    setLoadingProfile(true);
    setProfileError(null);
    try {
      const prof = await ensureUserProfile(targetUser);
      if (seq !== authSeqRef.current) return;
      setCurrentProfile(prof);
      setProfileError(null);
      setRemoteProfiles((prev) => {
        const idx = prev.findIndex((p) => p.uid === prof.uid);
        if (idx === -1) return [prof, ...prev];
        const next = [...prev];
        next[idx] = prof;
        return next;
      });
    } catch (err) {
      if (seq !== authSeqRef.current) return;
      setCurrentProfile(null);
      setProfileError(parseProfileErrorMessage(err));
    } finally {
      if (seq === authSeqRef.current) setLoadingProfile(false);
    }
  }, []);

  const retryLoadProfile = useCallback(() => {
    if (!user) return;
    const seq = ++authSeqRef.current;
    void loadUserProfile(user, seq);
  }, [user, loadUserProfile]);

  // Sync per-account localStorage state atomically whenever accountScope changes
  useEffect(() => {
    setScopedLocal((prev) =>
      prev.scope === accountScope ? prev : loadScopedLocalState(accountScope),
    );
  }, [accountScope]);

  // Auth listener with strict per-account containment
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      const nextUid = nextUser?.uid || null;
      const didAccountChange = prevUidRef.current !== nextUid;
      prevUidRef.current = nextUid;
      const seq = ++authSeqRef.current;

      setUser(nextUser);
      if (didAccountChange) {
        clearAccountScopedUi(!nextUser);
        setCurrentProfile(null);
        setProfileError(null);
      }

      if (nextUser) {
        void loadUserProfile(nextUser, seq);
      } else {
        setCurrentProfile(null);
        setProfileError(null);
        setLoadingProfile(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [clearAccountScopedUi, loadUserProfile]);

  // Load public feed, profiles, and stories
  useEffect(() => {
    let active = true;
    setLoadingFeed(true);
    Promise.all([
      fetchFeedPosts(40).catch(() => [] as PostItem[]),
      fetchPublicProfiles(30).catch(() => [] as PublicProfile[]),
      fetchStories(24).catch(() => [] as StoryItem[]),
      fetchReels(30).catch(() => [] as ReelItem[]),
    ])
      .then(([postsData, profilesData, storiesData, reelsData]) => {
        if (!active) return;
        setRemotePosts(postsData);
        setRemoteProfiles(profilesData);
        setRemoteStories(storiesData);
        setRemoteReels(reelsData);
      })
      .finally(() => {
        if (active) setLoadingFeed(false);
      });
    return () => {
      active = false;
    };
  }, [user?.uid]);

  // Load signed-in user's saved, following, and liked IDs
  useEffect(() => {
    if (!authReady || !user) {
      setRemoteSavedIds(new Set());
      setRemoteReelSavedIds(new Set());
      setRemoteFollowingIds(new Set());
      return;
    }
    const activeUid = user.uid;
    let active = true;
    setRemoteSavedIds(new Set());
    setRemoteReelSavedIds(new Set());
    setRemoteFollowingIds(new Set());
    Promise.all([
      fetchSavedPostIds(activeUid).catch(() => new Set<string>()),
      fetchFollowingIds(activeUid).catch(() => new Set<string>()),
      fetchSavedReelIds(activeUid).catch(() => new Set<string>()),
    ]).then(([saved, following, savedReels]) => {
      if (!active || prevUidRef.current !== activeUid) return;
      setRemoteSavedIds(saved);
      setRemoteFollowingIds(following);
      setRemoteReelSavedIds(savedReels);
    });
    return () => {
      active = false;
    };
  }, [authReady, user?.uid]);

  useEffect(() => {
    if (!authReady || !user || remotePosts.length === 0) {
      setRemoteLikedIds(new Set());
      return;
    }
    const activeUid = user.uid;
    let active = true;
    fetchUserLikedPostIds(remotePosts, activeUid)
      .then((liked) => {
        if (active && prevUidRef.current === activeUid) setRemoteLikedIds(liked);
      })
      .catch(() => {
        if (active && prevUidRef.current === activeUid) setRemoteLikedIds(new Set());
      });
    return () => {
      active = false;
    };
  }, [authReady, user?.uid, remotePosts]);

  useEffect(() => {
    if (!authReady || !user || remoteReels.length === 0) {
      setRemoteReelLikedIds(new Set());
      return;
    }
    const activeUid = user.uid;
    let active = true;
    fetchUserLikedReelIds(remoteReels, activeUid)
      .then((liked) => {
        if (active && prevUidRef.current === activeUid) setRemoteReelLikedIds(liked);
      })
      .catch(() => {
        if (active && prevUidRef.current === activeUid) setRemoteReelLikedIds(new Set());
      });
    return () => {
      active = false;
    };
  }, [authReady, user?.uid, remoteReels]);

  // Live notifications listener for signed-in user
  useEffect(() => {
    if (!authReady || !user) return;
    const path = `users/${user.uid}/notifications`;
    const q = query(
      collection(db, path),
      where('recipientId', '==', user.uid),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: String(data.id || d.id),
              recipientId: String(data.recipientId || user.uid),
              actorId: String(data.actorId || ''),
              actorUsername: String(data.actorUsername || 'member'),
              actorDisplayName: String(data.actorDisplayName || 'Member'),
              actorAvatarUrl: String(data.actorAvatarUrl || ''),
              type: (data.type as NotificationItem['type']) || 'like',
              postId: String(data.postId || ''),
              preview: String(data.preview || ''),
              read: Boolean(data.read),
              createdAtMs: toMillis(data.createdAt),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setNotifications(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, path),
    );
    return unsub;
  }, [authReady, user]);

  // Single live conversations listener (powers Messages + global incoming call banner)
  useEffect(() => {
    if (!authReady || !user) {
      setConversations([]);
      return;
    }
    const q = query(
      collection(db, 'conversations'),
      where('participantIds', 'array-contains', user.uid),
      limit(40),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => mapConversationDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
        setConversations(items);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'conversations'),
    );
    return unsub;
  }, [authReady, user?.uid]);

  // Persist local preview states strictly under the active account scope
  const updateScopedLocal = useCallback(
    (updater: (current: ScopedLocalState) => ScopedLocalState) => {
      setScopedLocal((prev) => {
        const base = prev.scope === accountScope ? prev : loadScopedLocalState(accountScope);
        return updater(base);
      });
    },
    [accountScope],
  );

  const handleMarkStorySeen = useCallback(
    (storyId: string) => {
      updateScopedLocal((prev) => {
        if (prev.seenStoryIds.has(storyId)) return prev;
        const next = new Set(prev.seenStoryIds);
        next.add(storyId);
        writeJsonSet(getScopedKey(prev.scope, 'seen_stories'), next);
        return { ...prev, seenStoryIds: next };
      });
    },
    [updateScopedLocal],
  );

  const handleToggleLikeStory = (story: StoryItem) => {
    updateScopedLocal((prev) => {
      const next = new Set(prev.likedStoryIds);
      if (next.has(story.id)) next.delete(story.id);
      else next.add(story.id);
      writeJsonSet(getScopedKey(prev.scope, 'liked_stories'), next);
      return { ...prev, likedStoryIds: next };
    });
  };

  const handleReplyStory = async (story: StoryItem, text: string) => {
    if (!story.isFeatured && currentProfile && story.authorId !== currentProfile.uid) {
      const conv = await ensureConversation(currentProfile.uid, story.authorId);
      await sendDirectMessage(conv.id, currentProfile.uid, `Replied to story: ${text}`);
      showToast(`Sent reply to ${story.authorUsername}.`);
      return;
    }
    showToast(`Sent reply to ${story.authorUsername}.`);
  };

  const handleDeleteStory = async (story: StoryItem) => {
    if (story.isFeatured || !currentProfile || story.authorId !== currentProfile.uid) return;
    try {
      await deleteStory(story);
      setRemoteStories((prev) => prev.filter((s) => s.id !== story.id));
      showToast('Story deleted.');
    } catch {
      showToast('Could not delete story.');
    }
  };

  // Merged posts, profiles, and stories
  const allPosts = useMemo<PostItem[]>(() => {
    const adjustedFeatured = FEATURED_POSTS.map((p) => ({
      ...p,
      likesCount: p.likesCount + (featuredLikedIds.has(p.id) ? 1 : 0),
      commentsCount: (featuredComments[p.id] || FEATURED_COMMENTS[p.id] || []).length,
    }));
    return [...remotePosts, ...adjustedFeatured].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [remotePosts, featuredLikedIds, featuredComments]);

  const allProfiles = useMemo<PublicProfile[]>(() => {
    const merged = new Map<string, PublicProfile>();
    remoteProfiles.forEach((p) => merged.set(p.uid, p));
    if (currentProfile) merged.set(currentProfile.uid, currentProfile);
    FEATURED_PROFILES.forEach((p) => {
      merged.set(p.uid, {
        ...p,
        followersCount: p.followersCount + (featuredFollowingIds.has(p.uid) ? 1 : 0),
      });
    });
    return Array.from(merged.values());
  }, [remoteProfiles, currentProfile, featuredFollowingIds]);

  const allStories = useMemo<StoryItem[]>(() => {
    return [...remoteStories, ...FEATURED_STORIES];
  }, [remoteStories]);

  const allReels = useMemo<ReelItem[]>(() => {
    const adjustedFeatured = FEATURED_REELS.map((r) => ({
      ...r,
      likesCount: r.likesCount + (featuredReelLikedIds.has(r.id) ? 1 : 0),
      commentsCount: (featuredReelComments[r.id] || FEATURED_REEL_COMMENTS[r.id] || []).length,
    }));
    return [...remoteReels, ...adjustedFeatured].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [remoteReels, featuredReelLikedIds, featuredReelComments]);

  const combinedReelLikedIds = useMemo(() => {
    const s = new Set<string>();
    remoteReelLikedIds.forEach((id) => s.add(id));
    featuredReelLikedIds.forEach((id) => s.add(id));
    return s;
  }, [remoteReelLikedIds, featuredReelLikedIds]);

  const combinedReelSavedIds = useMemo(() => {
    const s = new Set<string>();
    remoteReelSavedIds.forEach((id) => s.add(id));
    featuredReelSavedIds.forEach((id) => s.add(id));
    return s;
  }, [remoteReelSavedIds, featuredReelSavedIds]);

  const combinedFollowingIds = useMemo(() => {
    const s = new Set<string>();
    remoteFollowingIds.forEach((id) => s.add(id));
    featuredFollowingIds.forEach((id) => s.add(id));
    return s;
  }, [remoteFollowingIds, featuredFollowingIds]);

  const combinedLikedIds = useMemo(() => {
    const s = new Set<string>();
    remoteLikedIds.forEach((id) => s.add(id));
    featuredLikedIds.forEach((id) => s.add(id));
    return s;
  }, [remoteLikedIds, featuredLikedIds]);

  const combinedSavedIds = useMemo(() => {
    const s = new Set<string>();
    remoteSavedIds.forEach((id) => s.add(id));
    featuredSavedIds.forEach((id) => s.add(id));
    return s;
  }, [remoteSavedIds, featuredSavedIds]);

  const feedPosts = useMemo(() => {
    if (feedFilter === 'forYou') return allPosts;
    return allPosts.filter(
      (p) =>
        combinedFollowingIds.has(p.authorId) ||
        (currentProfile && p.authorId === currentProfile.uid),
    );
  }, [allPosts, feedFilter, combinedFollowingIds, currentProfile]);

  const suggestedProfiles = useMemo(() => {
    return allProfiles.filter((p) => p.uid !== currentProfile?.uid);
  }, [allProfiles, currentProfile?.uid]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  // Handlers
  const ensureActiveAccount = (): PublicProfile | null => {
    if (!user || !currentProfile || currentProfile.uid !== user.uid) return null;
    return currentProfile;
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in to PEDI(^_^).');
    } catch (err) {
      showToast(getAuthErrorMessage(err));
    }
  };

  const handleSwitchAccount = async () => {
    const previousUid = user?.uid || null;
    try {
      const credential = await signInWithGoogle();
      const nextUid = credential.user?.uid || null;
      if (nextUid && previousUid && nextUid !== previousUid) {
        showToast('Switched account.');
      } else {
        showToast('Signed in to PEDI(^_^).');
      }
    } catch (err) {
      showToast(getAuthErrorMessage(err));
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    clearAccountScopedUi(true);
    setActiveTab('home');
    showToast('Signed out.');
  };

  const handleOpenCreate = (mode: 'post' | 'story' | 'reel' = 'post') => {
    if (user && !currentProfile && profileError) {
      showToast('Account profile failed to load. Tap Retry above.');
      return;
    }
    if (!ensureActiveAccount()) {
      showToast('Sign in with Google to share posts, stories, and reels.');
      void handleSignIn();
      return;
    }
    setCreateMode(mode);
  };

  const handleToggleLike = async (post: PostItem) => {
    if (post.isFeatured) {
      updateScopedLocal((prev) => {
        const next = new Set(prev.featuredLikedIds);
        if (next.has(post.id)) next.delete(post.id);
        else next.add(post.id);
        writeJsonSet(getScopedKey(prev.scope, 'featured_likes'), next);
        return { ...prev, featuredLikedIds: next };
      });
      return;
    }
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) {
      showToast('Sign in with Google to like community posts.');
      return;
    }
    const currentlyLiked = remoteLikedIds.has(post.id);
    setRemoteLikedIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(post.id);
      else next.add(post.id);
      return next;
    });
    setRemotePosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, likesCount: Math.max(0, p.likesCount + (currentlyLiked ? -1 : 1)) }
          : p,
      ),
    );
    setSelectedPost((prev) =>
      prev && prev.id === post.id
        ? { ...prev, likesCount: Math.max(0, prev.likesCount + (currentlyLiked ? -1 : 1)) }
        : prev,
    );

    try {
      await togglePostLike(post, activeProfile, currentlyLiked);
    } catch {
      setRemoteLikedIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
      setRemotePosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, likesCount: Math.max(0, p.likesCount + (currentlyLiked ? 1 : -1)) }
            : p,
        ),
      );
      showToast('Could not update like right now.');
    }
  };

  const handleToggleSave = async (post: PostItem) => {
    if (post.isFeatured) {
      updateScopedLocal((prev) => {
        const next = new Set(prev.featuredSavedIds);
        if (next.has(post.id)) {
          next.delete(post.id);
          showToast('Removed from saved.');
        } else {
          next.add(post.id);
          showToast('Saved to your collection.');
        }
        writeJsonSet(getScopedKey(prev.scope, 'featured_saves'), next);
        return { ...prev, featuredSavedIds: next };
      });
      return;
    }
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) {
      showToast('Sign in with Google to bookmark posts.');
      return;
    }
    const currentlySaved = remoteSavedIds.has(post.id);
    setRemoteSavedIds((prev) => {
      const next = new Set(prev);
      if (currentlySaved) next.delete(post.id);
      else next.add(post.id);
      return next;
    });
    try {
      await toggleSavedPost(activeProfile.uid, post.id, currentlySaved);
      showToast(currentlySaved ? 'Removed from saved.' : 'Saved to your collection.');
    } catch {
      showToast('Could not update bookmark.');
    }
  };

  const handleToggleFollow = async (target: PublicProfile) => {
    if (target.isFeatured) {
      updateScopedLocal((prev) => {
        const next = new Set(prev.featuredFollowingIds);
        if (next.has(target.uid)) next.delete(target.uid);
        else next.add(target.uid);
        writeJsonSet(getScopedKey(prev.scope, 'featured_follows'), next);
        return { ...prev, featuredFollowingIds: next };
      });
      return;
    }
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) {
      showToast('Sign in with Google to follow creators.');
      return;
    }
    if (target.uid === activeProfile.uid) return;
    const currentlyFollowing = remoteFollowingIds.has(target.uid);
    setRemoteFollowingIds((prev) => {
      const next = new Set(prev);
      if (currentlyFollowing) next.delete(target.uid);
      else next.add(target.uid);
      return next;
    });
    setCurrentProfile((prev) =>
      prev
        ? {
            ...prev,
            followingCount: Math.max(0, prev.followingCount + (currentlyFollowing ? -1 : 1)),
          }
        : prev,
    );
    setRemoteProfiles((prev) =>
      prev.map((p) =>
        p.uid === target.uid
          ? {
              ...p,
              followersCount: Math.max(0, p.followersCount + (currentlyFollowing ? -1 : 1)),
            }
          : p,
      ),
    );
    try {
      await toggleFollowUser(activeProfile, target, currentlyFollowing);
    } catch {
      showToast('Could not update follow status.');
    }
  };

  const handleOpenDetail = useCallback(
    async (post: PostItem) => {
      const seq = ++detailSeqRef.current;
      setSelectedPost(post);
      if (post.isFeatured) {
        setSelectedPostComments(featuredComments[post.id] || FEATURED_COMMENTS[post.id] || []);
        setLoadingComments(false);
        return;
      }
      setLoadingComments(true);
      try {
        const loaded = await fetchComments(post.id);
        if (seq === detailSeqRef.current) setSelectedPostComments(loaded);
      } catch {
        if (seq === detailSeqRef.current) setSelectedPostComments([]);
      } finally {
        if (seq === detailSeqRef.current) setLoadingComments(false);
      }
    },
    [featuredComments],
  );

  // Handle deep links (?post=<id>, ?reel=<id>, or ?user=<uid>) once initial feed is ready
  useEffect(() => {
    if (loadingFeed || handledDeepLinkRef.current) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const postId = params.get('post');
      const reelId = params.get('reel');
      const userUid = params.get('user');
      if (reelId) {
        const targetReel = allReels.find((r) => r.id === reelId);
        if (targetReel) {
          handledDeepLinkRef.current = true;
          setInitialReelId(targetReel.id);
          setActiveTab('reels');
        }
      } else if (postId) {
        const target = allPosts.find((p) => p.id === postId);
        if (target) {
          handledDeepLinkRef.current = true;
          void handleOpenDetail(target);
        }
      } else if (userUid) {
        const targetProfile = allProfiles.find((p) => p.uid === userUid);
        if (targetProfile) {
          handledDeepLinkRef.current = true;
          setViewingProfileUid(targetProfile.uid);
          setActiveTab('profile');
        }
      } else {
        handledDeepLinkRef.current = true;
      }
    } catch {
      handledDeepLinkRef.current = true;
    }
  }, [loadingFeed, allPosts, allReels, allProfiles, handleOpenDetail]);

  // Global '/' keyboard shortcut to jump straight to Explore search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (
        createMode ||
        editingPost ||
        editingProfile ||
        connectionsModal ||
        storyViewerIndex !== null ||
        selectedPost ||
        sharingPost ||
        activeCall
      ) {
        return;
      }
      e.preventDefault();
      setActiveTab('explore');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    createMode,
    editingPost,
    editingProfile,
    connectionsModal,
    storyViewerIndex,
    selectedPost,
    sharingPost,
    activeCall,
  ]);

  const handleAddComment = async (post: PostItem, text: string) => {
    if (post.isFeatured) {
      const activeProfile = ensureActiveAccount();
      const newComment: CommentItem = {
        id: `fc_local_${Date.now()}`,
        postId: post.id,
        authorId: activeProfile?.uid || 'guest_local',
        authorUsername: activeProfile?.username || 'you',
        authorDisplayName: activeProfile?.displayName || 'You',
        authorAvatarUrl: activeProfile?.avatarUrl || '',
        authorAvatarColor: activeProfile?.avatarColor || '#0F172A',
        text,
        createdAtMs: Date.now(),
        isFeatured: true,
      };
      updateScopedLocal((prev) => {
        const nextList = [
          ...(prev.featuredComments[post.id] || FEATURED_COMMENTS[post.id] || []),
          newComment,
        ];
        const nextMap = { ...prev.featuredComments, [post.id]: nextList };
        try {
          localStorage.setItem(
            getScopedKey(prev.scope, 'featured_comments'),
            JSON.stringify(nextMap),
          );
        } catch {
          // ignore
        }
        return { ...prev, featuredComments: nextMap };
      });
      if (selectedPost?.id === post.id) {
        setSelectedPostComments((prev) => [...prev, newComment]);
      }
      showToast('Comment posted.');
      return;
    }
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) {
      showToast('Sign in with Google to comment on posts.');
      return;
    }
    const created = await addComment(post, activeProfile, text);
    setRemotePosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, commentsCount: p.commentsCount + 1 } : p)),
    );
    if (selectedPost?.id === post.id) {
      setSelectedPostComments((prev) => [...prev, created]);
      setSelectedPost((prev) =>
        prev ? { ...prev, commentsCount: prev.commentsCount + 1 } : prev,
      );
    }
    showToast('Comment posted.');
  };

  const handleDeleteComment = async (post: PostItem, comment: CommentItem) => {
    if (comment.isFeatured) return;
    const activeProfile = ensureActiveAccount();
    if (!activeProfile || comment.authorId !== activeProfile.uid) return;
    try {
      await deleteComment(post.id, comment.id);
      setSelectedPostComments((prev) => prev.filter((c) => c.id !== comment.id));
      setRemotePosts((prev) =>
        prev.map((p) =>
          p.id === post.id ? { ...p, commentsCount: Math.max(0, p.commentsCount - 1) } : p,
        ),
      );
      showToast('Comment deleted.');
    } catch {
      showToast('Could not delete comment.');
    }
  };

  const handleCreatePost = async (params: {
    imageSource: string;
    filter: PhotoFilter;
    caption: string;
    location: string;
    category: PostCategory;
  }) => {
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) throw new Error('Sign in to publish.');
    const created = await createPost({ profile: activeProfile, ...params });
    setRemotePosts((prev) => [created, ...prev]);
    setCurrentProfile((prev) =>
      prev && prev.uid === activeProfile.uid ? { ...prev, postsCount: prev.postsCount + 1 } : prev,
    );
    setActiveTab('home');
    setFeedFilter('forYou');
    showToast('Post published.');
  };

  const handleSaveEditedPost = async (
    post: PostItem,
    updates: {
      caption: string;
      location: string;
      category: PostCategory;
      filter: PhotoFilter;
    },
  ) => {
    const activeProfile = ensureActiveAccount();
    if (!activeProfile || post.isFeatured || post.authorId !== activeProfile.uid) {
      throw new Error('You can only edit your own posts.');
    }
    const saved = await updatePost(post.id, updates);
    setRemotePosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, ...saved } : p)),
    );
    setSelectedPost((prev) =>
      prev && prev.id === post.id ? { ...prev, ...saved } : prev,
    );
    showToast('Post updated.');
  };

  const handleCreateStory = async (params: {
    imageSource: string;
    filter: PhotoFilter;
    caption: string;
  }) => {
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) throw new Error('Sign in to share a story.');
    const created = await createStory({ profile: activeProfile, ...params });
    setRemoteStories((prev) => [created, ...prev]);
    showToast('Story shared.');
  };

  const handleCreateReel = async (params: {
    mediaType: ReelMediaType;
    mediaSource: string;
    filter: PhotoFilter;
    motion: ReelMotion;
    audioTitle: string;
    caption: string;
    durationSec: number;
  }) => {
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) throw new Error('Sign in to share a reel.');
    const created = await createReel({ profile: activeProfile, ...params });
    setRemoteReels((prev) => [created, ...prev]);
    setInitialReelId(created.id);
    setActiveTab('reels');
    showToast('Reel published.');
  };

  const handleToggleReelLike = async (reel: ReelItem) => {
    if (reel.isFeatured) {
      updateScopedLocal((prev) => {
        const next = new Set(prev.featuredReelLikedIds);
        if (next.has(reel.id)) next.delete(reel.id);
        else next.add(reel.id);
        writeJsonSet(getScopedKey(prev.scope, 'featured_reel_likes'), next);
        return { ...prev, featuredReelLikedIds: next };
      });
      return;
    }
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) {
      showToast('Sign in with Google to like community reels.');
      return;
    }
    const currentlyLiked = remoteReelLikedIds.has(reel.id);
    setRemoteReelLikedIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(reel.id);
      else next.add(reel.id);
      return next;
    });
    setRemoteReels((prev) =>
      prev.map((r) =>
        r.id === reel.id
          ? { ...r, likesCount: Math.max(0, r.likesCount + (currentlyLiked ? -1 : 1)) }
          : r,
      ),
    );
    try {
      await toggleReelLike(reel, activeProfile, currentlyLiked);
    } catch {
      setRemoteReelLikedIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.add(reel.id);
        else next.delete(reel.id);
        return next;
      });
      setRemoteReels((prev) =>
        prev.map((r) =>
          r.id === reel.id
            ? { ...r, likesCount: Math.max(0, r.likesCount + (currentlyLiked ? 1 : -1)) }
            : r,
        ),
      );
      showToast('Could not update like right now.');
    }
  };

  const handleToggleReelSave = async (reel: ReelItem) => {
    if (reel.isFeatured) {
      updateScopedLocal((prev) => {
        const next = new Set(prev.featuredReelSavedIds);
        if (next.has(reel.id)) {
          next.delete(reel.id);
          showToast('Removed reel from saved.');
        } else {
          next.add(reel.id);
          showToast('Reel saved.');
        }
        writeJsonSet(getScopedKey(prev.scope, 'featured_reel_saves'), next);
        return { ...prev, featuredReelSavedIds: next };
      });
      return;
    }
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) {
      showToast('Sign in with Google to save reels.');
      return;
    }
    const currentlySaved = remoteReelSavedIds.has(reel.id);
    setRemoteReelSavedIds((prev) => {
      const next = new Set(prev);
      if (currentlySaved) next.delete(reel.id);
      else next.add(reel.id);
      return next;
    });
    try {
      await toggleSavedReel(activeProfile.uid, reel.id, currentlySaved);
      showToast(currentlySaved ? 'Removed reel from saved.' : 'Reel saved.');
    } catch {
      showToast('Could not update bookmark.');
    }
  };

  const handleShareReel = (reel: ReelItem) => {
    const shareUrl = `${window.location.origin}?reel=${encodeURIComponent(reel.id)}`;
    navigator.clipboard
      ?.writeText(shareUrl)
      .then(() => showToast('Reel link copied to clipboard.'))
      .catch(() => showToast('Reel link ready to share.'));
  };

  const handleDeleteReel = async (reel: ReelItem) => {
    const activeProfile = ensureActiveAccount();
    if (!activeProfile || reel.isFeatured || reel.authorId !== activeProfile.uid) return;
    try {
      await deleteReel(reel);
      setRemoteReels((prev) => prev.filter((r) => r.id !== reel.id));
      showToast('Reel deleted.');
    } catch {
      showToast('Could not delete reel.');
    }
  };

  const handleLoadReelComments = async (reel: ReelItem): Promise<ReelCommentItem[]> => {
    if (reel.isFeatured) {
      return featuredReelComments[reel.id] || FEATURED_REEL_COMMENTS[reel.id] || [];
    }
    try {
      return await fetchReelComments(reel.id);
    } catch {
      return [];
    }
  };

  const handleAddReelComment = async (
    reel: ReelItem,
    text: string,
  ): Promise<ReelCommentItem | null> => {
    if (reel.isFeatured) {
      const activeProfile = ensureActiveAccount();
      const newComment: ReelCommentItem = {
        id: `frc_local_${Date.now()}`,
        reelId: reel.id,
        authorId: activeProfile?.uid || 'guest_local',
        authorUsername: activeProfile?.username || 'you',
        authorDisplayName: activeProfile?.displayName || 'You',
        authorAvatarUrl: activeProfile?.avatarUrl || '',
        authorAvatarColor: activeProfile?.avatarColor || '#0F172A',
        text,
        createdAtMs: Date.now(),
        isFeatured: true,
      };
      updateScopedLocal((prev) => {
        const nextList = [
          ...(prev.featuredReelComments[reel.id] || FEATURED_REEL_COMMENTS[reel.id] || []),
          newComment,
        ];
        const nextMap = { ...prev.featuredReelComments, [reel.id]: nextList };
        try {
          localStorage.setItem(getScopedKey(prev.scope, 'featured_reel_comments'), JSON.stringify(nextMap));
        } catch {
          // ignore
        }
        return { ...prev, featuredReelComments: nextMap };
      });
      return newComment;
    }
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) {
      showToast('Sign in with Google to comment on reels.');
      return null;
    }
    try {
      const created = await addReelComment(reel, activeProfile, text);
      setRemoteReels((prev) =>
        prev.map((r) => (r.id === reel.id ? { ...r, commentsCount: r.commentsCount + 1 } : r)),
      );
      return created;
    } catch {
      showToast('Could not post comment.');
      return null;
    }
  };

  const handleDeleteReelComment = async (reel: ReelItem, commentId: string) => {
    if (reel.isFeatured || !currentProfile) return;
    try {
      await deleteReelComment(reel.id, commentId);
      setRemoteReels((prev) =>
        prev.map((r) =>
          r.id === reel.id ? { ...r, commentsCount: Math.max(0, r.commentsCount - 1) } : r,
        ),
      );
    } catch {
      showToast('Could not delete comment.');
    }
  };

  const handleDeletePost = async (post: PostItem) => {
    const activeProfile = ensureActiveAccount();
    if (!activeProfile || post.isFeatured || post.authorId !== activeProfile.uid) return;
    try {
      await deletePost(post, activeProfile.uid);
      setRemotePosts((prev) => prev.filter((p) => p.id !== post.id));
      setCurrentProfile((prev) =>
        prev && prev.uid === activeProfile.uid
          ? { ...prev, postsCount: Math.max(0, prev.postsCount - 1) }
          : prev,
      );
      if (selectedPost?.id === post.id) setSelectedPost(null);
      showToast('Post deleted.');
    } catch {
      showToast('Could not delete post.');
    }
  };

  const handleSharePost = (post: PostItem) => {
    setSharingPost(post);
  };

  const handleCopyPostLink = (post: PostItem) => {
    const shareUrl = `${window.location.origin}?post=${encodeURIComponent(post.id)}`;
    navigator.clipboard
      ?.writeText(shareUrl)
      .then(() => showToast('Post link copied to clipboard.'))
      .catch(() => showToast('Link ready to share.'));
  };

  const handleSendPostToConversation = async (conversationId: string, post: PostItem) => {
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) {
      showToast('Sign in with Google to share posts to chat.');
      return;
    }
    try {
      await sendDirectMessage(conversationId, activeProfile.uid, `postshare://${post.id}`);
      showToast('Sent to chat.');
    } catch {
      showToast('Could not send post to chat.');
      throw new Error('Failed to send post.');
    }
  };

  const handleShareProfile = (profile: PublicProfile) => {
    const shareUrl = `${window.location.origin}?user=${encodeURIComponent(profile.uid)}`;
    navigator.clipboard
      ?.writeText(shareUrl)
      .then(() => showToast('Profile link copied.'))
      .catch(() => showToast('Profile link ready to share.'));
  };

  const handleSaveProfile = async (updates: {
    username: string;
    displayName: string;
    bio: string;
    website: string;
    avatarUrl: string;
  }) => {
    if (!currentProfile) return;
    await updateUserProfile(currentProfile.uid, updates);
    setCurrentProfile((prev) => (prev ? { ...prev, ...updates } : prev));
    setRemoteProfiles((prev) =>
      prev.map((p) => (p.uid === currentProfile.uid ? { ...p, ...updates } : p)),
    );
    showToast('Profile updated.');
  };

  const handleOpenProfile = (uid: string) => {
    setViewingProfileUid(uid);
    setActiveTab('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTab = (tab: NavTab) => {
    if (tab === 'profile') setViewingProfileUid(currentProfile?.uid || null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMessageUser = async (peer: PublicProfile) => {
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) {
      showToast('Sign in with Google to send direct messages.');
      return;
    }
    const conv = await ensureConversation(activeProfile.uid, peer.uid);
    setInitialConversationId(conv.id);
    setActiveTab('messages');
  };

  const handleStartCall = async (conversation: ConversationItem, mode: CallMode) => {
    const activeProfile = ensureActiveAccount();
    if (!activeProfile) {
      showToast('Sign in with Google to start a call.');
      return;
    }
    try {
      const callId = await startCallSession(conversation.id, activeProfile.uid, mode);
      setActiveCall({ conversationId: conversation.id, callId, mode });
    } catch {
      showToast('Could not start call right now.');
    }
  };

  const handleJoinCall = async (conversation: ConversationItem) => {
    const activeProfile = ensureActiveAccount();
    if (!activeProfile || !conversation.activeCallId || conversation.activeCallMode === 'none') {
      return;
    }
    try {
      await joinCallSession(conversation.id, conversation.activeCallId, activeProfile.uid);
      setActiveCall({
        conversationId: conversation.id,
        callId: conversation.activeCallId,
        mode: conversation.activeCallMode,
      });
    } catch {
      showToast('Could not join call right now.');
    }
  };

  const incomingCallConv = useMemo(() => {
    if (!currentProfile || activeCall) return null;
    return (
      conversations.find(
        (c) =>
          Boolean(c.activeCallId) &&
          c.activeCallMode !== 'none' &&
          c.activeCallBy !== currentProfile.uid &&
          !c.activeCallParticipantIds.includes(currentProfile.uid) &&
          !dismissedCallIds.has(c.activeCallId),
      ) || null
    );
  }, [conversations, currentProfile, activeCall, dismissedCallIds]);

  const activeCallConversation = activeCall
    ? conversations.find((c) => c.id === activeCall.conversationId) || null
    : null;

  const handleHashtagClick = (tag: string) => {
    setExploreMode('posts');
    setSearchQuery(`#${tag}`);
    setSelectedCategory('All');
    setActiveTab('explore');
  };

  const handleSeeAllPeople = () => {
    setExploreMode('people');
    setSearchQuery('');
    setActiveTab('explore');
  };

  const handleMarkAllRead = async () => {
    if (!currentProfile) return;
    await markNotificationsRead(currentProfile.uid, notifications);
  };

  const handleDeleteNotification = async (notifId: string) => {
    if (!currentProfile) return;
    setNotifications((prev) => prev.filter((n) => n.id !== notifId));
    try {
      await deleteNotification(currentProfile.uid, notifId);
    } catch {
      showToast('Could not dismiss notification.');
    }
  };

  // Profile view derived data
  const profileToView = useMemo(() => {
    const targetUid = viewingProfileUid || currentProfile?.uid;
    if (!targetUid) return null;
    return allProfiles.find((p) => p.uid === targetUid) || currentProfile;
  }, [viewingProfileUid, currentProfile, allProfiles]);

  const profilePosts = useMemo(
    () => (profileToView ? allPosts.filter((p) => p.authorId === profileToView.uid) : []),
    [allPosts, profileToView],
  );

  const savedPosts = useMemo(
    () => allPosts.filter((p) => combinedSavedIds.has(p.id)),
    [allPosts, combinedSavedIds],
  );

  const likedPosts = useMemo(
    () => allPosts.filter((p) => combinedLikedIds.has(p.id)),
    [allPosts, combinedLikedIds],
  );

  const isOwnViewedProfile = Boolean(
    currentProfile && profileToView && currentProfile.uid === profileToView.uid,
  );

  const connectionProfiles = useMemo(() => {
    if (!connectionsModal) return [];
    if (connectionsModal === 'Following') {
      return isOwnViewedProfile ? allProfiles.filter((p) => combinedFollowingIds.has(p.uid)) : [];
    }
    return [];
  }, [connectionsModal, isOwnViewedProfile, allProfiles, combinedFollowingIds]);

  const connectionsEmptyMessage = useMemo(() => {
    if (connectionsModal === 'Following') {
      return isOwnViewedProfile
        ? 'You are not following anyone yet.'
        : 'Following lists are private to each account.';
    }
    if (connectionsModal === 'Followers') {
      return 'Individual follower lists are kept private on PEDI(^_^).';
    }
    return undefined;
  }, [connectionsModal, isOwnViewedProfile]);

  const activeModalPost = selectedPost
    ? allPosts.find((p) => p.id === selectedPost.id) || selectedPost
    : null;

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#0A0A0B] text-zinc-900 dark:text-zinc-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenCreate={() => handleOpenCreate('post')}
        onSignIn={handleSignIn}
        onSwitchAccount={handleSwitchAccount}
        onSignOut={handleSignOut}
        profile={currentProfile}
        authEmail={user?.email || null}
        unreadCount={unreadCount}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />

      <main
        className={
          activeTab === 'reels'
            ? 'md:pl-[76px] lg:pl-[236px] pb-[56px] md:pb-0 pt-0 px-0'
            : 'md:pl-[76px] lg:pl-[236px] pb-20 md:pb-12 pt-5 md:pt-8 px-3 sm:px-6 lg:px-8'
        }
      >
        {user && !currentProfile && profileError && (
          <div className="max-w-[600px] mx-auto mb-5 p-4 rounded-2xl border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/90 dark:bg-amber-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                Could not finish loading {user.email || 'your account'}
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-200/90 mt-0.5">{profileError}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={loadingProfile}
                onClick={retryLoadProfile}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 disabled:opacity-50 cursor-pointer"
              >
                {loadingProfile ? 'Retrying...' : 'Retry'}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-400/80 dark:border-amber-700 text-amber-950 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        )}
        {activeTab === 'home' && (
          <div className="max-w-[1000px] mx-auto flex justify-center gap-10 xl:gap-12">
            {/* Primary Feed Column */}
            <div className="w-full max-w-[600px] min-w-0">
              <StoriesBar
                stories={allStories}
                seenStoryIds={seenStoryIds}
                currentProfile={currentProfile}
                onOpenStory={(idx) => setStoryViewerIndex(idx)}
                onAddStory={() => handleOpenCreate('story')}
              />

              {/* Feed Filter Switch */}
              <div className="flex items-center justify-between mb-4 px-1">
                <div className="flex items-center gap-1 p-1 bg-zinc-200/60 dark:bg-zinc-900 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setFeedFilter('forYou')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      feedFilter === 'forYou'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    For you
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeedFilter('following')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      feedFilter === 'following'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    Following
                  </button>
                </div>

                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {feedPosts.length} {feedPosts.length === 1 ? 'post' : 'posts'}
                </span>
              </div>

              {loadingFeed && allPosts.length === 0 ? (
                <div className="space-y-6">
                  {[0, 1].map((key) => (
                    <div
                      key={key}
                      className="bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden animate-pulse"
                    >
                      <div className="flex items-center gap-3 px-4 py-3">
                        <div className="w-9 h-9 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                        <div className="space-y-1.5">
                          <div className="w-28 h-3 rounded bg-zinc-200 dark:bg-zinc-800" />
                          <div className="w-20 h-2.5 rounded bg-zinc-100 dark:bg-zinc-900" />
                        </div>
                      </div>
                      <div className="aspect-square bg-zinc-200/80 dark:bg-zinc-800/80" />
                    </div>
                  ))}
                </div>
              ) : feedPosts.length === 0 ? (
                <div className="py-16 px-6 text-center bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
                    No posts in Following yet
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
                    Follow a few photographers from For You or Explore to build your personal feed.
                  </p>
                  <button
                    type="button"
                    onClick={() => setFeedFilter('forYou')}
                    className="px-4 py-2 text-xs font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-lg cursor-pointer"
                  >
                    Browse For you
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {feedPosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      isLiked={combinedLikedIds.has(post.id)}
                      isSaved={combinedSavedIds.has(post.id)}
                      isOwner={
                        Boolean(currentProfile) &&
                        !post.isFeatured &&
                        post.authorId === currentProfile?.uid
                      }
                      onToggleLike={handleToggleLike}
                      onToggleSave={handleToggleSave}
                      onOpenDetail={handleOpenDetail}
                      onOpenProfile={handleOpenProfile}
                      onAddComment={handleAddComment}
                      onEditPost={(p) => setEditingPost(p)}
                      onDeletePost={handleDeletePost}
                      onSharePost={handleSharePost}
                      onHashtagClick={handleHashtagClick}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Right Suggestions Rail (xl+) */}
            <SuggestionsSidebar
              currentProfile={currentProfile}
              suggestedProfiles={suggestedProfiles}
              followingIds={combinedFollowingIds}
              onToggleFollow={handleToggleFollow}
              onOpenProfile={handleOpenProfile}
              onSignIn={handleSignIn}
              onOpenCreate={() => handleOpenCreate('post')}
              onSeeAllPeople={handleSeeAllPeople}
            />
          </div>
        )}

        {activeTab === 'explore' && (
          <ExploreView
            posts={allPosts}
            profiles={allProfiles}
            currentUid={currentProfile?.uid || null}
            followingIds={combinedFollowingIds}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            exploreMode={exploreMode}
            onExploreModeChange={setExploreMode}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onOpenDetail={handleOpenDetail}
            onOpenProfile={handleOpenProfile}
            onToggleFollow={handleToggleFollow}
          />
        )}

        {activeTab === 'reels' && (
          <ReelsView
            reels={allReels}
            loading={loadingFeed}
            currentProfile={currentProfile}
            profiles={allProfiles}
            likedReelIds={combinedReelLikedIds}
            savedReelIds={combinedReelSavedIds}
            followingIds={combinedFollowingIds}
            initialReelId={initialReelId}
            onInitialReelConsumed={() => setInitialReelId(null)}
            onToggleLike={handleToggleReelLike}
            onToggleSave={handleToggleReelSave}
            onToggleFollow={handleToggleFollow}
            onShareReel={handleShareReel}
            onDeleteReel={handleDeleteReel}
            onOpenProfile={handleOpenProfile}
            onHashtagClick={handleHashtagClick}
            onOpenCreateReel={() => handleOpenCreate('reel')}
            onLoadComments={handleLoadReelComments}
            onAddComment={handleAddReelComment}
            onDeleteComment={handleDeleteReelComment}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationsView
            signedIn={Boolean(currentProfile)}
            notifications={notifications}
            posts={allPosts}
            onMarkAllRead={handleMarkAllRead}
            onDeleteNotification={handleDeleteNotification}
            onOpenActor={handleOpenProfile}
            onOpenPost={(postId) => {
              const target = allPosts.find((p) => p.id === postId);
              if (target) {
                void handleOpenDetail(target);
                return;
              }
              const targetReel = allReels.find((r) => r.id === postId);
              if (targetReel) {
                setInitialReelId(targetReel.id);
                setActiveTab('reels');
              }
            }}
            onSignIn={handleSignIn}
          />
        )}

        {activeTab === 'messages' && (
          <MessagesView
            key={currentProfile?.uid || 'guest'}
            currentProfile={currentProfile}
            profiles={allProfiles}
            conversations={conversations}
            posts={allPosts}
            initialConversationId={initialConversationId}
            onOpenProfile={handleOpenProfile}
            onOpenPost={(postId) => {
              const target = allPosts.find((p) => p.id === postId);
              if (target) void handleOpenDetail(target);
            }}
            onSignIn={handleSignIn}
            onStartCall={handleStartCall}
            onJoinCall={handleJoinCall}
            onNotify={showToast}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profile={profileToView}
            isOwnProfile={isOwnViewedProfile}
            isFollowing={profileToView ? combinedFollowingIds.has(profileToView.uid) : false}
            posts={profilePosts}
            savedPosts={savedPosts}
            likedPosts={likedPosts}
            onEditProfile={() => setEditingProfile(true)}
            onToggleFollow={handleToggleFollow}
            onMessageUser={handleMessageUser}
            onShareProfile={handleShareProfile}
            onOpenConnections={(kind) => setConnectionsModal(kind)}
            onOpenDetail={handleOpenDetail}
            onOpenCreate={() => handleOpenCreate('post')}
            onSignIn={handleSignIn}
            onSwitchAccount={handleSwitchAccount}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      {/* Modals & Viewers */}
      {createMode && (
        <CreateModal
          initialMode={createMode}
          onClose={() => setCreateMode(null)}
          onCreatePost={handleCreatePost}
          onCreateStory={handleCreateStory}
          onCreateReel={handleCreateReel}
        />
      )}

      {editingPost && (
        <EditPostModal
          post={editingPost}
          onClose={() => setEditingPost(null)}
          onSave={handleSaveEditedPost}
        />
      )}

      {editingProfile && currentProfile && (
        <EditProfileModal
          profile={currentProfile}
          onClose={() => setEditingProfile(false)}
          onSave={handleSaveProfile}
        />
      )}

      {connectionsModal && (
        <ConnectionsModal
          title={connectionsModal}
          profiles={connectionProfiles}
          currentUid={currentProfile?.uid || null}
          followingIds={combinedFollowingIds}
          onToggleFollow={handleToggleFollow}
          onOpenProfile={handleOpenProfile}
          onClose={() => setConnectionsModal(null)}
          emptyMessage={connectionsEmptyMessage}
        />
      )}

      {storyViewerIndex !== null && (
        <StoryViewer
          stories={allStories}
          initialIndex={storyViewerIndex}
          currentUid={currentProfile?.uid || null}
          likedStoryIds={likedStoryIds}
          onToggleLikeStory={handleToggleLikeStory}
          onReplyStory={handleReplyStory}
          onDeleteStory={handleDeleteStory}
          onClose={() => setStoryViewerIndex(null)}
          onMarkSeen={handleMarkStorySeen}
        />
      )}

      {activeModalPost && (
        <PostDetailModal
          post={activeModalPost}
          comments={selectedPostComments}
          loadingComments={loadingComments}
          isLiked={combinedLikedIds.has(activeModalPost.id)}
          isSaved={combinedSavedIds.has(activeModalPost.id)}
          currentUid={currentProfile?.uid || null}
          onClose={() => setSelectedPost(null)}
          onToggleLike={handleToggleLike}
          onToggleSave={handleToggleSave}
          onAddComment={handleAddComment}
          onDeleteComment={handleDeleteComment}
          onEditPost={(p) => setEditingPost(p)}
          onDeletePost={handleDeletePost}
          onSharePost={handleSharePost}
          onOpenProfile={handleOpenProfile}
        />
      )}

      {sharingPost && (
        <ShareToChatModal
          post={sharingPost}
          conversations={conversations}
          profiles={allProfiles}
          currentUid={currentProfile?.uid || null}
          onSendToConversation={handleSendPostToConversation}
          onCopyLink={handleCopyPostLink}
          onClose={() => setSharingPost(null)}
        />
      )}

      {/* Incoming Call Floating Banner */}
      {incomingCallConv && (
        <div
          role="alert"
          className="fixed top-4 right-4 left-4 sm:left-auto sm:w-80 z-50 rounded-2xl bg-zinc-900 dark:bg-zinc-950 border border-zinc-700 text-white p-4 shadow-2xl flex items-center justify-between gap-3 animate-modal-in"
        >
          <div className="min-w-0 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-600/25 text-emerald-400 flex items-center justify-center shrink-0 animate-pulse">
              {incomingCallConv.activeCallMode === 'video' ? (
                <Video className="w-5 h-5" />
              ) : (
                <Phone className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">
                {incomingCallConv.type === 'group'
                  ? incomingCallConv.title || 'Group call'
                  : allProfiles.find((p) => p.uid === incomingCallConv.activeCallBy)?.username ||
                    'Incoming call'}
              </p>
              <p className="text-[11px] text-zinc-400 truncate">
                Incoming {incomingCallConv.activeCallMode} call
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setDismissedCallIds((prev) => new Set(prev).add(incomingCallConv.activeCallId))
              }
              aria-label="Decline call"
              className="w-9 h-9 rounded-full bg-rose-600/20 hover:bg-rose-600/35 text-rose-400 flex items-center justify-center cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleJoinCall(incomingCallConv)}
              className="px-3.5 h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              Join
            </button>
          </div>
        </div>
      )}

      {/* Active WebRTC Voice / Video Call Room */}
      {activeCall && currentProfile && activeCallConversation && (
        <CallModal
          conversation={activeCallConversation}
          callId={activeCall.callId}
          mode={activeCall.mode}
          currentProfile={currentProfile}
          profiles={allProfiles}
          onClose={() => setActiveCall(null)}
          onNotify={showToast}
        />
      )}

      <OfflineIndicator />

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold shadow-lg whitespace-nowrap animate-modal-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EddieApp />
    </ErrorBoundary>
  );
}
