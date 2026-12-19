export interface ReleaseHighlightEntry {
  version: string;
  date: string;
  title: string;
  summary: string;
  userHighlights: string[];
  techHighlights: string[];
}

/**
 * Release changelog rendered inside Info -> What's New & Recent Development Highlights.
 * Prepend a new entry at the top whenever an app update is released so users and developers
 * can track both user-facing improvements and under-the-hood technical changes.
 */
export const RELEASE_HIGHLIGHTS: ReleaseHighlightEntry[] = [
  {
    version: '1.2.11',
    date: '2026-12-19',
    title: 'Fix Live Tile Controls When Paused or App Closed',
    summary:
      'Fixed Android Live Tile Previous, Play/Pause, and Next buttons so they execute your playback action instead of just opening SongPoint when music is paused or the app has been closed.',
    userHighlights: [
      'When paused in the background or after standby timeout, Live Tile buttons now control playback directly without opening SongPoint.',
      'If SongPoint was swiped closed completely, tapping Play, Previous, or Next runs the requested action automatically and returns right back to your home screen.',
      'Expanded control button touch areas and limited app-launch taps to the album art, title, and brand label so near-misses don’t accidentally open the app.',
    ],
    techHighlights: [
      'Added MediaPlaybackService.dispatchActionDirect() to route widget actions straight to a live Capacitor Bridge even after the foreground service stops.',
      'Persisted pending widget actions across cold starts with consumePendingWidgetAction / moveAppToBackground on LockscreenMediaPlugin, MainActivity onCreate/onNewIntent/onResume wiring, and zero-animation return via moveTaskToBack(true).',
      'Removed root click launchPi when the widget is enabled and increased button hit targets to 40dp–44dp in widget_songpoint_split.xml.',
    ],
  },
  {
    version: '1.2.10',
    date: '2026-12-19',
    title: 'Android Split Live Tile Home-Screen Widget',
    summary:
      'Added a zero-polling, event-driven Metro Split Live Tile home-screen widget for the Android APK with album art on one side, track info and playback controls on the other, plus full customization settings in SongPoint.',
    userHighlights: [
      'Add the SongPoint Live Tile widget on Android by long-pressing your home screen → Widgets → SongPoint Live Tile.',
      'Uses negligible power: updates strictly on track or play/pause changes with zero background polling, timers, or progress bar ticks.',
      'New Settings under Battery & Lockscreen let you enable/disable the Live Tile, toggle album art, toggle Prev/Play-Pause/Next controls, and switch between your theme accent color or OLED black.',
    ],
    techHighlights: [
      'Added native Android AppWidgetProvider (SongPointWidgetProvider.java), sharp Metro split layout (widget_songpoint_split.xml), songpoint_widget_info.xml (updatePeriodMillis="0"), and vector icons in build-android-apk.yml.',
      'Wired change-only widget updates and cached 256px artwork into MediaPlaybackService and added updateWidgetConfig on LockscreenMediaPlugin backed by SharedPreferences.',
      'Added homeWidgetEnabled, homeWidgetShowArtwork, homeWidgetShowControls, and homeWidgetUseAccent in PersistedSettings (IndexedDB) and synced live from App.tsx to native Android.',
    ],
  },
  {
    version: '1.2.9',
    date: '2026-12-18',
    title: 'Write Tags to Music Files, Revert Editor & Accordion Playback Fix',
    summary:
      'Added direct MP3 and FLAC metadata/artwork writing back to music files, original-value hints with Revert to Original in Edit Track Info, and reorganized the song accordion with alternating Play/Pause, Restart, and a clean vertical action menu.',
    userHighlights: [
      'Save to File now embeds title, artist, album, album artist, genre, year, track number, and cover art directly into MP3 and FLAC files (and writes back to linked Android folder files once write access is granted, with a Download Tagged File option for manual/web imports).',
      'Edit Track Info now compares fields against the music file’s original tags, displays "File original" hints under modified fields, and includes one-tap Revert to Original and Restore original art controls.',
      'Fixed the song accordion so Play and Pause now properly alternate (alongside Restart and matching cover art icon), and placed Play Next, Add to Queue, Edit, Fetch Metadata, Playlists, and Delete in a stacked menu directly below the playback buttons.',
    ],
    techHighlights: [
      'Added zero-dependency binary ID3v2.3 (UTF-16LE BOM + APIC, preserving unknown frames) and FLAC (VORBIS_COMMENT + METADATA_BLOCK_PICTURE, preserving STREAMINFO/other blocks) tag writer in src/lib/metadataWriter.ts.',
      'Extended Android FolderScannerPlugin with FLAG_GRANT_WRITE_URI_PERMISSION, persisted sourceUri tracking on Track, canWrite status check, and safe base64-first writeAudioFile output stream handling.',
      'Wired onTogglePlay and onRestart through LibraryViews to all TrackRow instances and exported parseTagsFromBlob from src/lib/metadataParser.ts.',
    ],
  },
  {
    version: '1.2.8',
    date: '2026-12-15',
    title: 'Accordion Song Menu & Custom Song Tap Settings',
    summary:
      'Replaced the floating 3-dot track popup with an inline expanding accordion menu so song actions never clip behind the mini-player or bottom navigation bar, plus new Settings to customize tap behavior or revert to 3-dot menus.',
    userHighlights: [
      'Tapping a song row now expands an inline accordion drawer right beneath it with track length, Play, Play Next, Add to Queue, Edit Info, Fetch Art, Playlist quick-adds, and Delete controls.',
      'In Accordion mode, track duration is moved from the row header into the expanded drawer so song titles and artist names have extra room (classic 3-Dot mode still shows duration directly on each row).',
      'By default, tapping a song expands its options without interrupting your current track—tap the cover art or the accordion Play button anytime to start playback.',
      'Added Song Item Menu (Accordion vs 3-Dot Menu) and When Tapping a Song (Expand Only, Play & Expand, or Play Only) under Settings → UI & Library Layout, alongside improved bottom clearance for 3-dot menus.',
    ],
    techHighlights: [
      'Refactored TrackRow with controlled single-open accordion state in LibraryViews, bottom-viewport scrollIntoView clearance, [content-visibility:auto] bypass while expanded, and bottom-bar-aware positioning for the classic 3-dot portal fallback.',
      'Persisted songItemMenuMode and songTapAction in IndexedDB settings (groover_offline_db) and mirrored controls across full Settings and Quick Settings.',
    ],
  },
  {
    version: '1.2.7',
    date: '2026-12-13',
    title: 'Metro Pivot as Default Interface',
    summary:
      'Set Metro Pivot—with panoramic swipe headers, sharp flat geometry, and A–Z quick jump tiles—as the default interface theme across fresh installs and upgrades.',
    userHighlights: [
      'Metro Pivot is now the default SongPoint experience on launch, with SongPoint Modern remaining selectable anytime under Settings → UI & Library Layout.',
    ],
    techHighlights: [
      'Updated DEFAULT_SETTINGS.uiTheme and component fallbacks to "pivot", and bumped settingsVersion to 3 in IndexedDB to smoothly migrate existing default profiles once.',
    ],
  },
  {
    version: '1.2.6',
    date: '2026-12-13',
    title: 'Instant First-Launch Update Reflection',
    summary:
      'Eliminated the one-launch delay after installing an updated APK or opening a home-screen PWA shortcut so new features appear immediately on first launch.',
    userHighlights: [
      'Installing an updated Android APK now reflects the latest interface and features right away on the first open without needing to close and reopen the app.',
      'Installed web/PWA home-screen shortcuts automatically reload into newly activated updates instead of showing the previous cached screen first.',
    ],
    techHighlights: [
      'Switched vite-plugin-pwa to manual registration (injectRegister: false) in src/main.tsx so native Capacitor builds unregister legacy Service Workers and delete Workbox caches rather than caching local APK assets.',
      'Added navigator.serviceWorker controllerchange auto-reload for web PWA launches and versionCode-gated WebView clearCache(true) + legacy SW cleanup in MainActivity.java.',
    ],
  },
  {
    version: '1.2.5',
    date: '2026-12-13',
    title: 'Startup Release Tracking & In-App APK Update Prompt',
    summary:
      'Added non-blocking startup and on-demand release checks against public GitHub Releases so APK builds detect newer versions and let you download directly.',
    userHighlights: [
      'Automatically checks for a newer APK release on startup when online and lets you choose to download from GitHub, defer until later, or skip a version.',
      'Added a dedicated App Updates section in Settings and Quick Settings (plus status in Info) with a startup check toggle and manual Check for Updates button.',
    ],
    techHighlights: [
      'Embedded release tag and public releases repository slug at CI build time via VITE_APP_RELEASE_TAG and VITE_RELEASES_REPO with zero hardcoded credentials or owner identifiers in source.',
      'Added multi-segment version comparison, HTTPS GitHub URL sanitization, SHA-256 verification display, and persisted autoCheckUpdates preference across Settings and Info.',
    ],
  },
  {
    version: '1.2.4',
    date: '2026-12-13',
    title: 'Unified Two-Row Artists Header & Controls',
    summary:
      'Aligned the Artists screen layout with the Songs view so artist count sits cleanly on Row 1 and all search, view-mode, and photo controls sit together on Row 2.',
    userHighlights: [
      'Artists Row 1 now displays only your artist count cleanly (alongside the Artists title in Modern mode).',
      'Search toggle, 1-tap Grid/List switcher, Fetch photos, and More photo actions now sit together on a single compact Row 2 across both Metro Pivot and SongPoint Modern.',
    ],
    techHighlights: [
      'Unified Pivot and Modern Artists headers in LibraryViews with responsive icon/label Row 2 controls, expandable search bar (showArtistsSearch), and mobile search bar deduplication.',
    ],
  },
  {
    version: '1.2.3',
    date: '2026-12-13',
    title: 'Lighter Bundle Size & Universal Device Copy',
    summary:
      'Removed 4.9 MB of unused assets from the app bundle and generalized device-specific text across the welcome banner, Equalizer presets, and metadata.',
    userHighlights: [
      'Trimmed ~4.9 MB of unused files from the web app and Android APK builds for faster downloads.',
      'Updated welcome messaging, font labels, and default Signature Bass EQ naming for all Android and desktop devices.',
    ],
    techHighlights: [
      'Removed unused chat upload directory public/assets/aistudio/ and ignored it in .gitignore.',
      'Migrated persisted EQ presetName ("OnePlus Bass" → "Signature Bass") transparently inside IndexedDB settings loader.',
    ],
  },
  {
    version: '1.2.2',
    date: '2026-12-13',
    title: 'Project Documentation & Smart CI Build Filtering',
    summary:
      'Added a complete SongPoint README covering offline architecture, audio DSP, battery controls, and APK signing setup, while preventing documentation edits from triggering redundant Android builds.',
    userHighlights: [
      'Published a detailed SongPoint repository README covering supported hi-fi formats, dual themes, battery settings, and zero-cloud privacy guarantees.',
    ],
    techHighlights: [
      'Added paths-ignore (**/*.md, LICENSE) to .github/workflows/build-android-apk.yml so markdown updates skip Android Gradle/APK CI runs.',
    ],
  },
  {
    version: '1.2.1',
    date: '2026-12-12',
    title: 'Dedicated Songs Summary Row & Single-Line Action Bar',
    summary:
      'Reserved the top row of the Songs view strictly for song count and total playtime, and placed all playback, filter, view, and sort controls together on a single second row.',
    userHighlights: [
      'Songs Row 1 now displays only your track count and total playtime cleanly without button clutter.',
      'Search, Play All, Shuffle, Filter, List/Deck toggle, and Sort all sit together on Row 2 using crisp icon buttons on phones and full text labels on larger screens.',
    ],
    techHighlights: [
      'Consolidated Songs toolbar in LibraryViews into flex-nowrap responsive icon buttons (w-[34px] sm:w-auto) alongside compact select triggers to stay on one line down to 360px viewports.',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12-12',
    title: 'SongPoint Identity, Compact Songs Bar & Categorized Settings',
    summary:
      'Rebranded the player to SongPoint, reclaimed vertical space on the Songs screen, organized Settings into clear categories, and added live technical release tracking in Info.',
    userHighlights: [
      'Rebranded the app interface, web manifest, share sheet, and Android launcher name to SongPoint while keeping existing offline tracks and playlists intact.',
      'Compacted the Songs header into a 2-row toolbar with a toggleable Search button and single-row Filter, View, and Sort controls so more music appears above the fold.',
      'Reorganized Settings and the Quick Settings sheet into four clear sections: Appearance, UI & Library Layout, Audio & Playback, and Battery & Lockscreen.',
    ],
    techHighlights: [
      'Preserved IndexedDB store name (groover_offline_db) and Android applicationId (com.groover.music) during rebrand for seamless in-place APK and storage upgrades.',
      'Centralized release notes in src/data/changelog.ts with expandable developer notes inside the Info panel.',
      'Synchronized grouped Settings taxonomy across LibraryViews and SettingsModal with zero layout reflow overhead.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-12',
    title: 'Continuous Lockscreen & Headphone Controls + Battery Optimization',
    summary:
      'Eliminated the 5-minute lockscreen/headphone control drop while keeping standby battery usage minimal and optimizing active playback efficiency.',
    userHighlights: [
      'Lockscreen widget and wired/Bluetooth headphone buttons stay responsive across pauses and locked-screen song changes.',
      'Added layman-friendly battery & playback controls: Keep Playback Awake While Locked, Seamless Next-Song Preload, Paused Lockscreen Standby (default Off), Hardware Audio Offload, and Reduce Glass Blur.',
      'Hardware DSP bypass automatically lowers active playback CPU draw whenever the Equalizer is Flat and Visualizer is closed.',
    ],
    techHighlights: [
      'Kept MediaPlaybackService continuously attached via startForeground(FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK) instead of STOP_FOREGROUND_DETACH, preventing Android 12+ ForegroundServiceStartNotAllowedException.',
      'Added direct volatile activeInstance binder dispatch and a 5-second PARTIAL_WAKE_LOCK burst on dispatchAction() so WebView JS wakes cleanly for button presses during Doze.',
      'Suppressed duplicate Chromium navigator.mediaSession updates when native Capacitor LockscreenMedia is active and guarded transient HTMLAudioElement pause events during track handoff (isSwitchingTrack).',
      'Migrated seekbars to GPU scaleX transforms, gated timeupdate listeners, cached blur toggles via html.reduce-blur, and preloaded next-track Object URLs synchronously.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-01',
    title: 'Offline Hi-Fi Vault & Dual UI Architecture',
    summary:
      'Initial release featuring a 100% local IndexedDB audio library, 5-band parametric WebAudio equalizer, folder auto-scanning, and Modern / Metro Pivot interfaces.',
    userHighlights: [
      'Import local FLAC, WAV, MP3, M4A, AAC, and OGG files or link a device music folder for incremental scheduled scans.',
      'Switch between SongPoint Modern rounded cards and Metro Pivot panoramic swipe headers with A–Z quick jump tiles.',
      'Smart Playlists, custom tag & cover artwork editor, artist portrait caching, sleep timer, and offline JSON manifest export.',
    ],
    techHighlights: [
      'Client-side ID3/FLAC/MP4 metadata parser with CoverArt blob caching and IndexedDB v3 persistence.',
      'WebAudio MediaElementAudioSourceNode chain with preamp gain, 5-band BiquadFilterNode EQ, and 64-bin AnalyserNode visualizer.',
      'Capacitor 7 Android shell with FolderScannerPlugin (SAF persistent tree URI) and custom LockscreenMediaPlugin.',
    ],
  },
];
