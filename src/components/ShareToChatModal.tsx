import { Check, Copy, Send, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ConversationItem, PostItem, PublicProfile } from '../types';
import { Avatar } from './Avatar';
import { SmartImage } from './SmartImage';

interface ShareToChatModalProps {
  post: PostItem;
  conversations: ConversationItem[];
  profiles: PublicProfile[];
  currentUid: string | null;
  onSendToConversation: (conversationId: string, post: PostItem) => Promise<void>;
  onCopyLink: (post: PostItem) => void;
  onClose: () => void;
}

export function ShareToChatModal({
  post,
  conversations,
  profiles,
  currentUid,
  onSendToConversation,
  onCopyLink,
  onClose,
}: ShareToChatModalProps) {
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const profileMap = new Map(profiles.map((p) => [p.uid, p]));

  const handleSend = async (convId: string) => {
    if (sentIds.has(convId) || sendingId) return;
    setSendingId(convId);
    try {
      await onSendToConversation(convId, post);
      setSentIds((prev) => new Set(prev).add(convId));
    } catch {
      // toast handled by caller
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share post"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden animate-modal-in"
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Share post
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[34px] min-h-[34px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Post preview */}
        <div className="flex items-center gap-3 px-4 py-3 bg-zinc-50/70 dark:bg-zinc-900/40 border-b border-zinc-100 dark:border-zinc-800/70">
          <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-zinc-200 dark:bg-zinc-800">
            <SmartImage
              src={post.imageUrl}
              alt={post.caption || 'Post'}
              filter={post.filter}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              @{post.authorUsername}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
              {post.caption || post.category}
            </p>
          </div>
        </div>

        {/* Chats & Groups */}
        <div className="max-h-64 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/60">
          {!currentUid ? (
            <p className="text-xs text-zinc-500 text-center py-8 px-6">
              Sign in with Google to send posts straight into chats and group conversations.
            </p>
          ) : conversations.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center py-8 px-6">
              No active chats or groups yet. Copy the link below to share anywhere.
            </p>
          ) : (
            conversations.map((conv) => {
              const isGroup = conv.type === 'group';
              const peerUid = !isGroup
                ? conv.participantIds.find((id) => id !== currentUid)
                : undefined;
              const peer = peerUid ? profileMap.get(peerUid) : null;
              const label = isGroup ? conv.title || 'Group chat' : peer?.username || 'member';
              const sent = sentIds.has(conv.id);
              const busy = sendingId === conv.id;

              return (
                <div
                  key={conv.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {isGroup ? (
                      <div className="w-9 h-9 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4" />
                      </div>
                    ) : (
                      <Avatar
                        src={peer?.avatarUrl}
                        name={peer?.displayName || 'Member'}
                        color={peer?.avatarColor || '#334155'}
                        size="sm"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {label}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate">
                        {isGroup ? `${conv.participantIds.length} members` : peer?.displayName || ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={sent || busy}
                    onClick={() => handleSend(conv.id)}
                    className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                      sent
                        ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400'
                        : 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 disabled:opacity-50'
                    }`}
                  >
                    {sent ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Sent
                      </>
                    ) : (
                      <>
                        <Send className="w-3 h-3" />
                        {busy ? '...' : 'Send'}
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Copy link action */}
        <div className="p-3 border-t border-zinc-200/80 dark:border-zinc-800/80">
          <button
            type="button"
            onClick={() => {
              onCopyLink(post);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            }}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-semibold hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Link copied!' : 'Copy direct link to post'}
          </button>
        </div>
      </div>
    </div>
  );
}
