import { Camera } from 'lucide-react';
import { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../services/firestoreService';
import type { PhotoFilter } from '../types';
import { getFilterClass } from '../utils/media';

interface SmartImageProps {
  src: string;
  alt: string;
  filter?: PhotoFilter;
  className?: string;
  fallbackLabel?: string;
  loading?: 'lazy' | 'eager';
}

export function SmartImage({
  src,
  alt,
  filter = 'normal',
  className = '',
  fallbackLabel,
  loading = 'lazy',
}: SmartImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string>(
    src.startsWith('postmedia://') ? '' : src,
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

  if (failed || !resolvedSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-zinc-100 via-zinc-200/70 to-zinc-100 dark:from-zinc-900 dark:via-zinc-800/80 dark:to-zinc-900 text-zinc-400 dark:text-zinc-500 ${className}`}
        role="img"
        aria-label={alt}
      >
        {!resolvedSrc && src.startsWith('postmedia://') && !failed ? (
          <div className="w-8 h-8 rounded-full border-2 border-zinc-300 dark:border-zinc-700 border-t-zinc-600 dark:border-t-zinc-300 animate-spin" />
        ) : (
          <>
            <Camera className="w-7 h-7 mb-2 opacity-60" strokeWidth={1.5} />
            {fallbackLabel && (
              <span className="text-xs font-medium px-4 text-center truncate max-w-full">
                {fallbackLabel}
              </span>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${getFilterClass(filter)} ${className}`}
    />
  );
}
