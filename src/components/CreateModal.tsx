import {
  Clapperboard,
  Film,
  ImagePlus,
  Link as LinkIcon,
  Music2,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import {
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  LIMITS,
  PHOTO_FILTERS,
  POST_CATEGORIES,
  REEL_AUDIO_PRESETS,
  REEL_MOTIONS,
  type PhotoFilter,
  type PostCategory,
  type ReelMediaType,
  type ReelMotion,
} from '../types';
import { compressImageFile, getFilterClass } from '../utils/media';

interface CreateModalProps {
  initialMode?: 'post' | 'story' | 'reel';
  onClose: () => void;
  onCreatePost: (params: {
    imageSource: string;
    filter: PhotoFilter;
    caption: string;
    location: string;
    category: PostCategory;
  }) => Promise<void>;
  onCreateStory: (params: {
    imageSource: string;
    filter: PhotoFilter;
    caption: string;
  }) => Promise<void>;
  onCreateReel: (params: {
    mediaType: ReelMediaType;
    mediaSource: string;
    filter: PhotoFilter;
    motion: ReelMotion;
    audioTitle: string;
    caption: string;
    durationSec: number;
  }) => Promise<void>;
}

const CAPTION_EMOJIS = ['✨', '☀️', '📷', '🤍', '🌊', '☕', '🌿', '🏙️'];

async function bakeAdjustmentsOntoDataUrl(
  dataUrl: string,
  brightness: number,
  contrast: number,
  saturate: number,
): Promise<string> {
  if (brightness === 100 && contrast === 100 && saturate === 100) return dataUrl;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not process adjustments.'));
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let quality = 0.84;
  let out = canvas.toDataURL('image/jpeg', quality);
  while (out.length > 480000 && quality > 0.38) {
    quality -= 0.1;
    out = canvas.toDataURL('image/jpeg', quality);
  }
  return out;
}

export function CreateModal({
  initialMode = 'post',
  onClose,
  onCreatePost,
  onCreateStory,
  onCreateReel,
}: CreateModalProps) {
  const [mode, setMode] = useState<'post' | 'story' | 'reel'>(initialMode);
  const [sourceType, setSourceType] = useState<'upload' | 'url'>('upload');
  const [reelMediaType, setReelMediaType] = useState<ReelMediaType>('photo');
  const [reelMotion, setReelMotion] = useState<ReelMotion>('zoom');
  const [reelDuration, setReelDuration] = useState(10);
  const [audioTitle, setAudioTitle] = useState('Original audio');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoError, setVideoError] = useState('');
  const [imageSource, setImageSource] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [filter, setFilter] = useState<PhotoFilter>('normal');
  const [editorTab, setEditorTab] = useState<'filters' | 'adjust'>('filters');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<PostCategory>('Travel');
  const [error, setError] = useState('');
  const [loadingImage, setLoadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const isLocalUpload = imageSource.startsWith('data:image/');

  const handleFile = async (file: File) => {
    setError('');
    setLoadingImage(true);
    try {
      const compressed = await compressImageFile(file);
      setImageSource(compressed);
      setBrightness(100);
      setContrast(100);
      setSaturate(100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setLoadingImage(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/src/assets/')) {
      setError('Enter a valid https:// image URL.');
      return;
    }
    setError('');
    setImageSource(trimmed.slice(0, LIMITS.IMAGE_URL_MAX));
    setBrightness(100);
    setContrast(100);
    setSaturate(100);
  };

  const handleResetAdjustments = () => {
    setBrightness(100);
    setContrast(100);
    setSaturate(100);
  };

  const handleApplyVideoUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      setError('Enter a valid https:// video URL (e.g. .mp4 or .webm).');
      return;
    }
    setError('');
    setVideoError('');
    setVideoUrl(trimmed.slice(0, LIMITS.IMAGE_URL_MAX));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'reel' && reelMediaType === 'video') {
      if (!videoUrl) {
        setError('Add a video URL before sharing your reel.');
        return;
      }
      setError('');
      setSubmitting(true);
      try {
        await onCreateReel({
          mediaType: 'video',
          mediaSource: videoUrl,
          filter,
          motion: 'none',
          audioTitle,
          caption,
          durationSec: reelDuration,
        });
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to publish reel. Try again.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!imageSource) {
      setError(mode === 'reel' ? 'Add a photo before sharing your reel.' : 'Add a photo before sharing.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const finalSource = isLocalUpload
        ? await bakeAdjustmentsOntoDataUrl(imageSource, brightness, contrast, saturate)
        : imageSource;
      if (mode === 'post') {
        await onCreatePost({
          imageSource: finalSource,
          filter,
          caption,
          location,
          category,
        });
      } else if (mode === 'story') {
        await onCreateStory({
          imageSource: finalSource,
          filter,
          caption,
        });
      } else {
        await onCreateReel({
          mediaType: 'photo',
          mediaSource: finalSource,
          filter,
          motion: reelMotion,
          audioTitle,
          caption,
          durationSec: reelDuration,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewFilterStyle =
    isLocalUpload && (brightness !== 100 || contrast !== 100 || saturate !== 100)
      ? { filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)` }
      : undefined;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create new post or story"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92vh] bg-white dark:bg-[#111113] rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col animate-modal-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800/80 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('post');
                setError('');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'post'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              New post
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('story');
                setError('');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'story'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              New story
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reel');
                setError('');
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'reel'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Clapperboard className="w-3.5 h-3.5" />
              New reel
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[38px] min-h-[38px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-[1.15fr_1fr] divide-y md:divide-y-0 md:divide-x divide-zinc-200/80 dark:divide-zinc-800/80"
        >
          {/* Left: Media preview / picker + editor */}
          <div className="p-5 flex flex-col gap-4">
            {mode === 'reel' && (
              <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setReelMediaType('photo');
                    setError('');
                  }}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 cursor-pointer ${
                    reelMediaType === 'photo'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                      : 'text-zinc-500'
                  }`}
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Photo Reel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReelMediaType('video');
                    setError('');
                  }}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 cursor-pointer ${
                    reelMediaType === 'video'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                      : 'text-zinc-500'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  Video URL
                </button>
              </div>
            )}

            {mode === 'reel' && reelMediaType === 'video' ? (
              videoUrl ? (
                <div className="relative aspect-[9/14] max-h-[380px] mx-auto w-full rounded-xl overflow-hidden bg-zinc-950">
                  <video
                    src={videoUrl}
                    controls
                    loop
                    playsInline
                    muted
                    onLoadedMetadata={(e) => {
                      const d = e.currentTarget.duration;
                      if (Number.isFinite(d) && d >= LIMITS.REEL_MIN_DURATION) {
                        setReelDuration(Math.min(LIMITS.REEL_MAX_DURATION, Math.round(d)));
                      }
                    }}
                    onError={() => setVideoError('Could not load this video URL. Make sure it points directly to an MP4 or WebM file.')}
                    className={`w-full h-full object-cover ${getFilterClass(filter)}`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setVideoUrl('');
                      setVideoError('');
                    }}
                    className="absolute top-3 right-3 px-3 py-1.5 text-xs font-semibold rounded-lg bg-black/65 text-white hover:bg-black/80 cursor-pointer"
                  >
                    Change
                  </button>
                  {videoError && (
                    <p className="absolute bottom-3 inset-x-3 text-[11px] bg-rose-600/90 text-white px-3 py-2 rounded-lg">
                      {videoError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="aspect-[4/3] rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/50 flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <Film className="w-10 h-10 text-zinc-400" strokeWidth={1.5} />
                  <div>
                    <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      Paste a direct video URL
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Supports direct https:// MP4 or WebM links.
                    </p>
                  </div>
                  <div className="w-full max-w-xs space-y-2.5">
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://example.com/clip.mp4"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
                    />
                    <button
                      type="button"
                      onClick={handleApplyVideoUrl}
                      className="w-full py-2 text-xs font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-lg hover:opacity-90 cursor-pointer"
                    >
                      Load video
                    </button>
                  </div>
                </div>
              )
            ) : imageSource ? (
              <div
                className={`relative rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 ${
                  mode === 'reel' ? 'aspect-[9/14] max-h-[380px] mx-auto w-full' : 'aspect-square'
                }`}
              >
                <div
                  className={`w-full h-full ${
                    mode === 'reel' && reelMotion !== 'none' ? `reel-motion-${reelMotion}` : ''
                  }`}
                  style={previewFilterStyle}
                >
                  <img
                    src={imageSource}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${getFilterClass(filter)}`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setImageSource('')}
                  className="absolute top-3 right-3 px-3 py-1.5 text-xs font-semibold rounded-lg bg-black/65 text-white hover:bg-black/80 cursor-pointer"
                >
                  Change
                </button>
              </div>
            ) : (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                className="aspect-square rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/50 flex flex-col items-center justify-center p-6 text-center"
              >
                <div className="flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-800 rounded-lg mb-5">
                  <button
                    type="button"
                    onClick={() => setSourceType('upload')}
                    className={`px-3 py-1 text-xs font-medium rounded-md flex items-center gap-1.5 cursor-pointer ${
                      sourceType === 'upload'
                        ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceType('url')}
                    className={`px-3 py-1 text-xs font-medium rounded-md flex items-center gap-1.5 cursor-pointer ${
                      sourceType === 'url'
                        ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                    URL
                  </button>
                </div>

                {sourceType === 'upload' ? (
                  <>
                    <ImagePlus
                      className="w-10 h-10 text-zinc-400 dark:text-zinc-500 mb-3"
                      strokeWidth={1.5}
                    />
                    <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-1">
                      Drop a photo here
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
                      JPEG, PNG, or WebP. Resized smoothly for fast loading.
                    </p>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={loadingImage}
                      onClick={() => fileRef.current?.click()}
                      className="px-4 py-2 text-xs font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-lg hover:opacity-90 cursor-pointer"
                    >
                      {loadingImage ? 'Preparing...' : 'Choose from device'}
                    </button>
                  </>
                ) : (
                  <div className="w-full max-w-xs space-y-2.5">
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://example.com/photo.jpg"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
                    />
                    <button
                      type="button"
                      onClick={handleApplyUrl}
                      className="w-full py-2 text-xs font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-lg hover:opacity-90 cursor-pointer"
                    >
                      Load photo
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Filters / Adjustments Studio */}
            {imageSource && !(mode === 'reel' && reelMediaType === 'video') && (
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-1 p-0.5 bg-zinc-100 dark:bg-zinc-900 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setEditorTab('filters')}
                      className={`px-3 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                        editorTab === 'filters'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white'
                          : 'text-zinc-500'
                      }`}
                    >
                      Filters
                    </button>
                    {isLocalUpload && (
                      <button
                        type="button"
                        onClick={() => setEditorTab('adjust')}
                        className={`px-3 py-1 text-[11px] font-semibold rounded-md flex items-center gap-1 cursor-pointer ${
                          editorTab === 'adjust'
                            ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white'
                            : 'text-zinc-500'
                        }`}
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        Adjust
                      </button>
                    )}
                  </div>

                  {editorTab === 'adjust' &&
                    (brightness !== 100 || contrast !== 100 || saturate !== 100) && (
                      <button
                        type="button"
                        onClick={handleResetAdjustments}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    )}
                </div>

                {editorTab === 'filters' ? (
                  <div className="grid grid-cols-3 gap-2">
                    {PHOTO_FILTERS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setFilter(preset.id)}
                        className={`rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                          filter === preset.id
                            ? 'border-zinc-900 dark:border-zinc-100 ring-1 ring-zinc-900 dark:ring-zinc-100'
                            : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
                        }`}
                      >
                        <div className="aspect-square overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                          <img
                            src={imageSource}
                            alt={preset.label}
                            className={`w-full h-full object-cover ${preset.className}`}
                          />
                        </div>
                        <span className="block py-1 text-[11px] font-medium text-center text-zinc-700 dark:text-zinc-300">
                          {preset.label}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800/70 rounded-xl p-3.5">
                    <div>
                      <div className="flex justify-between text-[11px] text-zinc-600 dark:text-zinc-400 mb-1 tabular-nums">
                        <span>Brightness</span>
                        <span>{brightness}%</span>
                      </div>
                      <input
                        type="range"
                        min={65}
                        max={140}
                        value={brightness}
                        onChange={(e) => setBrightness(Number(e.target.value))}
                        className="w-full accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-zinc-600 dark:text-zinc-400 mb-1 tabular-nums">
                        <span>Contrast</span>
                        <span>{contrast}%</span>
                      </div>
                      <input
                        type="range"
                        min={70}
                        max={150}
                        value={contrast}
                        onChange={(e) => setContrast(Number(e.target.value))}
                        className="w-full accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-zinc-600 dark:text-zinc-400 mb-1 tabular-nums">
                        <span>Saturation</span>
                        <span>{saturate}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={160}
                        value={saturate}
                        onChange={(e) => setSaturate(Number(e.target.value))}
                        className="w-full accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Metadata inputs */}
          <div className="p-5 flex flex-col gap-4">
            <div>
              <label
                htmlFor="create-caption"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
              >
                Caption
              </label>
              <textarea
                id="create-caption"
                rows={mode === 'post' ? 4 : 3}
                value={caption}
                onChange={(e) =>
                  setCaption(
                    e.target.value.slice(
                      0,
                      mode === 'post'
                        ? LIMITS.CAPTION_MAX
                        : mode === 'reel'
                          ? LIMITS.REEL_CAPTION_MAX
                          : LIMITS.STORY_CAPTION_MAX,
                    ),
                  )
                }
                placeholder={
                  mode === 'post'
                    ? 'Write a caption and add #hashtags...'
                    : mode === 'reel'
                      ? 'Describe your reel and add #hashtags...'
                      : 'Add a short note to your story...'
                }
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-400 resize-none"
              />
              <div className="flex items-center justify-between mt-1.5">
                <div className="flex items-center gap-0.5">
                  {CAPTION_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() =>
                        setCaption((prev) =>
                          (prev + emoji).slice(
                            0,
                            mode === 'post'
                              ? LIMITS.CAPTION_MAX
                              : mode === 'reel'
                                ? LIMITS.REEL_CAPTION_MAX
                                : LIMITS.STORY_CAPTION_MAX,
                          ),
                        )
                      }
                      className="w-7 h-7 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm cursor-pointer"
                      aria-label={`Insert ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                  {caption.length}/
                  {mode === 'post'
                    ? LIMITS.CAPTION_MAX
                    : mode === 'reel'
                      ? LIMITS.REEL_CAPTION_MAX
                      : LIMITS.STORY_CAPTION_MAX}
                </p>
              </div>
            </div>

            {mode === 'post' && (
              <>
                <div>
                  <label
                    htmlFor="create-location"
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                  >
                    Location
                  </label>
                  <input
                    id="create-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value.slice(0, LIMITS.LOCATION_MAX))}
                    placeholder="City or neighborhood"
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="create-category"
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                  >
                    Category
                  </label>
                  <select
                    id="create-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PostCategory)}
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-400"
                  >
                    {POST_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {mode === 'reel' && (
              <>
                <div>
                  <label
                    htmlFor="create-reel-audio"
                    className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                  >
                    <Music2 className="w-3.5 h-3.5" />
                    Audio label
                  </label>
                  <input
                    id="create-reel-audio"
                    type="text"
                    value={audioTitle}
                    onChange={(e) => setAudioTitle(e.target.value.slice(0, LIMITS.REEL_AUDIO_MAX))}
                    placeholder="Original audio"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-400"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {REEL_AUDIO_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAudioTitle(preset)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                          audioTitle === preset
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {reelMediaType === 'photo' && (
                  <>
                    <div>
                      <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                        Motion effect
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {REEL_MOTIONS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setReelMotion(m.id)}
                            className={`px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer transition-colors ${
                              reelMotion === m.id
                                ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                                : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 mb-1 tabular-nums">
                        <span className="font-medium">Loop duration</span>
                        <span>{reelDuration}s</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={30}
                        step={1}
                        value={reelDuration}
                        onChange={(e) => setReelDuration(Number(e.target.value))}
                        className="w-full accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
                      />
                    </div>
                  </>
                )}
              </>
            )}

            {error && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="mt-auto pt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  submitting ||
                  (mode === 'reel' && reelMediaType === 'video' ? !videoUrl : !imageSource)
                }
                className="px-5 py-2 text-sm font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-xl hover:opacity-90 disabled:opacity-40 cursor-pointer disabled:cursor-default"
              >
                {submitting
                  ? 'Sharing...'
                  : mode === 'post'
                    ? 'Share post'
                    : mode === 'reel'
                      ? 'Share reel'
                      : 'Share story'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
