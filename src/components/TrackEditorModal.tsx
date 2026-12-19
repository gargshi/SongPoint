import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileAudio,
  ImagePlus,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildDefaultSearchQuery,
  OnlineMetadataCandidate,
  resolveCandidateToMetadataUpdate,
  searchTrackMetadataOnline,
} from '../lib/metadataLookup';
import { ParsedTags, resizeImageFileToDataUrl } from '../lib/metadataParser';
import { canWriteTagsForTrack } from '../lib/metadataWriter';
import { Track, TrackMetadataUpdate, UiTheme } from '../types/music';
import { CoverArt } from './CoverArt';

interface TrackEditorModalProps {
  track: Track | null;
  uiTheme?: UiTheme;
  canWriteNativeFile?: boolean;
  onReadOriginalFileTags?: (trackId: string) => Promise<ParsedTags | null>;
  onSave: (
    trackId: string,
    update: TrackMetadataUpdate,
    options?: { writeToFile?: boolean }
  ) => Promise<void>;
  onDownloadTaggedFile?: (trackId: string, update: TrackMetadataUpdate) => Promise<void>;
  onClose: () => void;
}

interface EditorSnapshot {
  title: string;
  artist: string;
  album: string;
  albumArtist: string;
  genre: string;
  year: string;
  trackNumber: string;
  coverArt?: string;
}

export const TrackEditorModal: React.FC<TrackEditorModalProps> = ({
  track,
  uiTheme = 'pivot',
  canWriteNativeFile = false,
  onReadOriginalFileTags,
  onSave,
  onDownloadTaggedFile,
  onClose,
}) => {
  const isPivot = uiTheme === 'pivot';
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [albumArtist, setAlbumArtist] = useState('');
  const [genre, setGenre] = useState('');
  const [year, setYear] = useState('');
  const [trackNumber, setTrackNumber] = useState('0');
  const [coverArt, setCoverArt] = useState<string | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [writeToFile, setWriteToFile] = useState(true);

  const [initialSnapshot, setInitialSnapshot] = useState<EditorSnapshot | null>(null);
  const [fileTagsSnapshot, setFileTagsSnapshot] = useState<EditorSnapshot | null>(null);
  const [fileTagsSource, setFileTagsSource] = useState<'file' | 'track'>('track');

  // On-demand online metadata lookup state
  const [lookupQuery, setLookupQuery] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [applyingCandidateId, setApplyingCandidateId] = useState<string | null>(null);
  const [appliedCandidateId, setAppliedCandidateId] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResults, setLookupResults] = useState<OnlineMetadataCandidate[]>([]);

  const artInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!track) return;
    const snap: EditorSnapshot = {
      title: track.title,
      artist: track.artist,
      album: track.album,
      albumArtist: track.albumArtist || track.artist,
      genre: track.genre || '',
      year: track.year || '',
      trackNumber: String(track.trackNumber || 0),
      coverArt: track.coverArt,
    };
    setInitialSnapshot(snap);
    setFileTagsSnapshot(null);
    setFileTagsSource('track');

    setTitle(snap.title);
    setArtist(snap.artist);
    setAlbum(snap.album);
    setAlbumArtist(snap.albumArtist);
    setGenre(snap.genre);
    setYear(snap.year);
    setTrackNumber(snap.trackNumber);
    setCoverArt(snap.coverArt);
    setWriteToFile(canWriteTagsForTrack(track));
    setLookupQuery(buildDefaultSearchQuery(track));
    setLookupResults([]);
    setLookupError(null);
    setAppliedCandidateId(null);
    setApplyingCandidateId(null);

    if (!onReadOriginalFileTags) return;
    let cancelled = false;
    void onReadOriginalFileTags(track.id)
      .then((parsed) => {
        if (cancelled || !parsed) return;
        const hasAny =
          Boolean(parsed.title) ||
          Boolean(parsed.artist) ||
          Boolean(parsed.album) ||
          Boolean(parsed.albumArtist) ||
          Boolean(parsed.genre) ||
          Boolean(parsed.year) ||
          Boolean(parsed.trackNumber) ||
          Boolean(parsed.coverArt);
        if (!hasAny) return;
        setFileTagsSnapshot({
          title: parsed.title ?? snap.title,
          artist: parsed.artist ?? snap.artist,
          album: parsed.album ?? snap.album,
          albumArtist: parsed.albumArtist ?? parsed.artist ?? snap.albumArtist,
          genre: parsed.genre ?? snap.genre,
          year: parsed.year ?? snap.year,
          trackNumber: String(parsed.trackNumber ?? (parseInt(snap.trackNumber, 10) || 0)),
          coverArt: parsed.coverArt ?? snap.coverArt,
        });
        setFileTagsSource('file');
      })
      .catch(() => {
        // Ignore read error and keep track snapshot
      });

    return () => {
      cancelled = true;
    };
  }, [track, onReadOriginalFileTags]);

  const baseline = fileTagsSnapshot ?? initialSnapshot;

  const changedFields = useMemo(() => {
    if (!baseline) {
      return {
        title: false,
        artist: false,
        album: false,
        albumArtist: false,
        genre: false,
        year: false,
        trackNumber: false,
        coverArt: false,
        any: false,
      };
    }
    const c = {
      title: title.trim() !== baseline.title.trim(),
      artist: artist.trim() !== baseline.artist.trim(),
      album: album.trim() !== baseline.album.trim(),
      albumArtist: albumArtist.trim() !== baseline.albumArtist.trim(),
      genre: genre.trim() !== baseline.genre.trim(),
      year: year.trim() !== baseline.year.trim(),
      trackNumber: String(parseInt(trackNumber, 10) || 0) !== String(parseInt(baseline.trackNumber, 10) || 0),
      coverArt: (coverArt ?? '') !== (baseline.coverArt ?? ''),
    };
    return {
      ...c,
      any:
        c.title ||
        c.artist ||
        c.album ||
        c.albumArtist ||
        c.genre ||
        c.year ||
        c.trackNumber ||
        c.coverArt,
    };
  }, [baseline, title, artist, album, albumArtist, genre, year, trackNumber, coverArt]);

  if (!track) return null;

  const supportsTagWrite = canWriteTagsForTrack(track);

  const buildCurrentUpdate = (): TrackMetadataUpdate => ({
    title: title.trim() || track.title,
    artist: artist.trim() || 'Unknown Artist',
    album: album.trim() || 'Local Collection',
    albumArtist: albumArtist.trim() || artist.trim() || 'Unknown Artist',
    genre: genre.trim() || 'Local Audio',
    year: year.trim(),
    trackNumber: parseInt(trackNumber, 10) || 0,
    coverArt,
  });

  const handleRevertToOriginal = () => {
    if (!baseline) return;
    setTitle(baseline.title);
    setArtist(baseline.artist);
    setAlbum(baseline.album);
    setAlbumArtist(baseline.albumArtist);
    setGenre(baseline.genre);
    setYear(baseline.year);
    setTrackNumber(baseline.trackNumber);
    setCoverArt(baseline.coverArt);
    setAppliedCandidateId(null);
  };

  const handleArtUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const resized = await resizeImageFileToDataUrl(file, 600);
    setCoverArt(resized);
  };

  const handleApplyCandidate = async (candidate: OnlineMetadataCandidate) => {
    setApplyingCandidateId(candidate.id);
    setLookupError(null);
    try {
      const resolved = await resolveCandidateToMetadataUpdate(candidate, coverArt);
      setTitle(resolved.title);
      setArtist(resolved.artist);
      setAlbum(resolved.album);
      setAlbumArtist(resolved.albumArtist);
      setGenre(resolved.genre);
      setYear(resolved.year);
      setTrackNumber(String(resolved.trackNumber || 0));
      if (resolved.coverArt) {
        setCoverArt(resolved.coverArt);
      }
      setAppliedCandidateId(candidate.id);
    } finally {
      setApplyingCandidateId(null);
    }
  };

  const handleFetchOnline = async () => {
    const query = lookupQuery.trim() || buildDefaultSearchQuery(track);
    if (!query) return;
    setIsLookingUp(true);
    setLookupError(null);
    setAppliedCandidateId(null);
    try {
      const candidates = await searchTrackMetadataOnline(query, {
        title,
        artist,
        album,
      });
      setLookupResults(candidates);
      if (candidates.length === 0) {
        setLookupError('No matching tracks found online. Try editing the search keywords above.');
      } else {
        await handleApplyCandidate(candidates[0]);
      }
    } catch (err) {
      setLookupResults([]);
      setLookupError(
        err instanceof Error ? err.message : 'Unable to fetch online metadata right now.'
      );
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleDownload = async () => {
    if (!onDownloadTaggedFile || isDownloading) return;
    setIsDownloading(true);
    try {
      await onDownloadTaggedFile(track.id, buildCurrentUpdate());
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave(track.id, buildCurrentUpdate(), {
        writeToFile: supportsTagWrite && writeToFile,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const renderOriginalHint = (isChanged: boolean, originalValue: string | undefined) => {
    if (!isChanged) return null;
    const label = fileTagsSource === 'file' ? 'File original' : 'Original';
    return (
      <span className="block text-[11px] text-amber-700 dark:text-amber-300/90 truncate">
        {label}: {originalValue && originalValue.trim() ? originalValue : '(empty)'}
      </span>
    );
  };

  const inputClass = `w-full min-h-[44px] px-3 bg-zinc-50 dark:bg-[#090A0D] border border-zinc-300 dark:border-white/10 text-sm text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--accent-primary)] ${
    isPivot ? 'rounded-none' : 'rounded-xl'
  }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 dark:bg-black/75 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Track Metadata"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className={`w-full sm:max-w-lg border border-zinc-200 dark:border-white/10 p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto pb-safe ${
          isPivot
            ? 'rounded-none bg-white dark:bg-black'
            : 'rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#12151C]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">Edit Track Info</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-[260px]">{track.fileName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.06] shrink-0 ${
              isPivot ? 'rounded-none' : 'rounded-xl'
            }`}
            aria-label="Close editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cover Art Picker */}
        <div className="flex items-center gap-4">
          <CoverArt
            src={coverArt}
            alt={album}
            accentColor={track.accentColor}
            className={`w-20 h-20 shrink-0 ${isPivot ? 'rounded-none' : 'rounded-xl'}`}
            iconSize="w-7 h-7"
          />
          <div className="space-y-2 min-w-0">
            <input
              ref={artInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleArtUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => artInputRef.current?.click()}
              className={`min-h-[40px] px-3.5 bg-black/[0.05] dark:bg-white/[0.06] hover:bg-black/[0.09] dark:hover:bg-white/[0.1] border border-zinc-300 dark:border-white/10 text-xs font-medium text-zinc-900 dark:text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                isPivot ? 'rounded-none' : 'rounded-xl'
              }`}
            >
              <ImagePlus className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>Change Album Art</span>
            </button>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {coverArt && (
                <button
                  type="button"
                  onClick={() => setCoverArt(undefined)}
                  className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                >
                  Remove artwork
                </button>
              )}
              {changedFields.coverArt && baseline && (
                <button
                  type="button"
                  onClick={() => setCoverArt(baseline.coverArt)}
                  className="text-xs font-medium text-amber-700 dark:text-amber-300 hover:underline inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Restore original art</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* On-Demand Online Metadata Lookup */}
        <div
          className={`p-3.5 bg-zinc-50 dark:bg-[#0D0F14] border border-zinc-200 dark:border-white/[0.08] space-y-2.5 ${
            isPivot ? 'rounded-none' : 'rounded-xl'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                  Auto-Fetch Metadata &amp; Album Art
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Search iTunes &amp; MusicBrainz to fill singer, album, year &amp; cover art
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleFetchOnline();
                  }
                }}
                placeholder="Song title or singer name..."
                aria-label="Metadata search query"
                className={`w-full min-h-[40px] pl-8 pr-3 bg-white dark:bg-[#12151C] border border-zinc-300 dark:border-white/10 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--accent-primary)] ${
                  isPivot ? 'rounded-none' : 'rounded-xl'
                }`}
              />
            </div>
            <button
              type="button"
              onClick={() => void handleFetchOnline()}
              disabled={isLookingUp}
              className={`min-h-[40px] px-3.5 bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-[var(--accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors shrink-0 ${
                isPivot ? 'rounded-none' : 'rounded-xl'
              }`}
            >
              {isLookingUp ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Fetching...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Fetch Online</span>
                </>
              )}
            </button>
          </div>

          {lookupError && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400">{lookupError}</p>
          )}

          {lookupResults.length > 0 && (
            <div className="space-y-1.5 max-h-44 overflow-y-auto pt-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Matches found (tap to apply before saving)
              </p>
              {lookupResults.map((cand) => {
                const isApplied = appliedCandidateId === cand.id;
                const isBusy = applyingCandidateId === cand.id;
                return (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => void handleApplyCandidate(cand)}
                    disabled={isBusy}
                    className={`w-full p-2 border text-left flex items-center gap-2.5 transition-colors ${
                      isPivot ? 'rounded-none' : 'rounded-xl'
                    } ${
                      isApplied
                        ? 'bg-[var(--accent-tint)] border-[var(--accent-border)]'
                        : 'bg-white dark:bg-[#12151C] border-zinc-200 dark:border-white/[0.07] hover:border-zinc-300 dark:hover:border-white/20'
                    }`}
                  >
                    <CoverArt
                      src={cand.previewArtUrl || cand.artworkUrl}
                      alt={cand.album}
                      className={`w-10 h-10 shrink-0 ${isPivot ? 'rounded-none' : 'rounded-lg'}`}
                      iconSize="w-4 h-4"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                        {cand.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {cand.artist} · {cand.album}
                        {cand.year ? ` (${cand.year})` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-mono-nums text-zinc-400 dark:text-zinc-500">
                        {cand.source}
                      </span>
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" />
                      ) : isApplied ? (
                        <Check className="w-4 h-4 text-[var(--accent-primary)]" />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Revert bar when any field differs from original */}
        {changedFields.any && baseline && (
          <div
            className={`px-3 py-2 border border-amber-500/30 bg-amber-500/10 flex items-center justify-between gap-2 ${
              isPivot ? 'rounded-none' : 'rounded-xl'
            }`}
          >
            <p className="text-[11px] font-medium text-amber-800 dark:text-amber-200 min-w-0">
              {fileTagsSource === 'file'
                ? 'Differs from embedded tags in the music file'
                : 'Unsaved changes compared to original values'}
            </p>
            <button
              type="button"
              onClick={handleRevertToOriginal}
              className={`min-h-[32px] px-2.5 bg-white dark:bg-[#12151C] border border-amber-500/40 text-[11px] font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-500/15 inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                isPivot ? 'rounded-none' : 'rounded-lg'
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              <span>Revert to Original</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="sm:col-span-2 block space-y-1">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className={inputClass}
            />
            {renderOriginalHint(changedFields.title, baseline?.title)}
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Artist</span>
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              className={inputClass}
            />
            {renderOriginalHint(changedFields.artist, baseline?.artist)}
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Album</span>
            <input
              type="text"
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
              className={inputClass}
            />
            {renderOriginalHint(changedFields.album, baseline?.album)}
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Album Artist</span>
            <input
              type="text"
              value={albumArtist}
              onChange={(e) => setAlbumArtist(e.target.value)}
              className={inputClass}
            />
            {renderOriginalHint(changedFields.albumArtist, baseline?.albumArtist)}
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Genre</span>
            <input
              type="text"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className={inputClass}
            />
            {renderOriginalHint(changedFields.genre, baseline?.genre)}
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Year</span>
            <input
              type="text"
              maxLength={4}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className={`${inputClass} font-mono-nums`}
            />
            {renderOriginalHint(changedFields.year, baseline?.year)}
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Track Number</span>
            <input
              type="number"
              min={0}
              max={999}
              value={trackNumber}
              onChange={(e) => setTrackNumber(e.target.value)}
              className={`${inputClass} font-mono-nums`}
            />
            {renderOriginalHint(changedFields.trackNumber, baseline?.trackNumber)}
          </label>
        </div>

        {/* Write-to-File Option */}
        <div
          className={`p-3 border border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-[#0D0F14] space-y-2 ${
            isPivot ? 'rounded-none' : 'rounded-xl'
          }`}
        >
          {supportsTagWrite ? (
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={writeToFile}
                onChange={(e) => setWriteToFile(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--accent-primary)] shrink-0 cursor-pointer"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <FileAudio className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                  <span>Write tags into {track.format || 'audio'} file</span>
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                  {canWriteNativeFile
                    ? 'Updates SongPoint and writes title, artist, album, year, genre, track #, and cover art straight back to the original file in your linked folder.'
                    : 'Embeds tags & cover art into SongPoint’s stored copy. Use Download Tagged File below (or re-link your Android music folder once with write access to update the original file).'}
                </p>
              </div>
            </label>
          ) : (
            <div className="flex items-start gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
              <FileAudio className="w-4 h-4 shrink-0 mt-0.5 text-zinc-400" />
              <p>
                Direct tag writing currently supports <strong>MP3</strong> and <strong>FLAC</strong>. Changes for this {track.format} track will save inside SongPoint only.
              </p>
            </div>
          )}

          {supportsTagWrite && onDownloadTaggedFile && (
            <button
              type="button"
              disabled={isDownloading}
              onClick={() => void handleDownload()}
              className={`min-h-[36px] px-3 bg-white dark:bg-[#12151C] hover:bg-zinc-100 dark:hover:bg-white/[0.08] border border-zinc-300 dark:border-white/15 text-xs font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                isPivot ? 'rounded-none' : 'rounded-lg'
              }`}
            >
              {isDownloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              )}
              <span>Download Tagged File</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          {baseline && (
            <button
              type="button"
              onClick={handleRevertToOriginal}
              disabled={!changedFields.any}
              className={`mr-auto min-h-[44px] px-3.5 border border-zinc-300 dark:border-white/15 text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-zinc-700 dark:text-zinc-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] ${
                isPivot ? 'rounded-none' : 'rounded-xl'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Revert</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[44px] px-4 bg-black/[0.05] dark:bg-white/[0.05] hover:bg-black/[0.09] dark:hover:bg-white/[0.09] text-sm font-medium text-zinc-700 dark:text-zinc-300 ${
              isPivot ? 'rounded-none' : 'rounded-xl'
            }`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className={`min-h-[44px] px-5 bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-sm font-semibold text-[var(--accent-contrast)] disabled:opacity-50 transition-colors ${
              isPivot ? 'rounded-none' : 'rounded-xl'
            }`}
          >
            {isSaving ? 'Saving...' : supportsTagWrite && writeToFile ? 'Save to File' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};

