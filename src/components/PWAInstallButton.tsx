import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

type PlatformTab = 'windows' | 'android' | 'ios';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export function PWAInstallButton({ compact = false, className = '' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);
  const [tab, setTab] = useState<PlatformTab>('windows');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua) || isIOS) setTab('ios');
    else if (/android/.test(ua)) setTab('android');
    else setTab('windows');
  }, [isIOS]);

  if (isInstalled) return null;

  const getShareUrl = () => window.location.origin;

  const handleDownloadWindowsShortcut = () => {
    const url = getShareUrl();
    const content = `[InternetShortcut]\r\nURL=${url}\r\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'PEDI.url';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };

  const handleCopyUrl = () => {
    navigator.clipboard
      ?.writeText(getShareUrl())
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        aria-label="Download PEDI(^_^) for Windows & Android"
        title="Get Windows & Android app"
        className={
          className ||
          `inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer ${
            compact ? 'px-3 py-1.5 text-xs font-semibold' : 'w-full px-3 py-2 text-xs font-semibold'
          }`
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? '' : 'hidden lg:inline whitespace-nowrap'}>Get App</span>
      </button>

      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Download PEDI(^_^)"
          onClick={() => setShowModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden animate-modal-in"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200/80 dark:border-zinc-800/80">
              <div className="flex items-center gap-3">
                <img
                  src="/icon.svg"
                  alt="PEDI(^_^)"
                  className="w-9 h-9 rounded-xl shrink-0"
                />
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 leading-tight">
                    Download PEDI(^_^)
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Windows desktop &amp; Android app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close"
                className="min-w-[34px] min-h-[34px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Platform Tabs */}
            <div className="grid grid-cols-3 gap-1 p-2 mx-4 mt-4 rounded-xl bg-zinc-100 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setTab('windows')}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  tab === 'windows'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Windows
              </button>
              <button
                type="button"
                onClick={() => setTab('android')}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  tab === 'android'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Android
              </button>
              <button
                type="button"
                onClick={() => setTab('ios')}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  tab === 'ios'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Share className="w-3.5 h-3.5" />
                iPhone
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              {tab === 'windows' && (
                <>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    Run <strong className="text-zinc-900 dark:text-white">PEDI(^_^)</strong> in its
                    own standalone Windows app window with Start Menu &amp; taskbar pinning—no extra
                    store download needed.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    {isInstallable ? (
                      <button
                        type="button"
                        onClick={install}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer hover:opacity-90"
                      >
                        <Download className="w-4 h-4" />
                        Install Windows App
                      </button>
                    ) : (
                      <a
                        href={getShareUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:opacity-90"
                      >
                        <ExternalLink className="w-4 h-4" />
                        Open in Browser to Install
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleDownloadWindowsShortcut}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      PEDI.url
                    </button>
                  </div>
                  <ol className="text-xs text-zinc-500 dark:text-zinc-400 space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Open the link above in <strong className="text-zinc-700 dark:text-zinc-200">Edge</strong> or <strong className="text-zinc-700 dark:text-zinc-200">Chrome</strong> on Windows.</li>
                    <li>Click the <strong className="text-zinc-700 dark:text-zinc-200">Install PEDI(^_^)</strong> icon in the address bar (or menu → <em>Install app</em>).</li>
                    <li>Pin it to your taskbar or launch from the downloaded <code className="text-[11px]">PEDI.url</code> shortcut.</li>
                  </ol>
                </>
              )}

              {tab === 'android' && (
                <>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    Install <strong className="text-zinc-900 dark:text-white">PEDI(^_^)</strong> on
                    Android as a fullscreen app with its own home-screen icon, app drawer entry,
                    group chats, and voice/video calls.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    {isInstallable ? (
                      <button
                        type="button"
                        onClick={install}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer hover:opacity-90"
                      >
                        <Download className="w-4 h-4" />
                        Install Android App
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleCopyUrl}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer hover:opacity-90"
                      >
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {copied ? 'Link copied!' : 'Copy Android App Link'}
                      </button>
                    )}
                    <a
                      href={getShareUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open
                    </a>
                  </div>
                  <ol className="text-xs text-zinc-500 dark:text-zinc-400 space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Open the app link in <strong className="text-zinc-700 dark:text-zinc-200">Chrome</strong> on your Android phone.</li>
                    <li>Tap the <strong className="text-zinc-700 dark:text-zinc-200">⋮ menu</strong> (top right).</li>
                    <li>Tap <strong className="text-zinc-700 dark:text-zinc-200">Install app</strong> or <strong className="text-zinc-700 dark:text-zinc-200">Add to Home screen</strong>.</li>
                  </ol>
                </>
              )}

              {tab === 'ios' && (
                <>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    Add <strong className="text-zinc-900 dark:text-white">PEDI(^_^)</strong> to your
                    iPhone or iPad Home Screen for a fullscreen app experience.
                  </p>
                  <ol className="text-xs text-zinc-600 dark:text-zinc-300 space-y-2 list-decimal list-inside leading-relaxed">
                    <li>Open the shared link in <strong className="text-zinc-900 dark:text-white">Safari</strong>.</li>
                    <li>Tap <strong className="text-zinc-900 dark:text-white">Share</strong> in the bottom toolbar.</li>
                    <li>Tap <strong className="text-zinc-900 dark:text-white">Add to Home Screen</strong>, then <strong className="text-zinc-900 dark:text-white">Add</strong>.</li>
                  </ol>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Link copied!' : 'Copy App Link for Safari'}
                  </button>
                </>
              )}

              <p className="text-[11px] text-zinc-400 dark:text-zinc-500 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                Installs directly via Chrome/Edge as a lightweight standalone app (no separate .exe or .apk file needed).
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
