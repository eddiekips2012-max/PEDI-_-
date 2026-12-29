import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  LIMITS,
  type CommentItem,
  type ConversationItem,
  type DirectMessageItem,
  type NotificationItem,
  type PhotoFilter,
  type PostCategory,
  type PostItem,
  type PublicProfile,
  type ReelCommentItem,
  type ReelItem,
  type ReelMediaType,
  type ReelMotion,
  type StoryItem,
} from '../types';
import {
  extractHashtags,
  generateId,
  getConversationId,
  normalizeUsername,
  toMillis,
} from '../utils/media';

const AVATAR_PALETTE = ['#1E293B', '#334155', '#7C2D12', '#3F3F46', '#1E3A5F', '#4A1D3D'];

function pickAvatarColor(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i += 1) hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

// Client-side cache for separated postMedia uploads so repeated renders avoid extra reads.
const mediaCache = new Map<string, string>();

export async function resolveMediaUrl(imageUrl: string): Promise<string> {
  if (!imageUrl.startsWith('postmedia://')) return imageUrl;
  const mediaId = imageUrl.slice('postmedia://'.length);
  const cached = mediaCache.get(mediaId);
  if (cached) return cached;

  const path = `postMedia/${mediaId}`;
  try {
    const snap = await getDoc(doc(db, 'postMedia', mediaId));
    if (snap.exists()) {
      const dataUrl = String(snap.data().dataUrl || '');
      if (dataUrl) {
        mediaCache.set(mediaId, dataUrl);
        return dataUrl;
      }
    }
    return '';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureUserProfile(user: User): Promise<PublicProfile> {
  const uid = user.uid;
  const profileRef = doc(db, 'publicProfiles', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');

  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      const d = snap.data();
      // Keep private PII email record present strictly for this owner.
      try {
        const privSnap = await getDoc(privateRef);
        if (!privSnap.exists()) {
          await setDoc(privateRef, {
            uid,
            email: (user.email || '').slice(0, 160),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-fatal if private info already exists or network blipped.
      }
      return {
        uid: String(d.uid),
        username: String(d.username),
        displayName: String(d.displayName),
        bio: String(d.bio || ''),
        avatarUrl: String(d.avatarUrl || ''),
        avatarColor: String(d.avatarColor || pickAvatarColor(uid)),
        website: String(d.website || ''),
        postsCount: Number(d.postsCount || 0),
        followersCount: Number(d.followersCount || 0),
        followingCount: Number(d.followingCount || 0),
        visibility: 'public',
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      };
    }

    const emailLocal = (user.email || 'member').split('@')[0];
    const username = normalizeUsername(emailLocal);
    const displayName = (user.displayName || emailLocal || 'Member')
      .trim()
      .slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Member';
    const rawPhoto = user.photoURL || '';
    const avatarUrl = rawPhoto.length <= LIMITS.IMAGE_URL_MAX ? rawPhoto : '';
    const avatarColor = pickAvatarColor(uid);

    const newProfile: PublicProfile = {
      uid,
      username,
      displayName,
      bio: '',
      avatarUrl,
      avatarColor,
      website: '',
      postsCount: 0,
      followersCount: 0,
      followingCount: 0,
      visibility: 'public',
    };

    const batch = writeBatch(db);
    batch.set(profileRef, {
      ...newProfile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(privateRef, {
      uid,
      email: (user.email || '').slice(0, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `publicProfiles/${uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    username: string;
    displayName: string;
    bio: string;
    website: string;
    avatarUrl: string;
  },
): Promise<void> {
  const path = `publicProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      username: normalizeUsername(updates.username),
      displayName: updates.displayName.trim().slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Member',
      bio: updates.bio.trim().slice(0, LIMITS.BIO_MAX),
      website: updates.website.trim().slice(0, LIMITS.WEBSITE_MAX),
      avatarUrl: updates.avatarUrl.trim().slice(0, LIMITS.IMAGE_URL_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchPublicProfiles(maxCount = 30): Promise<PublicProfile[]> {
  const path = 'publicProfiles';
  try {
    const q = query(collection(db, path), where('visibility', '==', 'public'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid),
        username: String(data.username),
        displayName: String(data.displayName),
        bio: String(data.bio || ''),
        avatarUrl: String(data.avatarUrl || ''),
        avatarColor: String(data.avatarColor || '#334155'),
        website: String(data.website || ''),
        postsCount: Number(data.postsCount || 0),
        followersCount: Number(data.followersCount || 0),
        followingCount: Number(data.followingCount || 0),
        visibility: 'public',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchFeedPosts(maxCount = 40): Promise<PostItem[]> {
  const path = 'posts';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      orderBy('createdAt', 'desc'),
      limit(maxCount),
    );
    const snap = await getDocs(q);
    return snap.docs.map(mapPostDoc);
  } catch (error) {
    // Fallback without orderBy in case composite index is still building
    try {
      const fallbackQ = query(
        collection(db, path),
        where('visibility', '==', 'public'),
        limit(maxCount),
      );
      const snap = await getDocs(fallbackQ);
      return snap.docs.map(mapPostDoc).sort((a, b) => b.createdAtMs - a.createdAtMs);
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
  }
}

function mapPostDoc(d: { id: string; data: () => Record<string, unknown> }): PostItem {
  const data = d.data();
  return {
    id: String(data.id || d.id),
    authorId: String(data.authorId || ''),
    authorUsername: String(data.authorUsername || 'member'),
    authorDisplayName: String(data.authorDisplayName || 'Member'),
    authorAvatarUrl: String(data.authorAvatarUrl || ''),
    authorAvatarColor: String(data.authorAvatarColor || '#334155'),
    imageUrl: String(data.imageUrl || ''),
    filter: (data.filter as PhotoFilter) || 'normal',
    caption: String(data.caption || ''),
    location: String(data.location || ''),
    category: (data.category as PostCategory) || 'Lifestyle',
    hashtags: Array.isArray(data.hashtags) ? data.hashtags.map(String) : [],
    likesCount: Number(data.likesCount || 0),
    commentsCount: Number(data.commentsCount || 0),
    visibility: 'public',
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function fetchStories(maxCount = 24): Promise<StoryItem[]> {
  const path = 'stories';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(maxCount),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          authorId: String(data.authorId || ''),
          authorUsername: String(data.authorUsername || 'member'),
          authorDisplayName: String(data.authorDisplayName || 'Member'),
          authorAvatarUrl: String(data.authorAvatarUrl || ''),
          authorAvatarColor: String(data.authorAvatarColor || '#334155'),
          imageUrl: String(data.imageUrl || ''),
          filter: (data.filter as PhotoFilter) || 'normal',
          caption: String(data.caption || ''),
          visibility: 'public' as const,
          createdAt: data.createdAt,
          createdAtMs: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPost(params: {
  profile: PublicProfile;
  imageSource: string; // either https/asset URL or data:image/... base64
  filter: PhotoFilter;
  caption: string;
  location: string;
  category: PostCategory;
}): Promise<PostItem> {
  const postId = generateId('post');
  const isDataUrl = params.imageSource.startsWith('data:image/');
  let finalImageUrl = params.imageSource.trim().slice(0, LIMITS.IMAGE_URL_MAX);

  try {
    if (isDataUrl) {
      const mediaId = generateId('media');
      await setDoc(doc(db, 'postMedia', mediaId), {
        id: mediaId,
        ownerId: params.profile.uid,
        dataUrl: params.imageSource,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
      mediaCache.set(mediaId, params.imageSource);
      finalImageUrl = `postmedia://${mediaId}`;
    }

    const hashtags = extractHashtags(params.caption);
    const cleanCaption = params.caption.trim().slice(0, LIMITS.CAPTION_MAX);
    const cleanLocation = params.location.trim().slice(0, LIMITS.LOCATION_MAX);

    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', postId), {
      id: postId,
      authorId: params.profile.uid,
      authorUsername: params.profile.username.slice(0, LIMITS.USERNAME_MAX),
      authorDisplayName: params.profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
      authorAvatarUrl: params.profile.avatarUrl.slice(0, LIMITS.IMAGE_URL_MAX),
      authorAvatarColor: params.profile.avatarColor.slice(0, 24),
      imageUrl: finalImageUrl,
      filter: params.filter,
      caption: cleanCaption,
      location: cleanLocation,
      category: params.category,
      hashtags,
      likesCount: 0,
      commentsCount: 0,
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', params.profile.uid), {
      postsCount: increment(1),
    });
    await batch.commit();

    return {
      id: postId,
      authorId: params.profile.uid,
      authorUsername: params.profile.username,
      authorDisplayName: params.profile.displayName,
      authorAvatarUrl: params.profile.avatarUrl,
      authorAvatarColor: params.profile.avatarColor,
      imageUrl: finalImageUrl,
      filter: params.filter,
      caption: cleanCaption,
      location: cleanLocation,
      category: params.category,
      hashtags,
      likesCount: 0,
      commentsCount: 0,
      visibility: 'public',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${postId}`);
  }
}

export async function uploadMediaDataUrl(
  ownerId: string,
  dataUrl: string,
): Promise<string> {
  const mediaId = generateId('media');
  try {
    await setDoc(doc(db, 'postMedia', mediaId), {
      id: mediaId,
      ownerId,
      dataUrl,
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
    mediaCache.set(mediaId, dataUrl);
    return `postmedia://${mediaId}`;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `postMedia/${mediaId}`);
  }
}

export async function updatePost(
  postId: string,
  updates: {
    caption: string;
    location: string;
    category: PostCategory;
    filter: PhotoFilter;
  },
): Promise<{ caption: string; location: string; category: PostCategory; filter: PhotoFilter; hashtags: string[] }> {
  const cleanCaption = updates.caption.trim().slice(0, LIMITS.CAPTION_MAX);
  const cleanLocation = updates.location.trim().slice(0, LIMITS.LOCATION_MAX);
  const hashtags = extractHashtags(cleanCaption);
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      caption: cleanCaption,
      location: cleanLocation,
      category: updates.category,
      filter: updates.filter,
      hashtags,
      updatedAt: serverTimestamp(),
    });
    return {
      caption: cleanCaption,
      location: cleanLocation,
      category: updates.category,
      filter: updates.filter,
      hashtags,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStory(story: StoryItem): Promise<void> {
  const path = `stories/${story.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'stories', story.id));
    if (story.imageUrl.startsWith('postmedia://')) {
      const mediaId = story.imageUrl.slice('postmedia://'.length);
      batch.delete(doc(db, 'postMedia', mediaId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteNotification(uid: string, notifId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notifId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', notifId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deletePost(post: PostItem, uid: string): Promise<void> {
  const path = `posts/${post.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'posts', post.id));
    batch.update(doc(db, 'publicProfiles', uid), {
      postsCount: increment(-1),
    });
    if (post.imageUrl.startsWith('postmedia://')) {
      const mediaId = post.imageUrl.slice('postmedia://'.length);
      batch.delete(doc(db, 'postMedia', mediaId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createStory(params: {
  profile: PublicProfile;
  imageSource: string;
  filter: PhotoFilter;
  caption: string;
}): Promise<StoryItem> {
  const storyId = generateId('story');
  const isDataUrl = params.imageSource.startsWith('data:image/');
  let finalImageUrl = params.imageSource.trim().slice(0, LIMITS.IMAGE_URL_MAX);

  try {
    if (isDataUrl) {
      const mediaId = generateId('media');
      await setDoc(doc(db, 'postMedia', mediaId), {
        id: mediaId,
        ownerId: params.profile.uid,
        dataUrl: params.imageSource,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
      mediaCache.set(mediaId, params.imageSource);
      finalImageUrl = `postmedia://${mediaId}`;
    }

    const cleanCaption = params.caption.trim().slice(0, LIMITS.STORY_CAPTION_MAX);
    await setDoc(doc(db, 'stories', storyId), {
      id: storyId,
      authorId: params.profile.uid,
      authorUsername: params.profile.username.slice(0, LIMITS.USERNAME_MAX),
      authorDisplayName: params.profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
      authorAvatarUrl: params.profile.avatarUrl.slice(0, LIMITS.IMAGE_URL_MAX),
      authorAvatarColor: params.profile.avatarColor.slice(0, 24),
      imageUrl: finalImageUrl,
      filter: params.filter,
      caption: cleanCaption,
      visibility: 'public',
      createdAt: serverTimestamp(),
    });

    return {
      id: storyId,
      authorId: params.profile.uid,
      authorUsername: params.profile.username,
      authorDisplayName: params.profile.displayName,
      authorAvatarUrl: params.profile.avatarUrl,
      authorAvatarColor: params.profile.avatarColor,
      imageUrl: finalImageUrl,
      filter: params.filter,
      caption: cleanCaption,
      visibility: 'public',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `stories/${storyId}`);
  }
}

export async function fetchUserLikedPostIds(posts: PostItem[], uid: string): Promise<Set<string>> {
  const liked = new Set<string>();
  const realPosts = posts.filter((p) => !p.isFeatured);
  await Promise.all(
    realPosts.map(async (p) => {
      try {
        const snap = await getDoc(doc(db, 'posts', p.id, 'likes', uid));
        if (snap.exists()) liked.add(p.id);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `posts/${p.id}/likes/${uid}`);
      }
    }),
  );
  return liked;
}

export async function togglePostLike(
  post: PostItem,
  profile: PublicProfile,
  currentlyLiked: boolean,
): Promise<void> {
  const likeRef = doc(db, 'posts', post.id, 'likes', profile.uid);
  const postRef = doc(db, 'posts', post.id);
  try {
    const batch = writeBatch(db);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(postRef, { likesCount: increment(-1) });
    } else {
      batch.set(likeRef, {
        postId: post.id,
        userId: profile.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, { likesCount: increment(1) });
      if (post.authorId !== profile.uid) {
        const notifId = generateId('notif');
        batch.set(doc(db, 'users', post.authorId, 'notifications', notifId), {
          id: notifId,
          recipientId: post.authorId,
          actorId: profile.uid,
          actorUsername: profile.username.slice(0, LIMITS.USERNAME_MAX),
          actorDisplayName: profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
          actorAvatarUrl: profile.avatarUrl.slice(0, LIMITS.IMAGE_URL_MAX),
          type: 'like',
          postId: post.id,
          preview: post.caption.slice(0, 80),
          read: false,
          createdAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/likes/${profile.uid}`);
  }
}

export async function fetchComments(postId: string): Promise<CommentItem[]> {
  const path = `posts/${postId}/comments`;
  try {
    const q = query(collection(db, path), where('postId', '==', postId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          postId: String(data.postId),
          authorId: String(data.authorId),
          authorUsername: String(data.authorUsername || 'member'),
          authorDisplayName: String(data.authorDisplayName || 'Member'),
          authorAvatarUrl: String(data.authorAvatarUrl || ''),
          authorAvatarColor: String(data.authorAvatarColor || '#334155'),
          text: String(data.text || ''),
          createdAt: data.createdAt,
          createdAtMs: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => a.createdAtMs - b.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addComment(
  post: PostItem,
  profile: PublicProfile,
  text: string,
): Promise<CommentItem> {
  const commentId = generateId('cmt');
  const cleanText = text.trim().slice(0, LIMITS.COMMENT_MAX);
  const path = `posts/${post.id}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', post.id, 'comments', commentId), {
      id: commentId,
      postId: post.id,
      authorId: profile.uid,
      authorUsername: profile.username.slice(0, LIMITS.USERNAME_MAX),
      authorDisplayName: profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
      authorAvatarUrl: profile.avatarUrl.slice(0, LIMITS.IMAGE_URL_MAX),
      authorAvatarColor: profile.avatarColor.slice(0, 24),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'posts', post.id), { commentsCount: increment(1) });
    if (post.authorId !== profile.uid) {
      const notifId = generateId('notif');
      batch.set(doc(db, 'users', post.authorId, 'notifications', notifId), {
        id: notifId,
        recipientId: post.authorId,
        actorId: profile.uid,
        actorUsername: profile.username.slice(0, LIMITS.USERNAME_MAX),
        actorDisplayName: profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
        actorAvatarUrl: profile.avatarUrl.slice(0, LIMITS.IMAGE_URL_MAX),
        type: 'comment',
        postId: post.id,
        preview: cleanText.slice(0, 100),
        read: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();

    return {
      id: commentId,
      postId: post.id,
      authorId: profile.uid,
      authorUsername: profile.username,
      authorDisplayName: profile.displayName,
      authorAvatarUrl: profile.avatarUrl,
      authorAvatarColor: profile.avatarColor,
      text: cleanText,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteComment(postId: string, commentId: string): Promise<void> {
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'posts', postId, 'comments', commentId));
    batch.update(doc(db, 'posts', postId), { commentsCount: increment(-1) });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSavedPostIds(uid: string): Promise<Set<string>> {
  const path = `users/${uid}/saved`;
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return new Set(snap.docs.map((d) => String(d.data().postId || d.id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleSavedPost(
  uid: string,
  postId: string,
  currentlySaved: boolean,
): Promise<void> {
  const ref = doc(db, 'users', uid, 'saved', postId);
  try {
    if (currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        uid,
        postId,
        savedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/saved/${postId}`);
  }
}

export async function fetchFollowingIds(uid: string): Promise<Set<string>> {
  const path = `users/${uid}/following`;
  try {
    const q = query(collection(db, path), where('followerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return new Set(snap.docs.map((d) => String(d.data().targetId || d.id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleFollowUser(
  currentProfile: PublicProfile,
  targetProfile: PublicProfile,
  currentlyFollowing: boolean,
): Promise<void> {
  const edgeRef = doc(db, 'users', currentProfile.uid, 'following', targetProfile.uid);
  const myRef = doc(db, 'publicProfiles', currentProfile.uid);
  const targetRef = doc(db, 'publicProfiles', targetProfile.uid);
  try {
    const batch = writeBatch(db);
    if (currentlyFollowing) {
      batch.delete(edgeRef);
      batch.update(myRef, { followingCount: increment(-1) });
      batch.update(targetRef, { followersCount: increment(-1) });
    } else {
      batch.set(edgeRef, {
        followerId: currentProfile.uid,
        targetId: targetProfile.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(myRef, { followingCount: increment(1) });
      batch.update(targetRef, { followersCount: increment(1) });
      const notifId = generateId('notif');
      batch.set(doc(db, 'users', targetProfile.uid, 'notifications', notifId), {
        id: notifId,
        recipientId: targetProfile.uid,
        actorId: currentProfile.uid,
        actorUsername: currentProfile.username.slice(0, LIMITS.USERNAME_MAX),
        actorDisplayName: currentProfile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
        actorAvatarUrl: currentProfile.avatarUrl.slice(0, LIMITS.IMAGE_URL_MAX),
        type: 'follow',
        postId: '',
        preview: 'started following you',
        read: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `users/${currentProfile.uid}/following/${targetProfile.uid}`,
    );
  }
}

export async function markNotificationsRead(uid: string, notifications: NotificationItem[]) {
  const unread = notifications.filter((n) => !n.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.slice(0, 50).forEach((n) => {
      batch.update(doc(db, 'users', uid, 'notifications', n.id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications`);
  }
}

export function mapConversationDoc(
  id: string,
  data: Record<string, unknown>,
): ConversationItem {
  const participantIds = Array.isArray(data.participantIds)
    ? data.participantIds.map(String)
    : [];
  const rawType = String(data.type || '');
  const type = rawType === 'group' ? 'group' : 'direct';
  const rawCallMode = String(data.activeCallMode || 'none');
  const activeCallMode =
    rawCallMode === 'audio' || rawCallMode === 'video' ? rawCallMode : 'none';
  return {
    id: String(data.id || id),
    type,
    title: String(data.title || ''),
    createdBy: String(data.createdBy || ''),
    participantIds,
    lastMessageText: String(data.lastMessageText || ''),
    lastMessageSenderId: String(data.lastMessageSenderId || ''),
    lastMessageAt: data.lastMessageAt,
    lastMessageAtMs: toMillis(data.lastMessageAt),
    activeCallId: String(data.activeCallId || ''),
    activeCallMode,
    activeCallBy: String(data.activeCallBy || ''),
    activeCallParticipantIds: Array.isArray(data.activeCallParticipantIds)
      ? data.activeCallParticipantIds.map(String)
      : [],
    createdAt: data.createdAt,
  };
}

export async function ensureConversation(uidA: string, uidB: string): Promise<ConversationItem> {
  const conversationId = getConversationId(uidA, uidB);
  const ref = doc(db, 'conversations', conversationId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapConversationDoc(conversationId, snap.data() as Record<string, unknown>);
    }

    const sorted = [uidA, uidB].sort();
    await setDoc(ref, {
      id: conversationId,
      type: 'direct',
      title: '',
      createdBy: uidA,
      participantIds: sorted,
      lastMessageText: '',
      lastMessageSenderId: uidA,
      activeCallId: '',
      activeCallMode: 'none',
      activeCallBy: '',
      activeCallParticipantIds: [],
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
    return {
      id: conversationId,
      type: 'direct',
      title: '',
      createdBy: uidA,
      participantIds: sorted,
      lastMessageText: '',
      lastMessageSenderId: uidA,
      lastMessageAtMs: Date.now(),
      activeCallId: '',
      activeCallMode: 'none',
      activeCallBy: '',
      activeCallParticipantIds: [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${conversationId}`);
  }
}

export async function createGroupConversation(
  creatorUid: string,
  title: string,
  memberUids: string[],
): Promise<ConversationItem> {
  const groupId = generateId('grp');
  const uniqueMembers = Array.from(new Set([creatorUid, ...memberUids])).slice(
    0,
    LIMITS.GROUP_MEMBERS_MAX,
  );
  if (uniqueMembers.length < 2) {
    throw new Error('Select at least one friend to start a group chat.');
  }
  const cleanTitle = title.trim().slice(0, LIMITS.GROUP_TITLE_MAX) || 'Group chat';
  try {
    await setDoc(doc(db, 'conversations', groupId), {
      id: groupId,
      type: 'group',
      title: cleanTitle,
      createdBy: creatorUid,
      participantIds: uniqueMembers,
      lastMessageText: `${cleanTitle} created`,
      lastMessageSenderId: creatorUid,
      activeCallId: '',
      activeCallMode: 'none',
      activeCallBy: '',
      activeCallParticipantIds: [],
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
    return {
      id: groupId,
      type: 'group',
      title: cleanTitle,
      createdBy: creatorUid,
      participantIds: uniqueMembers,
      lastMessageText: `${cleanTitle} created`,
      lastMessageSenderId: creatorUid,
      lastMessageAtMs: Date.now(),
      activeCallId: '',
      activeCallMode: 'none',
      activeCallBy: '',
      activeCallParticipantIds: [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `conversations/${groupId}`);
  }
}

export async function addMembersToGroup(
  conversationId: string,
  existingParticipantIds: string[],
  newMemberUids: string[],
): Promise<string[]> {
  const merged = Array.from(new Set([...existingParticipantIds, ...newMemberUids])).slice(
    0,
    LIMITS.GROUP_MEMBERS_MAX,
  );
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      participantIds: merged,
    });
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `conversations/${conversationId}`);
  }
}

export async function renameGroupConversation(
  conversationId: string,
  title: string,
): Promise<string> {
  const cleanTitle = title.trim().slice(0, LIMITS.GROUP_TITLE_MAX) || 'Group chat';
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      title: cleanTitle,
    });
    return cleanTitle;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `conversations/${conversationId}`);
  }
}

export async function leaveGroupConversation(
  conversationId: string,
  existingParticipantIds: string[],
  uid: string,
): Promise<void> {
  const remaining = existingParticipantIds.filter((id) => id !== uid);
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      participantIds: remaining,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `conversations/${conversationId}`);
  }
}

export async function sendDirectMessage(
  conversationId: string,
  senderId: string,
  text: string,
): Promise<DirectMessageItem> {
  const msgId = generateId('msg');
  const cleanText = text.trim().slice(0, LIMITS.MESSAGE_MAX);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', conversationId, 'messages', msgId), {
      id: msgId,
      conversationId,
      senderId,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'conversations', conversationId), {
      lastMessageText: cleanText.slice(0, 300),
      lastMessageSenderId: senderId,
      lastMessageAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      id: msgId,
      conversationId,
      senderId,
      text: cleanText,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `conversations/${conversationId}/messages/${msgId}`,
    );
  }
}

export async function startCallSession(
  conversationId: string,
  startedBy: string,
  mode: 'audio' | 'video',
): Promise<string> {
  const callId = generateId('call');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', conversationId, 'calls', callId), {
      id: callId,
      conversationId,
      mode,
      status: 'active',
      startedBy,
      participantIds: [startedBy],
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'conversations', conversationId), {
      activeCallId: callId,
      activeCallMode: mode,
      activeCallBy: startedBy,
      activeCallParticipantIds: [startedBy],
    });
    await batch.commit();
    return callId;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `conversations/${conversationId}/calls/${callId}`,
    );
  }
}

export async function joinCallSession(
  conversationId: string,
  callId: string,
  uid: string,
): Promise<string[]> {
  const callRef = doc(db, 'conversations', conversationId, 'calls', callId);
  try {
    const snap = await getDoc(callRef);
    const existing = snap.exists() && Array.isArray(snap.data().participantIds)
      ? snap.data().participantIds.map(String)
      : [];
    const next = Array.from(new Set([...existing, uid])).slice(0, LIMITS.CALL_PARTICIPANTS_MAX);
    const batch = writeBatch(db);
    batch.update(callRef, {
      status: 'active',
      participantIds: next,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'conversations', conversationId), {
      activeCallId: callId,
      activeCallParticipantIds: next,
    });
    await batch.commit();
    return next;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `conversations/${conversationId}/calls/${callId}`,
    );
  }
}

export async function leaveCallSession(
  conversationId: string,
  callId: string,
  uid: string,
): Promise<void> {
  const callRef = doc(db, 'conversations', conversationId, 'calls', callId);
  try {
    const snap = await getDoc(callRef);
    if (!snap.exists()) return;
    const existing: string[] = Array.isArray(snap.data().participantIds)
      ? snap.data().participantIds.map(String)
      : [];
    const next = existing.filter((id) => id !== uid);
    const ended = next.length === 0;
    const batch = writeBatch(db);
    batch.update(callRef, {
      status: ended ? 'ended' : 'active',
      participantIds: next,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'conversations', conversationId), {
      activeCallId: ended ? '' : callId,
      activeCallMode: ended ? 'none' : String(snap.data().mode || 'audio'),
      activeCallBy: ended ? '' : String(snap.data().startedBy || ''),
      activeCallParticipantIds: next,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `conversations/${conversationId}/calls/${callId}`,
    );
  }
}

export async function sendCallSignal(
  conversationId: string,
  callId: string,
  fromUid: string,
  toUid: string,
  type: 'offer' | 'answer' | 'ice',
  payload: string,
): Promise<void> {
  const signalId = generateId('sig');
  try {
    await setDoc(doc(db, 'conversations', conversationId, 'calls', callId, 'signals', signalId), {
      id: signalId,
      fromUid,
      toUid,
      type,
      payload: payload.slice(0, 16000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `conversations/${conversationId}/calls/${callId}/signals/${signalId}`,
    );
  }
}

export async function deleteCallSignal(
  conversationId: string,
  callId: string,
  signalId: string,
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'conversations', conversationId, 'calls', callId, 'signals', signalId));
  } catch {
    // Non-fatal cleanup error
  }
}

// ---------------------------------------------------------
// Reels Service Functions
// ---------------------------------------------------------

function mapReelDoc(d: { id: string; data: () => Record<string, unknown> }): ReelItem {
  const data = d.data();
  const mediaType: ReelMediaType = data.mediaType === 'video' ? 'video' : 'photo';
  const rawMotion = String(data.motion || 'zoom');
  const motion: ReelMotion =
    rawMotion === 'none' || rawMotion === 'zoom' || rawMotion === 'pan' || rawMotion === 'pulse'
      ? rawMotion
      : 'zoom';
  return {
    id: String(data.id || d.id),
    authorId: String(data.authorId || ''),
    authorUsername: String(data.authorUsername || 'member'),
    authorDisplayName: String(data.authorDisplayName || 'Member'),
    authorAvatarUrl: String(data.authorAvatarUrl || ''),
    authorAvatarColor: String(data.authorAvatarColor || '#334155'),
    mediaType,
    mediaUrl: String(data.mediaUrl || ''),
    filter: (data.filter as PhotoFilter) || 'normal',
    motion,
    audioTitle: String(data.audioTitle || 'Original audio'),
    caption: String(data.caption || ''),
    hashtags: Array.isArray(data.hashtags) ? data.hashtags.map(String) : [],
    durationSec: Math.min(LIMITS.REEL_MAX_DURATION, Math.max(LIMITS.REEL_MIN_DURATION, Number(data.durationSec || 10))),
    likesCount: Number(data.likesCount || 0),
    commentsCount: Number(data.commentsCount || 0),
    visibility: 'public',
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function fetchReels(maxCount = 30): Promise<ReelItem[]> {
  const path = 'reels';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(maxCount),
    );
    const snap = await getDocs(q);
    return snap.docs.map(mapReelDoc).sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createReel(params: {
  profile: PublicProfile;
  mediaType: ReelMediaType;
  mediaSource: string; // https video/image URL or data:image/... base64
  filter: PhotoFilter;
  motion: ReelMotion;
  audioTitle: string;
  caption: string;
  durationSec: number;
}): Promise<ReelItem> {
  const reelId = generateId('reel');
  const isDataUrl = params.mediaType === 'photo' && params.mediaSource.startsWith('data:image/');
  let finalMediaUrl = params.mediaSource.trim().slice(0, LIMITS.IMAGE_URL_MAX);

  try {
    if (isDataUrl) {
      const mediaId = generateId('media');
      await setDoc(doc(db, 'postMedia', mediaId), {
        id: mediaId,
        ownerId: params.profile.uid,
        dataUrl: params.mediaSource,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
      mediaCache.set(mediaId, params.mediaSource);
      finalMediaUrl = `postmedia://${mediaId}`;
    }

    const hashtags = extractHashtags(params.caption);
    const cleanCaption = params.caption.trim().slice(0, LIMITS.REEL_CAPTION_MAX);
    const cleanAudio =
      params.audioTitle.trim().slice(0, LIMITS.REEL_AUDIO_MAX) || 'Original audio';
    const durationSec = Math.min(
      LIMITS.REEL_MAX_DURATION,
      Math.max(LIMITS.REEL_MIN_DURATION, Math.round(params.durationSec || 10)),
    );

    await setDoc(doc(db, 'reels', reelId), {
      id: reelId,
      authorId: params.profile.uid,
      authorUsername: params.profile.username.slice(0, LIMITS.USERNAME_MAX),
      authorDisplayName: params.profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
      authorAvatarUrl: params.profile.avatarUrl.slice(0, LIMITS.IMAGE_URL_MAX),
      authorAvatarColor: params.profile.avatarColor.slice(0, 24),
      mediaType: params.mediaType,
      mediaUrl: finalMediaUrl,
      filter: params.filter,
      motion: params.mediaType === 'video' ? 'none' : params.motion,
      audioTitle: cleanAudio,
      caption: cleanCaption,
      hashtags,
      durationSec,
      likesCount: 0,
      commentsCount: 0,
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: reelId,
      authorId: params.profile.uid,
      authorUsername: params.profile.username,
      authorDisplayName: params.profile.displayName,
      authorAvatarUrl: params.profile.avatarUrl,
      authorAvatarColor: params.profile.avatarColor,
      mediaType: params.mediaType,
      mediaUrl: finalMediaUrl,
      filter: params.filter,
      motion: params.mediaType === 'video' ? 'none' : params.motion,
      audioTitle: cleanAudio,
      caption: cleanCaption,
      hashtags,
      durationSec,
      likesCount: 0,
      commentsCount: 0,
      visibility: 'public',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reels/${reelId}`);
  }
}

export async function deleteReel(reel: ReelItem): Promise<void> {
  const path = `reels/${reel.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'reels', reel.id));
    if (reel.mediaUrl.startsWith('postmedia://')) {
      const mediaId = reel.mediaUrl.slice('postmedia://'.length);
      batch.delete(doc(db, 'postMedia', mediaId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserLikedReelIds(reels: ReelItem[], uid: string): Promise<Set<string>> {
  const liked = new Set<string>();
  const realReels = reels.filter((r) => !r.isFeatured);
  await Promise.all(
    realReels.map(async (r) => {
      try {
        const snap = await getDoc(doc(db, 'reels', r.id, 'likes', uid));
        if (snap.exists()) liked.add(r.id);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `reels/${r.id}/likes/${uid}`);
      }
    }),
  );
  return liked;
}

export async function toggleReelLike(
  reel: ReelItem,
  profile: PublicProfile,
  currentlyLiked: boolean,
): Promise<void> {
  const likeRef = doc(db, 'reels', reel.id, 'likes', profile.uid);
  const reelRef = doc(db, 'reels', reel.id);
  try {
    const batch = writeBatch(db);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(reelRef, { likesCount: increment(-1) });
    } else {
      batch.set(likeRef, {
        reelId: reel.id,
        userId: profile.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(reelRef, { likesCount: increment(1) });
      if (reel.authorId !== profile.uid) {
        const notifId = generateId('notif');
        batch.set(doc(db, 'users', reel.authorId, 'notifications', notifId), {
          id: notifId,
          recipientId: reel.authorId,
          actorId: profile.uid,
          actorUsername: profile.username.slice(0, LIMITS.USERNAME_MAX),
          actorDisplayName: profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
          actorAvatarUrl: profile.avatarUrl.slice(0, LIMITS.IMAGE_URL_MAX),
          type: 'like',
          postId: reel.id,
          preview: `Reel: ${reel.caption || reel.audioTitle}`.slice(0, 80),
          read: false,
          createdAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reels/${reel.id}/likes/${profile.uid}`);
  }
}

export async function fetchReelComments(reelId: string): Promise<ReelCommentItem[]> {
  const path = `reels/${reelId}/comments`;
  try {
    const q = query(collection(db, path), where('reelId', '==', reelId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          reelId: String(data.reelId),
          authorId: String(data.authorId),
          authorUsername: String(data.authorUsername || 'member'),
          authorDisplayName: String(data.authorDisplayName || 'Member'),
          authorAvatarUrl: String(data.authorAvatarUrl || ''),
          authorAvatarColor: String(data.authorAvatarColor || '#334155'),
          text: String(data.text || ''),
          createdAt: data.createdAt,
          createdAtMs: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => a.createdAtMs - b.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addReelComment(
  reel: ReelItem,
  profile: PublicProfile,
  text: string,
): Promise<ReelCommentItem> {
  const commentId = generateId('rcmt');
  const cleanText = text.trim().slice(0, LIMITS.COMMENT_MAX);
  const path = `reels/${reel.id}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'reels', reel.id, 'comments', commentId), {
      id: commentId,
      reelId: reel.id,
      authorId: profile.uid,
      authorUsername: profile.username.slice(0, LIMITS.USERNAME_MAX),
      authorDisplayName: profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
      authorAvatarUrl: profile.avatarUrl.slice(0, LIMITS.IMAGE_URL_MAX),
      authorAvatarColor: profile.avatarColor.slice(0, 24),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'reels', reel.id), { commentsCount: increment(1) });
    if (reel.authorId !== profile.uid) {
      const notifId = generateId('notif');
      batch.set(doc(db, 'users', reel.authorId, 'notifications', notifId), {
        id: notifId,
        recipientId: reel.authorId,
        actorId: profile.uid,
        actorUsername: profile.username.slice(0, LIMITS.USERNAME_MAX),
        actorDisplayName: profile.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
        actorAvatarUrl: profile.avatarUrl.slice(0, LIMITS.IMAGE_URL_MAX),
        type: 'comment',
        postId: reel.id,
        preview: `Reel: ${cleanText}`.slice(0, 100),
        read: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();

    return {
      id: commentId,
      reelId: reel.id,
      authorId: profile.uid,
      authorUsername: profile.username,
      authorDisplayName: profile.displayName,
      authorAvatarUrl: profile.avatarUrl,
      authorAvatarColor: profile.avatarColor,
      text: cleanText,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteReelComment(reelId: string, commentId: string): Promise<void> {
  const path = `reels/${reelId}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'reels', reelId, 'comments', commentId));
    batch.update(doc(db, 'reels', reelId), { commentsCount: increment(-1) });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSavedReelIds(uid: string): Promise<Set<string>> {
  const path = `users/${uid}/savedReels`;
  try {
    const q = query(collection(db, path), where('uid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return new Set(snap.docs.map((d) => String(d.data().reelId || d.id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleSavedReel(
  uid: string,
  reelId: string,
  currentlySaved: boolean,
): Promise<void> {
  const ref = doc(db, 'users', uid, 'savedReels', reelId);
  try {
    if (currentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        uid,
        reelId,
        savedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/savedReels/${reelId}`);
  }
}
