import React from 'react';
import { Download, ExternalLink, ShieldCheck, X } from 'lucide-react';
import { GitHubReleaseUpdateInfo } from '../lib/appUpdates';
import { formatBytes } from '../lib/formatters';
import { UiTheme } from '../types/music';

interface UpdatePromptModalProps {
  isOpen: boolean;
  currentTag: string;
  release: GitHubReleaseUpdateInfo | null;
  uiTheme: UiTheme;
  onDismissForSession: () => void;
  onSkipVersion: (tag: string) => void;
}

export const UpdatePromptModal: React.FC<UpdatePromptModalProps> = ({
  isOpen,
  currentTag,
  release,
  uiTheme,
  onDismissForSession,
  onSkipVersion,
}) => {
  if (!isOpen || !release) return null;

  const isPivot = uiTheme === 'pivot';
  const primaryHref = release.apkDownloadUrl ?? release.releasePageUrl;
  const hasDirectApk = Boolean(release.apkDownloadUrl);
  const formattedDate = release.publishedAt
    ? new Date(release.publishedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-prompt-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismissForSession();
      }}
    >
      <div
        className={`w-full max-w-md border shadow-2xl overflow-hidden ${
          isPivot
            ? 'rounded-none bg-white dark:bg-[#090A0D] border-zinc-300 dark:border-white/25'
            : 'rounded-2xl bg-white dark:bg-[#111318] border-zinc-200 dark:border-white/10'
        }`}
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-zinc-200 dark:border-white/[0.08]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 shrink-0 bg-[var(--accent-tint)] border border-[var(--accent-border)] flex items-center justify-center ${
                isPivot ? 'rounded-none' : 'rounded-xl'
              }`}
            >
              <Download className="w-5 h-5 text-[var(--accent-primary)]" />
            </div>
            <div className="min-w-0">
              <h2
                id="update-prompt-title"
                className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-white truncate"
              >
                Update Available
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                A new SongPoint APK is ready on GitHub
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissForSession}
            aria-label="Close update prompt"
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors ${
              isPivot ? 'rounded-none' : 'rounded-xl'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div
            className={`p-3.5 bg-zinc-100 dark:bg-[#0D0F14] border border-zinc-200 dark:border-white/[0.07] space-y-2 ${
              isPivot ? 'rounded-none' : 'rounded-xl'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-zinc-500 dark:text-zinc-400">Installed build</span>
              <span className="font-mono-nums font-semibold text-zinc-700 dark:text-zinc-300">
                {currentTag}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-zinc-500 dark:text-zinc-400">Latest release</span>
              <span className="font-mono-nums font-bold text-[var(--accent-soft)]">
                {release.tagName}
              </span>
            </div>
            {(formattedDate || release.apkSizeBytes) && (
              <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 pt-1 border-t border-zinc-200/80 dark:border-white/[0.06]">
                <span>{formattedDate ? `Published ${formattedDate}` : 'Signed Release APK'}</span>
                {release.apkSizeBytes ? (
                  <span className="font-mono-nums">{formatBytes(release.apkSizeBytes)}</span>
                ) : null}
              </div>
            )}
          </div>

          {release.sha256 && (
            <div className="flex items-start gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 mt-0.5" />
              <span className="font-mono-nums break-all leading-relaxed">
                SHA-256: {release.sha256.slice(0, 16)}…{release.sha256.slice(-16)}
              </span>
            </div>
          )}

          <div className="space-y-2 pt-1">
            <a
              href={primaryHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onDismissForSession}
              className={`w-full min-h-[44px] px-4 bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                isPivot ? 'rounded-none' : 'rounded-xl'
              }`}
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{hasDirectApk ? 'Download APK from GitHub' : 'Open Release on GitHub'}</span>
            </a>

            {hasDirectApk && (
              <a
                href={release.releasePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`w-full min-h-[40px] px-4 bg-zinc-100 dark:bg-white/[0.05] hover:bg-zinc-200 dark:hover:bg-white/[0.09] border border-zinc-200 dark:border-white/[0.08] text-zinc-800 dark:text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  isPivot ? 'rounded-none' : 'rounded-xl'
                }`}
              >
                <span>View Release Notes on GitHub</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => onSkipVersion(release.tagName)}
              className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white py-1 transition-colors"
            >
              Skip {release.tagName}
            </button>
            <button
              type="button"
              onClick={onDismissForSession}
              className="text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:text-zinc-900 dark:hover:text-white py-1 transition-colors"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
