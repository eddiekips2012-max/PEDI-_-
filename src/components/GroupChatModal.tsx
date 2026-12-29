import { Check, Link2, LogOut, UserPlus, Users, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { LIMITS, type ConversationItem, type PublicProfile } from '../types';
import { Avatar } from './Avatar';

interface CreateGroupModalProps {
  peers: PublicProfile[];
  onClose: () => void;
  onCreate: (title: string, memberUids: string[]) => Promise<void>;
}

export function CreateGroupModal({ peers, onClose, onCreate }: CreateGroupModalProps) {
  const [title, setTitle] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const togglePeer = (uid: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else if (next.size < LIMITS.GROUP_MEMBERS_MAX - 1) next.add(uid);
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Give your group chat a name.');
      return;
    }
    if (selected.size === 0) {
      setError('Pick at least one friend to add.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onCreate(title.trim(), Array.from(selected));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create group chat.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="New group chat"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden animate-modal-in"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-zinc-500" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              New group chat
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Group name
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, LIMITS.GROUP_TITLE_MAX))}
              placeholder="e.g. Weekend crew"
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-400"
            />
          </div>

          <div>
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
              Add friends ({selected.size} selected)
            </p>
            <div className="max-h-56 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/70 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80">
              {peers.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-8 px-4">
                  No other members signed in yet. Share the app link so friends can join.
                </p>
              ) : (
                peers.map((peer) => {
                  const active = selected.has(peer.uid);
                  return (
                    <button
                      key={peer.uid}
                      type="button"
                      onClick={() => togglePeer(peer.uid)}
                      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900/60 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                          src={peer.avatarUrl}
                          name={peer.displayName}
                          color={peer.avatarColor}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {peer.username}
                          </p>
                          <p className="text-xs text-zinc-500 truncate">{peer.displayName}</p>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center border transition-colors shrink-0 ${
                          active
                            ? 'bg-zinc-900 dark:bg-zinc-100 border-zinc-900 dark:border-zinc-100 text-white dark:text-zinc-900'
                            : 'border-zinc-300 dark:border-zinc-700'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" strokeWidth={2.5} />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || peers.length === 0}
              className="px-5 py-2 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 disabled:opacity-40 cursor-pointer"
            >
              {saving ? 'Creating...' : 'Create group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface GroupInfoModalProps {
  conversation: ConversationItem;
  profiles: PublicProfile[];
  currentUid: string;
  onClose: () => void;
  onRename: (title: string) => Promise<void>;
  onAddMembers: (uids: string[]) => Promise<void>;
  onLeave: () => Promise<void>;
  onCopyInvite: () => void;
}

export function GroupInfoModal({
  conversation,
  profiles,
  currentUid,
  onClose,
  onRename,
  onAddMembers,
  onLeave,
  onCopyInvite,
}: GroupInfoModalProps) {
  const [title, setTitle] = useState(conversation.title);
  const [savingTitle, setSavingTitle] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const profileMap = new Map(profiles.map((p) => [p.uid, p]));
  const members = conversation.participantIds.map((id) => profileMap.get(id));
  const addable = profiles.filter(
    (p) => !p.isFeatured && !conversation.participantIds.includes(p.uid),
  );

  const handleRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || title.trim() === conversation.title) return;
    setSavingTitle(true);
    try {
      await onRename(title.trim());
    } finally {
      setSavingTitle(false);
    }
  };

  const handleAdd = async (uid: string) => {
    setBusy(true);
    try {
      await onAddMembers([uid]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Group details"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden animate-modal-in"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Group details
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          <form onSubmit={handleRename} className="flex items-center gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, LIMITS.GROUP_TITLE_MAX))}
              aria-label="Group name"
              className="flex-1 px-3 py-2 text-sm rounded-xl bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
            />
            <button
              type="submit"
              disabled={savingTitle || !title.trim() || title.trim() === conversation.title}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 disabled:opacity-40 cursor-pointer"
            >
              Save
            </button>
          </form>

          <div>
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2">
              Members ({conversation.participantIds.length})
            </p>
            <div className="space-y-1.5">
              {conversation.participantIds.map((uid, idx) => {
                const prof = members[idx];
                return (
                  <div
                    key={uid}
                    className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg"
                  >
                    <Avatar
                      src={prof?.avatarUrl}
                      name={prof?.displayName || 'Member'}
                      color={prof?.avatarColor || '#334155'}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {prof?.username || 'member'}
                        {uid === currentUid && (
                          <span className="text-xs text-zinc-400 font-normal"> (you)</span>
                        )}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">{prof?.displayName || ''}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {addable.length > 0 && conversation.participantIds.length < LIMITS.GROUP_MEMBERS_MAX && (
            <div>
              <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-2">
                Add friends
              </p>
              <div className="space-y-1.5">
                {addable.map((peer) => (
                  <div
                    key={peer.uid}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-900/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        src={peer.avatarUrl}
                        name={peer.displayName}
                        color={peer.avatarColor}
                        size="sm"
                      />
                      <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {peer.username}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAdd(peer.uid)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 cursor-pointer disabled:opacity-40"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80">
            <button
              type="button"
              onClick={onCopyInvite}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              Copy app link
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onLeave();
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Leave group
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
