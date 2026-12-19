import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  Edit3,
  Heart,
  ListPlus,
  MoreVertical,
  Pause,
  Play,
  PlusCircle,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatDuration } from '../lib/formatters';
import { Playlist, SongItemMenuMode, SongTapAction, Track } from '../types/music';
import { CoverArt } from './CoverArt';

interface TrackRowProps {
  track: Track;
  index: number;
  isActive: boolean;
  isPlaying: boolean;
  playlists: Playlist[];
  onPlay: () => void;
  onTogglePlay?: () => void;
  onRestart?: () => void;
  onPlayNext: () => void;
  onAddToQueue: () => void;
  onToggleFavorite: () => void;
  onAddToPlaylist: (playlistId: string) => void;
  onEdit: () => void;
  onFetchMetadata?: () => void;
  onDelete: () => void;
  removeFromPlaylistLabel?: string;
  onRemoveFromPlaylist?: () => void;
  isPivot?: boolean;
  menuMode?: SongItemMenuMode;
  tapAction?: SongTapAction;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

interface MenuCoords {
  right: number;
  top?: number;
  bottom?: number;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  isActive,
  isPlaying,
  playlists,
  onPlay,
  onTogglePlay,
  onRestart,
  onPlayNext,
  onAddToQueue,
  onToggleFavorite,
  onAddToPlaylist,
  onEdit,
  onFetchMetadata,
  onDelete,
  removeFromPlaylistLabel,
  onRemoveFromPlaylist,
  isPivot = false,
  menuMode = 'accordion',
  tapAction = 'expand',
  isExpanded,
  onToggleExpand,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuCoords, setMenuCoords] = useState<MenuCoords | null>(null);
  const [localExpanded, setLocalExpanded] = useState(false);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuBoxRef = useRef<HTMLDivElement | null>(null);

  const isControlledAccordion = typeof isExpanded === 'boolean' && typeof onToggleExpand === 'function';
  const isAccordionMode = menuMode === 'accordion';
  const isAccordionOpen = isAccordionMode && (isControlledAccordion ? Boolean(isExpanded) : localExpanded);
  const prevAccordionOpenRef = useRef(false);

  const toggleAccordion = () => {
    if (isControlledAccordion && onToggleExpand) {
      onToggleExpand();
    } else {
      setLocalExpanded((prev) => !prev);
    }
  };

  const closeAccordion = () => {
    if (!isAccordionOpen) return;
    if (isControlledAccordion && onToggleExpand) {
      onToggleExpand();
    } else {
      setLocalExpanded(false);
    }
  };

  useEffect(() => {
    if (!isAccordionMode && menuOpen) return;
    if (isAccordionMode && menuOpen) {
      setMenuOpen(false);
    }
  }, [isAccordionMode, menuOpen]);

  useEffect(() => {
    const justOpened = isAccordionOpen && !prevAccordionOpenRef.current;
    prevAccordionOpenRef.current = isAccordionOpen;
    if (!justOpened || !rowRef.current) return;

    const raf = window.requestAnimationFrame(() => {
      const el = rowRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const bottomReserve = window.innerWidth < 1024 ? 148 : 104;
      if (rect.bottom > window.innerHeight - bottomReserve) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isAccordionOpen]);

  const openMenu = () => {
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    const rect = menuBtnRef.current?.getBoundingClientRect();
    if (rect) {
      const bottomReserved = window.innerWidth < 1024 ? 148 : 104;
      const usableHeight = Math.max(240, window.innerHeight - bottomReserved);
      const spaceBelow = usableHeight - rect.bottom;
      const openAbove = spaceBelow < 260 && rect.top > 180;
      const right = Math.max(12, window.innerWidth - rect.right);
      setMenuCoords(
        openAbove
          ? { right, bottom: Math.max(bottomReserved + 8, window.innerHeight - rect.top + 6) }
          : { right, top: Math.max(12, Math.min(usableHeight - 220, rect.bottom + 6)) }
      );
    } else {
      setMenuCoords({ right: 16, top: 80 });
    }
    setMenuOpen(true);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onScroll = (e: Event) => {
      if (menuBoxRef.current && e.target instanceof Node && menuBoxRef.current.contains(e.target)) {
        return;
      }
      setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [menuOpen]);

  const handlePrimaryRowClick = () => {
    if (isAccordionMode) {
      if (tapAction === 'expand') {
        toggleAccordion();
        return;
      }
      if (tapAction === 'play-and-expand') {
        if (!isAccordionOpen) {
          onPlay();
          toggleAccordion();
        } else if (!isActive) {
          onPlay();
        } else {
          toggleAccordion();
        }
        return;
      }
    }
    onPlay();
  };

  const userPlaylists = playlists.filter((pl) => !pl.isSmart);
  const accordionBtnClass = `min-h-[38px] px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors border ${
    isPivot ? 'rounded-none' : 'rounded-lg'
  }`;

  return (
    <div
      ref={rowRef}
      className={`group relative transition-colors ${
        menuOpen || isAccordionOpen
          ? 'z-30'
          : '[content-visibility:auto] [contain-intrinsic-size:auto_64px]'
      } ${isPivot ? 'rounded-none' : 'rounded-xl'} ${
        isAccordionOpen
          ? isPivot
            ? 'bg-zinc-50 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/20'
            : 'bg-zinc-50/90 dark:bg-[#161922]/90 border border-zinc-200 dark:border-white/10'
          : isActive
            ? 'bg-[var(--accent-tint)]'
            : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.04]'
      }`}
    >
      <div className="flex items-center gap-3 px-3 sm:px-4 min-h-[64px] py-2">
        {/* Index / Play button (Desktop Modern) */}
        {!isPivot && (
          <button
            type="button"
            onClick={onPlay}
            className="hidden sm:flex w-8 h-8 items-center justify-center rounded-lg text-xs font-mono-nums text-zinc-500 hover:text-zinc-900 dark:hover:text-white shrink-0"
            aria-label={`Play ${track.title}`}
          >
            {isActive && isPlaying ? (
              <span className="text-[var(--accent-primary)] font-semibold">▶</span>
            ) : (
              <span className="group-hover:hidden">{index + 1}</span>
            )}
            {!(isActive && isPlaying) && (
              <Play className="hidden group-hover:block w-3.5 h-3.5 fill-current text-zinc-900 dark:text-white" />
            )}
          </button>
        )}

        {/* Cover art button — plays track, or toggles play/pause when active */}
        <button
          type="button"
          onClick={() => {
            if (isActive && onTogglePlay) {
              onTogglePlay();
            } else {
              onPlay();
            }
          }}
          aria-label={
            isActive && isPlaying
              ? `Pause ${track.title}`
              : `Play ${track.title}`
          }
          className={`relative shrink-0 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
            isPivot ? 'rounded-none' : 'rounded-xl'
          }`}
        >
          <CoverArt
            src={track.coverArt}
            alt={track.album}
            accentColor={track.accentColor}
            className={isPivot ? 'w-14 h-14 rounded-none' : 'w-11 h-11 rounded-xl'}
            iconSize={isPivot ? 'w-5 h-5' : 'w-4 h-4'}
          />
          {isActive ? (
            <div
              className={`absolute inset-0 bg-black/40 flex items-center justify-center ${
                isPivot ? '' : 'sm:hidden'
              }`}
              aria-hidden="true"
            >
              <div
                className={`w-7 h-7 rounded-full border-2 border-white bg-black/75 flex items-center justify-center shadow-md ${
                  isPlaying ? 'opacity-100' : 'opacity-85'
                }`}
              >
                {isPlaying ? (
                  <Pause className="w-3 h-3 fill-white text-white" />
                ) : (
                  <Play className="w-3 h-3 fill-white text-white ml-0.5" />
                )}
              </div>
            </div>
          ) : isAccordionMode && tapAction === 'expand' ? (
            <span
              className={`absolute bottom-1 right-1 w-4 h-4 bg-black/75 border border-white/75 flex items-center justify-center shadow ${
                isPivot ? 'rounded-none' : 'rounded'
              }`}
              aria-hidden="true"
            >
              <Play className="w-2.5 h-2.5 fill-white text-white ml-0.5" />
            </span>
          ) : null}
        </button>

        {/* Main clickable title/artist area */}
        <button
          type="button"
          onClick={handlePrimaryRowClick}
          aria-expanded={isAccordionMode && tapAction !== 'play' ? isAccordionOpen : undefined}
          className="flex items-center min-w-0 flex-1 text-left py-1 focus-visible:outline-none"
        >
          <div className="min-w-0 flex-1">
            <p
              className={`truncate ${
                isPivot ? 'text-base font-normal leading-snug' : 'text-sm font-semibold'
              } ${
                isActive
                  ? 'text-[var(--accent-soft)]'
                  : 'text-zinc-900 dark:text-white'
              }`}
            >
              {track.title}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
              {track.artist} <span aria-hidden="true">·</span> {track.album}
            </p>
          </div>
        </button>

        {/* Desktop format & duration + Mobile duration (shown in 3-dot mode only) */}
        {!isAccordionMode && (
          <>
            <div className="hidden md:flex items-center gap-3 text-xs font-mono-nums text-zinc-500 shrink-0">
              <span>{track.format}</span>
              <span className="w-12 text-right text-zinc-500 dark:text-zinc-400">{formatDuration(track.duration)}</span>
            </div>

            <span className="md:hidden text-xs font-mono-nums text-zinc-500 shrink-0">
              {formatDuration(track.duration)}
            </span>
          </>
        )}

        {/* Quick actions */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleFavorite}
            className={`min-h-[44px] min-w-[40px] flex items-center justify-center transition-colors ${
              isPivot ? 'rounded-none' : 'rounded-lg'
            } ${
              track.isFavorite
                ? 'text-[var(--accent-primary)]'
                : isAccordionOpen
                  ? 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  : 'text-zinc-400 dark:text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-200 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
            }`}
            aria-label={track.isFavorite ? 'Remove favorite' : 'Add favorite'}
          >
            <Heart className={`w-4 h-4 ${track.isFavorite ? 'fill-current' : ''}`} />
          </button>

          {isAccordionMode ? (
            <button
              type="button"
              onClick={toggleAccordion}
              className={`min-h-[44px] min-w-[40px] flex items-center justify-center transition-colors ${
                isPivot ? 'rounded-none' : 'rounded-lg'
              } ${
                isAccordionOpen
                  ? 'text-[var(--accent-primary)] bg-black/[0.05] dark:bg-white/[0.08]'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.06]'
              }`}
              aria-label={isAccordionOpen ? `Collapse options for ${track.title}` : `Expand options for ${track.title}`}
              aria-expanded={isAccordionOpen}
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  isAccordionOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          ) : (
            <div className="relative">
              <button
                ref={menuBtnRef}
                type="button"
                onClick={openMenu}
                className={`min-h-[44px] min-w-[40px] flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.06] ${
                  isPivot ? 'rounded-none' : 'rounded-lg'
                }`}
                aria-label={`Actions for ${track.title}`}
                aria-expanded={menuOpen}
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {menuOpen &&
                menuCoords &&
                typeof document !== 'undefined' &&
                createPortal(
                  <div data-no-pivot-swipe="true">
                    <div
                      className="fixed inset-0 z-[70]"
                      onClick={() => setMenuOpen(false)}
                      aria-hidden="true"
                    />
                    <div
                      ref={menuBoxRef}
                      role="menu"
                      aria-label={`Actions for ${track.title}`}
                      style={{
                        right: `${menuCoords.right}px`,
                        ...(menuCoords.top !== undefined ? { top: `${menuCoords.top}px` } : {}),
                        ...(menuCoords.bottom !== undefined ? { bottom: `${menuCoords.bottom}px` } : {}),
                      }}
                      className={`fixed z-[80] w-56 max-h-[min(56vh,360px)] overflow-y-auto bg-white dark:bg-[#161922] border border-zinc-200 dark:border-white/15 shadow-2xl p-1.5 space-y-0.5 ${
                        isPivot ? 'rounded-none' : 'rounded-xl'
                      }`}
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onPlayNext();
                        }}
                        className="w-full min-h-[42px] px-3 rounded-lg text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2.5"
                      >
                        <ListPlus className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                        <span>Play Next</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onAddToQueue();
                        }}
                        className="w-full min-h-[42px] px-3 rounded-lg text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2.5"
                      >
                        <PlusCircle className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                        <span>Add to Queue</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onEdit();
                        }}
                        className="w-full min-h-[42px] px-3 rounded-lg text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2.5"
                      >
                        <Edit3 className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                        <span>Edit Track Info</span>
                      </button>
                      {onFetchMetadata && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            onFetchMetadata();
                          }}
                          className="w-full min-h-[42px] px-3 rounded-lg text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2.5"
                        >
                          <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
                          <span>Fetch Metadata &amp; Art</span>
                        </button>
                      )}

                      {userPlaylists.length > 0 && (
                        <div className="pt-1 mt-1 border-t border-zinc-200 dark:border-white/[0.08]">
                          <p className="px-3 py-1 text-[11px] font-medium text-zinc-500">
                            Add to Playlist
                          </p>
                          {userPlaylists.map((pl) => (
                            <button
                              key={pl.id}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMenuOpen(false);
                                onAddToPlaylist(pl.id);
                              }}
                              className="w-full min-h-[38px] px-3 rounded-lg text-left text-xs text-zinc-600 dark:text-zinc-300 hover:bg-black/[0.05] dark:hover:bg-white/[0.07] truncate"
                            >
                              {pl.name}
                            </button>
                          ))}
                        </div>
                      )}

                      {onRemoveFromPlaylist && removeFromPlaylistLabel && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            onRemoveFromPlaylist();
                          }}
                          className="w-full min-h-[42px] px-3 rounded-lg text-left text-xs font-medium text-amber-600 dark:text-amber-300 hover:bg-amber-500/10 flex items-center gap-2.5 border-t border-zinc-200 dark:border-white/[0.08] mt-1 pt-1"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>{removeFromPlaylistLabel}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onDelete();
                        }}
                        className="w-full min-h-[42px] px-3 rounded-lg text-left text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 border-t border-zinc-200 dark:border-white/[0.08] mt-1 pt-1"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Delete from Vault</span>
                      </button>
                    </div>
                  </div>,
                  document.body
                )}
            </div>
          )}
        </div>
      </div>

      {/* Inline Accordion Action Drawer */}
      {isAccordionOpen && (
        <div
          data-no-pivot-swipe="true"
          role="region"
          aria-label={`Options for ${track.title}`}
          className="border-t border-zinc-200/80 dark:border-white/[0.08] px-3 sm:px-4 py-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-nums text-zinc-500 dark:text-zinc-400">
            <span className="truncate">
              {track.format}
              {track.bitrateKbps ? ` · ${track.bitrateKbps} kbps` : ''}
              {track.sampleRate ? ` · ${(track.sampleRate / 1000).toFixed(1).replace(/\.0$/, '')} kHz` : ''}
              {track.year ? ` · ${track.year}` : ''}
            </span>
            <span className="shrink-0">
              {formatDuration(track.duration)} · {track.playCount} {track.playCount === 1 ? 'play' : 'plays'}
            </span>
          </div>

          {/* Primary playback controls (Play / Pause alternating + Restart) */}
          <div className="flex items-center gap-2">
            {isActive ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (onTogglePlay) {
                      onTogglePlay();
                    } else {
                      onPlay();
                    }
                  }}
                  className={`${accordionBtnClass} flex-1 min-h-[42px] bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] border-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold`}
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4 fill-current" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onRestart) {
                      onRestart();
                    } else {
                      onPlay();
                    }
                  }}
                  className={`${accordionBtnClass} flex-1 min-h-[42px] bg-white dark:bg-[#12151C] hover:bg-zinc-100 dark:hover:bg-white/[0.08] border-zinc-200 dark:border-white/15 text-zinc-900 dark:text-white font-semibold`}
                >
                  <RotateCcw className="w-4 h-4 text-[var(--accent-primary)]" />
                  <span>Restart</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onPlay}
                className={`${accordionBtnClass} flex-1 min-h-[42px] bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] border-[var(--accent-primary)] text-[var(--accent-contrast)] font-semibold`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play</span>
              </button>
            )}
          </div>

          {/* Stacked action menu below playback buttons */}
          <div
            role="menu"
            aria-label={`More actions for ${track.title}`}
            className={`border border-zinc-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-[#0E1117]/80 divide-y divide-zinc-200/70 dark:divide-white/[0.06] overflow-hidden ${
              isPivot ? 'rounded-none' : 'rounded-xl'
            }`}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                closeAccordion();
                onPlayNext();
              }}
              className="w-full min-h-[42px] px-3.5 text-left text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] flex items-center gap-3 transition-colors"
            >
              <ListPlus className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
              <span>Play Next</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                closeAccordion();
                onAddToQueue();
              }}
              className="w-full min-h-[42px] px-3.5 text-left text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] flex items-center gap-3 transition-colors"
            >
              <PlusCircle className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
              <span>Add to Queue</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                closeAccordion();
                onEdit();
              }}
              className="w-full min-h-[42px] px-3.5 text-left text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] flex items-center gap-3 transition-colors"
            >
              <Edit3 className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
              <span>Edit Track Info</span>
            </button>

            {onFetchMetadata && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeAccordion();
                  onFetchMetadata();
                }}
                className="w-full min-h-[42px] px-3.5 text-left text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] flex items-center gap-3 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                <span>Fetch Metadata &amp; Art</span>
              </button>
            )}

            {userPlaylists.length > 0 && (
              <div className="bg-zinc-50/70 dark:bg-white/[0.02]">
                <p className="px-3.5 pt-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Add to Playlist
                </p>
                <div className="divide-y divide-zinc-200/50 dark:divide-white/[0.04]">
                  {userPlaylists.map((pl) => {
                    const alreadyInPlaylist = pl.trackIds.includes(track.id);
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeAccordion();
                          onAddToPlaylist(pl.id);
                        }}
                        className="w-full min-h-[38px] px-3.5 text-left text-xs text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] flex items-center justify-between gap-2 transition-colors"
                      >
                        <span className="truncate">{pl.name}</span>
                        {alreadyInPlaylist && (
                          <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {onRemoveFromPlaylist && removeFromPlaylistLabel && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeAccordion();
                  onRemoveFromPlaylist();
                }}
                className="w-full min-h-[42px] px-3.5 text-left text-xs font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 flex items-center gap-3 transition-colors"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>{removeFromPlaylistLabel}</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                closeAccordion();
                onDelete();
              }}
              className="w-full min-h-[42px] px-3.5 text-left text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-3 transition-colors"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Delete from Vault</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

