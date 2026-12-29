import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  ArrowLeft,
  ImagePlus,
  Link2,
  MessageSquarePlus,
  Phone,
  Search,
  Send,
  Smile,
  Users,
  Video,
  X,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  addMembersToGroup,
  createGroupConversation,
  ensureConversation,
  leaveGroupConversation,
  renameGroupConversation,
  sendDirectMessage,
  uploadMediaDataUrl,
} from '../services/firestoreService';
import {
  LIMITS,
  type CallMode,
  type ConversationItem,
  type DirectMessageItem,
  type PostItem,
  type PublicProfile,
} from '../types';
import { compressImageFile, formatRelativeTime, toMillis } from '../utils/media';
import { Avatar } from './Avatar';
import { CreateGroupModal, GroupInfoModal } from './GroupChatModal';
import { SmartImage } from './SmartImage';

const QUICK_EMOJIS = ['❤️', '😂', '🔥', '👍', '😍', '🙌', '😭', '✨', '🎉', '😮'];

function formatLastMessagePreview(text: string): string {
  if (text.startsWith('img:postmedia://')) return 'Sent a photo';
  if (text.startsWith('postshare://')) return 'Shared a post';
  return text;
}

interface MessagesViewProps {
  currentProfile: PublicProfile | null;
  profiles: PublicProfile[];
  posts: PostItem[];
  conversations: ConversationItem[];
  initialConversationId: string | null;
  onOpenProfile: (uid: string) => void;
  onOpenPost: (postId: string) => void;
  onSignIn: () => void;
  onStartCall: (conversation: ConversationItem, mode: CallMode) => void;
  onJoinCall: (conversation: ConversationItem) => void;
  onNotify: (msg: string) => void;
}

export function MessagesView({
  currentProfile,
  profiles,
  posts,
  conversations,
  initialConversationId,
  onOpenProfile,
  onOpenPost,
  onSignIn,
  onStartCall,
  onJoinCall,
  onNotify,
}: MessagesViewProps) {
  const [activeConvId, setActiveConvId] = useState<string | null>(initialConversationId);
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [convSearch, setConvSearch] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const uid = currentProfile?.uid;

  useEffect(() => {
    if (initialConversationId) setActiveConvId(initialConversationId);
  }, [initialConversationId]);

  // Live messages listener for selected thread
  useEffect(() => {
    if (!uid || !activeConvId) {
      setMessages([]);
      return;
    }
    const path = `conversations/${activeConvId}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(60));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            conversationId: activeConvId,
            senderId: String(data.senderId || ''),
            text: String(data.text || ''),
            createdAtMs: toMillis(data.createdAt),
          };
        });
        setMessages(items);
        window.setTimeout(
          () => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }),
          50,
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, path),
    );
    return unsub;
  }, [uid, activeConvId]);

  if (!currentProfile) {
    return (
      <div className="max-w-md mx-auto py-20 px-6 text-center bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl">
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50 mb-2">
          Messages & Calls
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6">
          Sign in with Google to chat 1-on-1, create group chats, and start voice or video calls.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-6 py-2.5 text-sm font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-xl hover:opacity-90 cursor-pointer"
        >
          Continue with Google
        </button>
      </div>
    );
  }

  const profileMap = new Map(profiles.map((p) => [p.uid, p]));
  const postMap = new Map(posts.map((p) => [p.id, p]));
  const realPeers = profiles.filter((p) => p.uid !== uid && !p.isFeatured);
  const activeConversation = conversations.find((c) => c.id === activeConvId) || null;
  const isGroup = activeConversation?.type === 'group';
  const activePeerUid =
    !isGroup ? activeConversation?.participantIds.find((id) => id !== uid) : undefined;
  const activePeer = activePeerUid ? profileMap.get(activePeerUid) : null;

  const getConversationTitle = (conv: ConversationItem): string => {
    if (conv.type === 'group') return conv.title || 'Group chat';
    const peerUid = conv.participantIds.find((id) => id !== uid);
    return (peerUid && profileMap.get(peerUid)?.username) || 'member';
  };

  const handleStartChat = async (peer: PublicProfile) => {
    const conv = await ensureConversation(currentProfile.uid, peer.uid);
    setActiveConvId(conv.id);
    setShowNewChat(false);
  };

  const handleCreateGroup = async (title: string, memberUids: string[]) => {
    const conv = await createGroupConversation(currentProfile.uid, title, memberUids);
    setActiveConvId(conv.id);
    setShowNewChat(false);
    onNotify(`Created group "${conv.title}".`);
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConvId || !draft.trim() || sending) return;
    setSending(true);
    setShowEmojis(false);
    try {
      await sendDirectMessage(activeConvId, currentProfile.uid, draft);
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  const handlePhotoSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeConvId) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressImageFile(file);
      const mediaRef = await uploadMediaDataUrl(currentProfile.uid, dataUrl);
      await sendDirectMessage(activeConvId, currentProfile.uid, `img:${mediaRef}`);
    } catch {
      onNotify('Could not send photo. Try a smaller image.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCopyInvite = () => {
    navigator.clipboard
      ?.writeText(window.location.origin)
      .then(() => onNotify('App link copied — send it to your friends!'))
      .catch(() => onNotify('Ready to share your app link.'));
  };

  const hasActiveCall =
    Boolean(activeConversation?.activeCallId) && activeConversation?.activeCallMode !== 'none';

  return (
    <div className="max-w-5xl mx-auto h-[calc(100vh-140px)] md:h-[calc(100vh-72px)] min-h-[480px] bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl overflow-hidden flex">
      {/* Left Conversation List */}
      <div
        className={`${
          activeConvId ? 'hidden md:flex' : 'flex'
        } w-full md:w-[310px] shrink-0 flex-col border-r border-zinc-200/80 dark:border-zinc-800/80`}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            Messages
          </h1>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowCreateGroup(true)}
              aria-label="New group chat"
              title="New group chat"
              className="min-w-[36px] min-h-[36px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 cursor-pointer"
            >
              <Users className="w-4 h-4" strokeWidth={1.9} />
            </button>
            <button
              type="button"
              onClick={() => setShowNewChat((v) => !v)}
              aria-label="New message"
              title="New direct message"
              className="min-w-[36px] min-h-[36px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 cursor-pointer"
            >
              <MessageSquarePlus className="w-5 h-5" strokeWidth={1.8} />
            </button>
          </div>
        </div>

        <div className="px-3 py-2.5 border-b border-zinc-200/60 dark:border-zinc-800/60">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={convSearch}
              onChange={(e) => setConvSearch(e.target.value)}
              placeholder="Search chats & groups"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-400"
            />
          </div>
        </div>

        {showNewChat ? (
          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            <button
              type="button"
              onClick={() => setShowCreateGroup(true)}
              className="w-full flex items-center gap-3 px-2.5 py-2.5 mb-2 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Create group chat
                </p>
                <p className="text-xs text-zinc-500">Chat & call multiple friends</p>
              </div>
            </button>

            <p className="text-xs font-medium text-zinc-500 px-2 pb-1">
              Direct message
            </p>
            {realPeers.length === 0 ? (
              <div className="text-xs text-zinc-500 px-2 py-6 text-center space-y-3">
                <p>No other registered accounts yet. Invite friends to join PEDI(^_^).</p>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Copy invite link
                </button>
              </div>
            ) : (
              realPeers.map((peer) => (
                <button
                  key={peer.uid}
                  type="button"
                  onClick={() => handleStartChat(peer)}
                  className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left cursor-pointer"
                >
                  <Avatar
                    src={peer.avatarUrl}
                    name={peer.displayName}
                    color={peer.avatarColor}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {peer.username}
                    </p>
                    <p className="text-xs text-zinc-500 truncate">{peer.displayName}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-1">
              No messages yet
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
              Start a 1-on-1 chat, make a group, or invite friends to join.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowNewChat(true)}
                className="px-4 py-2 text-xs font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-lg cursor-pointer"
              >
                New chat
              </button>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 rounded-lg cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                Invite
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/60">
            {conversations
              .filter((conv) => {
                if (!convSearch.trim()) return true;
                const q = convSearch.toLowerCase();
                return (
                  getConversationTitle(conv).toLowerCase().includes(q) ||
                  conv.lastMessageText.toLowerCase().includes(q)
                );
              })
              .map((conv) => {
                const isGroupConv = conv.type === 'group';
                const peerUid = !isGroupConv
                  ? conv.participantIds.find((id) => id !== uid)
                  : undefined;
                const peer = peerUid ? profileMap.get(peerUid) : null;
                const selected = conv.id === activeConvId;
                const callLive =
                  Boolean(conv.activeCallId) && conv.activeCallMode !== 'none';

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setActiveConvId(conv.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-zinc-100 dark:bg-zinc-800/70'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                    }`}
                  >
                    {isGroupConv ? (
                      <div className="w-11 h-11 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                    ) : (
                      <Avatar
                        src={peer?.avatarUrl}
                        name={peer?.displayName || 'Member'}
                        color={peer?.avatarColor || '#334155'}
                        size="md"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {getConversationTitle(conv)}
                        </p>
                        <span className="text-[11px] text-zinc-400 shrink-0 tabular-nums">
                          {formatRelativeTime(conv.lastMessageAtMs)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {callLive && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                        )}
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          {callLive
                            ? `${conv.activeCallMode === 'video' ? 'Video' : 'Voice'} call active`
                            : formatLastMessagePreview(conv.lastMessageText) ||
                              (isGroupConv
                                ? `${conv.participantIds.length} members`
                                : 'Say hello')}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
          </div>
        )}
      </div>

      {/* Right Chat Thread */}
      <div
        className={`${
          activeConvId ? 'flex' : 'hidden md:flex'
        } flex-1 flex-col min-w-0`}
      >
        {activeConversation ? (
          <>
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-zinc-200/80 dark:border-zinc-800/80 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveConvId(null)}
                  aria-label="Back to conversations"
                  className="md:hidden min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isGroup) setShowGroupInfo(true);
                    else if (activePeer) onOpenProfile(activePeer.uid);
                  }}
                  className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                >
                  {isGroup ? (
                    <div className="w-9 h-9 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                  ) : (
                    <Avatar
                      src={activePeer?.avatarUrl}
                      name={activePeer?.displayName || 'Member'}
                      color={activePeer?.avatarColor || '#334155'}
                      size="sm"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 group-hover:underline truncate">
                      {getConversationTitle(activeConversation)}
                    </p>
                    <p className="text-xs text-zinc-500 truncate">
                      {isGroup
                        ? `${activeConversation.participantIds.length} members · Tap for info`
                        : activePeer?.displayName || 'Direct message'}
                    </p>
                  </div>
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    hasActiveCall
                      ? onJoinCall(activeConversation)
                      : onStartCall(activeConversation, 'audio')
                  }
                  aria-label="Start voice call"
                  title="Voice call"
                  className="min-w-[36px] min-h-[36px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    hasActiveCall
                      ? onJoinCall(activeConversation)
                      : onStartCall(activeConversation, 'video')
                  }
                  aria-label="Start video call"
                  title="Video call"
                  className="min-w-[36px] min-h-[36px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                </button>
                {isGroup && (
                  <button
                    type="button"
                    onClick={() => setShowGroupInfo(true)}
                    aria-label="Group info"
                    title="Group info"
                    className="min-w-[36px] min-h-[36px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {hasActiveCall && (
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200/80 dark:border-emerald-800/50 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <p className="text-xs font-medium text-emerald-900 dark:text-emerald-100 truncate">
                    {activeConversation.activeCallMode === 'video' ? 'Video' : 'Voice'} call in
                    progress ({activeConversation.activeCallParticipantIds.length} joined)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onJoinCall(activeConversation)}
                  className="px-3.5 py-1 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shrink-0"
                >
                  Join
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5">
              {messages.length === 0 ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center py-10">
                  No messages here yet. Send the first note below.
                </p>
              ) : (
                messages.map((msg) => {
                  const mine = msg.senderId === currentProfile.uid;
                  const sender = profileMap.get(msg.senderId);
                  const isPhoto = msg.text.startsWith('img:postmedia://');
                  const photoSrc = isPhoto ? msg.text.slice('img:'.length) : '';
                  const isPostShare = msg.text.startsWith('postshare://');
                  const sharedPostId = isPostShare ? msg.text.slice('postshare://'.length) : '';
                  const sharedPost = sharedPostId ? postMap.get(sharedPostId) : null;

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      {isGroup && !mine && (
                        <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-0.5 ml-2">
                          {sender?.username || 'member'}
                        </span>
                      )}

                      {isPhoto ? (
                        <button
                          type="button"
                          onClick={() => setLightboxImage(photoSrc)}
                          className="max-w-[240px] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 cursor-zoom-in bg-zinc-100 dark:bg-zinc-900"
                        >
                          <SmartImage
                            src={photoSrc}
                            alt="Chat photo"
                            filter="normal"
                            className="w-full max-h-[280px] object-cover"
                          />
                        </button>
                      ) : isPostShare && sharedPost ? (
                        <button
                          type="button"
                          onClick={() => onOpenPost(sharedPost.id)}
                          className="max-w-[230px] text-left rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:opacity-95 transition-opacity cursor-pointer"
                        >
                          <div className="aspect-square w-full bg-zinc-100 dark:bg-zinc-800">
                            <SmartImage
                              src={sharedPost.imageUrl}
                              alt={sharedPost.caption || 'Shared post'}
                              filter={sharedPost.filter}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="px-3 py-2">
                            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              @{sharedPost.authorUsername}
                            </p>
                            {sharedPost.caption && (
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                                {sharedPost.caption}
                              </p>
                            )}
                          </div>
                        </button>
                      ) : (
                        <div
                          className={`max-w-[75%] px-3.5 py-2 rounded-2xl text-sm leading-relaxed break-words ${
                            mine
                              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-br-sm'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-bl-sm'
                          }`}
                        >
                          <p>{isPostShare ? 'Shared a post' : msg.text}</p>
                          <p
                            className={`text-[10px] mt-1 tabular-nums ${
                              mine
                                ? 'text-white/65 dark:text-zinc-500'
                                : 'text-zinc-400'
                            }`}
                          >
                            {formatRelativeTime(msg.createdAtMs)}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {showEmojis && (
              <div className="flex items-center gap-1 px-3 py-2 border-t border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-50/80 dark:bg-zinc-900/60 overflow-x-auto shrink-0">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setDraft((prev) => `${prev}${emoji}`.slice(0, LIMITS.MESSAGE_MAX))}
                    className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-zinc-200/80 dark:hover:bg-zinc-800 text-lg flex items-center justify-center cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="flex items-center gap-1.5 p-3 border-t border-zinc-200/80 dark:border-zinc-800/80 shrink-0"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelected}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Send photo"
                title="Send photo"
                className="min-w-[38px] min-h-[38px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer disabled:opacity-40 shrink-0"
              >
                <ImagePlus className="w-[18px] h-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => setShowEmojis((v) => !v)}
                aria-label="Emoji picker"
                title="Emoji"
                className={`min-w-[38px] min-h-[38px] rounded-full flex items-center justify-center cursor-pointer shrink-0 ${
                  showEmojis
                    ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-900 dark:text-white'
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Smile className="w-[18px] h-[18px]" />
              </button>
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, LIMITS.MESSAGE_MAX))}
                placeholder={
                  uploadingPhoto
                    ? 'Uploading photo...'
                    : isGroup
                      ? `Message ${activeConversation.title}...`
                      : 'Write a message...'
                }
                aria-label="Message text"
                className="flex-1 min-w-0 px-4 py-2.5 text-sm rounded-full bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-400"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                aria-label="Send message"
                className="min-w-[40px] min-h-[40px] rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center disabled:opacity-35 cursor-pointer disabled:cursor-default transition-opacity shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
              Your messages & calls
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-xs mb-5">
              Select a chat, start a group conversation with friends, or launch a live voice or
              video call.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowCreateGroup(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                New group
              </button>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                Copy app link
              </button>
            </div>
          </div>
        )}
      </div>

      {showCreateGroup && (
        <CreateGroupModal
          peers={realPeers}
          onClose={() => setShowCreateGroup(false)}
          onCreate={handleCreateGroup}
        />
      )}

      {showGroupInfo && activeConversation && isGroup && (
        <GroupInfoModal
          conversation={activeConversation}
          profiles={profiles}
          currentUid={currentProfile.uid}
          onClose={() => setShowGroupInfo(false)}
          onRename={async (title) => {
            await renameGroupConversation(activeConversation.id, title);
            onNotify('Group name updated.');
          }}
          onAddMembers={async (uids) => {
            await addMembersToGroup(
              activeConversation.id,
              activeConversation.participantIds,
              uids,
            );
            onNotify('Member added to group.');
          }}
          onLeave={async () => {
            await leaveGroupConversation(
              activeConversation.id,
              activeConversation.participantIds,
              currentProfile.uid,
            );
            setActiveConvId(null);
            onNotify('Left group chat.');
          }}
          onCopyInvite={handleCopyInvite}
        />
      )}

      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Close preview"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div onClick={(e) => e.stopPropagation()} className="max-w-3xl max-h-[85vh] overflow-hidden rounded-xl">
            <SmartImage
              src={lightboxImage}
              alt="Full chat photo"
              filter="normal"
              className="max-w-full max-h-[85vh] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
