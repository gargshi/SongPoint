# SongPoint

**Pure offline hi-fi audio vault & Android music player** crafted for lossless local playback, tactile gesture themes, reliable lockscreen/headphone controls, and zero-cloud privacy.

> **100% Local & Private:** No account sign-in, no ads, no analytics telemetry, and no audio files ever leave your device.

---

## Key Features

### Offline Audio Vault & Format Support
- Plays local **FLAC, WAV, MP3, M4A, AAC, OGG, Opus, and WebM** files directly from browser **IndexedDB** storage (`groover_offline_db`).
- Client-side **ID3 / FLAC / MP4 metadata & embedded cover art parser**, plus a built-in **Track Tag & Artwork Editor** and optional online artist portrait caching.
- **Persistent Music Folder Scanner (Android):** Links a device folder via Android's Storage Access Framework (`OPEN_DOCUMENT_TREE` — no broad `All Files Access` required) with deduplicated incremental scheduled scans.
- **Smart Mixes, Playlists & Backup:** Recently Added, Most Played, and Favorites smart mixes, custom playlists, and offline JSON library manifest export/import.

### Dual UI Architecture
- **SongPoint Modern:** Clean card-and-row layout with rounded surfaces, dark/light/system themes, customizable accent schemes, UI scaling, and typography presets.
- **Metro Pivot:** Panoramic horizontal swipe headers (`songs`, `albums`, `artists`, `playlists`, `offline`, `settings`, `info`) with sharp tiles, adjustable glide speed, and an **A–Z quick-jump grid**.
- **Songs Deck or List:** Toggle 1-tap between compact track rows and a swipeable stack of track cards.

### Hi-Fi Audio DSP & Playback Controls
- **5-Band Parametric Equalizer** (`WebAudio BiquadFilterNode`) with preamp gain, custom presets, and a 64-bin live spectrum visualizer.
- **Hardware Audio Offload (Auto-Detach EQ):** Automatically bypasses WebAudio DSP nodes whenever the Equalizer is Flat and the Visualizer is closed to reduce CPU power draw with zero quality loss.
- **Bitrate-Calibrated Global Song Speed:** Smooth playback speed adjustment (`0.50× – 2.00×`) calibrated against active track bitrate.
- **Sleep Timer, Repeat, & Smart Shuffle:** Choose between non-repeating queue shuffle or true random shuffle.

### Android Lockscreen, Headphone & Battery Optimization
- **Continuous Lockscreen & Headphone Controls:** Dedicated native `MediaPlaybackService` foreground service keeps `MediaSession` lockscreen artwork and wired/Bluetooth headphone buttons (`Play`/`Pause`/`Next`/`Prev`) responsive across Doze and pauses without Android killing background playback.
- **Battery Controls in Plain English:**
  - *Keep Playback Awake While Locked* (`PARTIAL_WAKE_LOCK` held only during active playback, released immediately on pause)
  - *Seamless Next-Song Preload* (pre-warms only the next track Object URL)
  - *Paused Lockscreen Standby* (`Off` by default, or `5 / 15 / 30 min` auto-dismiss)
  - *Hardware Audio Offload* & *Reduce Glass Blur Effects* (`html.reduce-blur`)

---

## Tech Stack

- **Frontend / PWA:** React 19, TypeScript, Vite, Tailwind CSS v4, `vite-plugin-pwa`
- **Audio & Storage:** HTML5 Audio + WebAudio API DSP graph, IndexedDB local vault
- **Android Native Shell:** Capacitor 7 with custom Java plugins (`MediaPlaybackService`, `LockscreenMediaPlugin`, `FolderScannerPlugin`)

---

## Local Development (Web / PWA)

```bash
# Install dependencies
npm install --legacy-peer-deps

# Start local dev server (http://localhost:3000)
npm run dev

# Typecheck & production build
npm run lint
npm run build
```

---

## Building the Android APK

An automated GitHub Actions workflow builds and signs the release APK on code pushes (`main` / `master`), version tags (`v*`), or manual dispatch (`workflow_dispatch`). Markdown documentation edits (`*.md`) are ignored via `paths-ignore` so README updates do not trigger unnecessary builds.

### Signing Keystore (Recommended for Releases)
To ensure all future APK updates install seamlessly in place across devices and releases, configure these **GitHub Repository Secrets**:
- `ANDROID_KEYSTORE_BASE64` — Base64-encoded `.jks` release keystore
- `ANDROID_KEYSTORE_PASSWORD` — Keystore store password
- `ANDROID_KEY_ALIAS` — Signing key alias
- `ANDROID_KEY_PASSWORD` — Key password

If those secrets are omitted, the workflow falls back to an auto-generated keystore stored in GitHub Actions cache for convenience during testing.

---

## Changelog

Release summaries and expandable technical highlights are tracked inside the app under **Info → What's New & Recent Development Highlights** (backed by [`src/data/changelog.ts`](src/data/changelog.ts)).

---

## Author

Crafted by **Shivam Garg**.
