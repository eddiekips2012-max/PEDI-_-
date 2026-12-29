import { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../services/firestoreService';
import { getInitials } from '../utils/media';

interface AvatarProps {
  src?: string;
  name: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: 'none' | 'unseen' | 'seen';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 sm:w-28 sm:h-28 text-2xl sm:text-3xl',
};

export function Avatar({
  src,
  name,
  color = '#334155',
  size = 'sm',
  ring = 'none',
  className = '',
}: AvatarProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string>(
    src && !src.startsWith('postmedia://') ? src : '',
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    if (!src) {
      setResolvedSrc('');
      return;
    }
    if (src.startsWith('postmedia://')) {
      resolveMediaUrl(src)
        .then((url) => {
          if (active) setResolvedSrc(url);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    } else {
      setResolvedSrc(src);
    }
    return () => {
      active = false;
    };
  }, [src]);

  const inner =
    resolvedSrc && !failed ? (
      <img
        src={resolvedSrc}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover bg-zinc-200 dark:bg-zinc-800 block`}
      />
    ) : (
      <div
        className={`${SIZE_CLASSES[size]} rounded-full flex items-center justify-center font-semibold text-white select-none`}
        style={{ backgroundColor: color }}
        aria-label={name}
      >
        {getInitials(name)}
      </div>
    );

  if (ring === 'none') {
    return <div className={`shrink-0 rounded-full ${className}`}>{inner}</div>;
  }

  return (
    <div
      className={`shrink-0 rounded-full p-[2.5px] ${
        ring === 'unseen'
          ? 'story-ring-unseen'
          : 'bg-zinc-300 dark:bg-zinc-700'
      } ${className}`}
    >
      <div className="rounded-full p-[2px] bg-white dark:bg-[#0A0A0B]">{inner}</div>
    </div>
  );
}
