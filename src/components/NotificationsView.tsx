import { Heart, MessageCircle, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import type { NotificationItem, PostItem } from '../types';
import { formatRelativeTime } from '../utils/media';
import { Avatar } from './Avatar';
import { SmartImage } from './SmartImage';

type NotifFilter = 'all' | 'like' | 'comment' | 'follow';

interface NotificationsViewProps {
  signedIn: boolean;
  notifications: NotificationItem[];
  posts: PostItem[];
  onMarkAllRead: () => void;
  onDeleteNotification: (notifId: string) => void;
  onOpenActor: (uid: string) => void;
  onOpenPost: (postId: string) => void;
  onSignIn: () => void;
}

export function NotificationsView({
  signedIn,
  notifications,
  posts,
  onMarkAllRead,
  onDeleteNotification,
  onOpenActor,
  onOpenPost,
  onSignIn,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<NotifFilter>('all');

  if (!signedIn) {
    return (
      <div className="max-w-md mx-auto py-20 px-6 text-center bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl">
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50 mb-2">
          Notifications
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6">
          Sign in to see likes, comments, and new followers in real time.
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

  const unreadCount = notifications.filter((n) => !n.read).length;
  const postMap = new Map(posts.map((p) => [p.id, p]));
  const filtered =
    filter === 'all' ? notifications : notifications.filter((n) => n.type === filter);

  const tabs: { id: NotifFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: notifications.length },
    { id: 'like', label: 'Likes', count: notifications.filter((n) => n.type === 'like').length },
    {
      id: 'comment',
      label: 'Comments',
      count: notifications.filter((n) => n.type === 'comment').length,
    },
    {
      id: 'follow',
      label: 'Follows',
      count: notifications.filter((n) => n.type === 'follow').length,
    },
  ];

  return (
    <div className="max-w-xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Notifications
        </h1>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
          >
            Mark all read
          </button>
        )}
      </div>

      {notifications.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 mb-4">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                filter === t.id
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <span>{t.label}</span>
              <span className="opacity-65 tabular-nums">{t.count}</span>
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="py-16 px-6 text-center bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-1">
            {filter === 'all' ? 'You are all caught up' : `No ${filter} notifications yet`}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Likes, comments, and follows on your posts will show up here.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800/80 overflow-hidden">
          {filtered.map((n) => {
            const Icon =
              n.type === 'like'
                ? Heart
                : n.type === 'comment'
                  ? MessageCircle
                  : UserPlus;
            const label =
              n.type === 'like'
                ? 'liked your photo'
                : n.type === 'comment'
                  ? `commented: ${n.preview}`
                  : 'started following you';
            const linkedPost = n.postId ? postMap.get(n.postId) : null;

            return (
              <div
                key={n.id}
                onClick={() =>
                  n.postId ? onOpenPost(n.postId) : onOpenActor(n.actorId)
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (n.postId) onOpenPost(n.postId);
                    else onOpenActor(n.actorId);
                  }
                }}
                className={`group flex items-center gap-3.5 px-4 py-3.5 cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/60 ${
                  !n.read ? 'bg-rose-50/40 dark:bg-rose-950/15' : ''
                }`}
              >
                <Avatar
                  src={n.actorAvatarUrl}
                  name={n.actorDisplayName}
                  size="md"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-snug">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100 mr-1">
                      {n.actorUsername}
                    </span>
                    {label}
                  </p>
                  <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                    {formatRelativeTime(n.createdAtMs)}
                  </p>
                </div>

                {linkedPost ? (
                  <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-zinc-100 dark:bg-zinc-900">
                    <SmartImage
                      src={linkedPost.imageUrl}
                      alt={linkedPost.caption || 'Post thumbnail'}
                      filter={linkedPost.filter}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      n.type === 'like'
                        ? 'text-rose-500 fill-rose-500'
                        : 'text-zinc-400'
                    }`}
                  />
                )}

                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteNotification(n.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 min-w-[28px] min-h-[28px] rounded-full hover:bg-zinc-200/80 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer transition-opacity shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
