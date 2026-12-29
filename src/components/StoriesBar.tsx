import { Plus } from 'lucide-react';
import type { PublicProfile, StoryItem } from '../types';
import { Avatar } from './Avatar';

interface StoriesBarProps {
  stories: StoryItem[];
  seenStoryIds: Set<string>;
  currentProfile: PublicProfile | null;
  onOpenStory: (storyIndex: number) => void;
  onAddStory: () => void;
}

export function StoriesBar({
  stories,
  seenStoryIds,
  currentProfile,
  onOpenStory,
  onAddStory,
}: StoriesBarProps) {
  return (
    <section
      aria-label="Stories"
      className="bg-white dark:bg-[#111113] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl px-4 py-3.5 mb-6"
    >
      <div className="flex items-start gap-4 overflow-x-auto no-scrollbar pb-0.5">
        {/* Add Story CTA */}
        <button
          type="button"
          onClick={onAddStory}
          className="flex flex-col items-center gap-1.5 shrink-0 w-[68px] cursor-pointer group focus-visible:outline-none"
        >
          <div className="relative">
            <Avatar
              src={currentProfile?.avatarUrl}
              name={currentProfile?.displayName || 'You'}
              color={currentProfile?.avatarColor || '#334155'}
              size="lg"
              ring="none"
              className="ring-1 ring-zinc-200 dark:ring-zinc-700"
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 ring-2 ring-white dark:ring-[#111113] flex items-center justify-center transition-transform group-hover:scale-110">
              <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            </span>
          </div>
          <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 truncate max-w-full">
            Your story
          </span>
        </button>

        {stories.map((story, idx) => {
          const seen = seenStoryIds.has(story.id);
          return (
            <button
              key={story.id}
              type="button"
              onClick={() => onOpenStory(idx)}
              className="flex flex-col items-center gap-1.5 shrink-0 w-[68px] cursor-pointer group focus-visible:outline-none"
            >
              <Avatar
                src={story.authorAvatarUrl}
                name={story.authorDisplayName}
                color={story.authorAvatarColor}
                size="lg"
                ring={seen ? 'seen' : 'unseen'}
                className="transition-transform duration-150 group-hover:scale-[1.04]"
              />
              <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 truncate max-w-full">
                {story.authorUsername.split('.')[0]}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
