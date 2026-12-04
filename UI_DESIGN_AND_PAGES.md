# Music Player — UI Design System & Pages Documentation

This document describes the complete UI design system, layout architecture, pages, and modal/sheet views implemented in the Music Player React application (`frontend/`).

---

## 1. Design System Overview

All visual tokens and component styles are defined in [index.css](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/styles/index.css) and loaded with **Bricolage Grotesque**, **Inter**, and **JetBrains Mono** in [index.html](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/index.html).

### Color Tokens (Cream & Jelly v2 — Default Light Theme)
| Token | Hex Value | Usage |
|---|---|---|
| `--color-primary` | `#1C1917` | Primary buttons, ink text, waveform played bars |
| `--color-secondary` | `#FF8FC7` | Play/Upload accent fills (customizable: Pink, Green, Blue, Orange, Navy) |
| `--color-secondary-hover` | `#F778B8` | Hover state for secondary accent buttons |
| `--color-accent` | `#6D4AFF` | Keyboard focus outlines (`3px solid #6D4AFF`) |
| `--color-background` | `#F4F0E8` | Main warm cream canvas background & fixed header/sidebar |
| `--color-surface` | `#FCFAF6` | Cards, modals, KPI tiles, track list container |
| `--color-surface-alt` | `#ECE6DA` | Hover fills, EQ grid background |
| `--color-text-primary` | `#1C1917` | Headings, song titles, primary labels |
| `--color-text-secondary` | `#57514A` | Subtitles, metadata, captions, footer text |
| `--color-border` | `#DDD5C7` | Card borders, list dividers |
| `--color-border-strong` | `#857C6F` | Inputs, unselected controls, hover borders |
| `--color-success` | `#1F7A55` | Offline-saved checkmark badge |
| `--color-error` | `#B42318` | Danger buttons, validation errors, offline warning pill |

*(An optional `[data-theme="dark"]` palette using `#141210` / `#1D1A17` and 5 customizable `[data-accent]` themes are available in Settings.)*

### Typography Scale
- **Font Families**: `"Bricolage Grotesque"` (Hero H1 & Section H2), `"Inter"` (Body & H3), `"JetBrains Mono"` (Eyebrows, ranks, durations, key caps)
- **Base Size / Line Height**: `16px` / `1.5`
- **H1 (Hero Title)**: `clamp(2.25rem, 5vw, 3.5rem)` (weight `700`)
- **H2 (Section Heading)**: `1.75rem` (`28px`, weight `700`)
- **H3**: `1.125rem` (`18px`, weight `600`)
- **Body**: `1rem` (`16px`)
- **Small / Captions**: `0.875rem` (`14px`)

### Spacing Scale & Accessibility
- **Spacing**: `--space-sm: 8px`, `--space-md: 16px`, `--space-lg: 24px`, `--space-xl: 32px`
- **Buttons**: Flat `#33AACC` primary (`4px` radius, `8px 16px` padding), `#FFFFFF` with `2px solid #002244` secondary, `#CC3333` danger, `#EEEEEE` / `#AAAAAA` disabled.
- **Focus Indicator**: `3px solid #F0A500` (`outline-offset: 2px`) on `:focus-visible` for keyboard accessibility.

---

## 2. Global Dashboard Shell

The application uses a persistent dashboard shell defined in [App.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/App.jsx):

1. **Top Header Bar** ([Header.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/Header.jsx))
   - **Design**: Sticky `60px` tall `#002244` bar with `#FFFFFF` text and controls.
   - **Layout**:
     - **Left**: Mobile hamburger menu button (`< 900px`) + `🎵 Music Player` brand button.
     - **Center**: Global search input (`⌘K` / `Ctrl+K` shortcut) that switches to the Search view as you type.
     - **Right**: Sleep timer button (shows live countdown when active), Install App button (when PWA installable), Upload button (signed-in users only), and Sign In button or user profile avatar.
2. **Left Sidebar** ([Sidebar.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/Sidebar.jsx))
   - **Design**: Fixed `240px` wide `#FFFFFF` panel on desktop (`>= 900px`) with `1px solid #D0DDE0` right border; slides out as a drawer on mobile.
   - **Layout**: Vertical navigation items (`Home`, `Search`, `Library`, `Settings`, `48px` height, active item `#002244` background with `#FFFFFF` text) + a **Library Summary** card showing live counts (`Tracks`, and when signed in: `Playlists`, `Liked`, `Saved Offline`).
3. **Mobile Bottom Navigation** ([BottomNav.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/BottomNav.jsx))
   - **Design**: Fixed bottom bar visible on screens `< 900px` for quick thumb navigation between `Home`, `Search`, `Library`, and `Settings`.
4. **Persistent Mini Player** ([MiniPlayer.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/MiniPlayer.jsx))
   - **Design**: Floating `#002244` bar anchored at the bottom (`left: 256px` on desktop, full width above bottom nav on mobile) with a `#F0A500` bottom progress bar.
   - **Layout**: Track cover thumbnail, title, artist/category, and Play/Pause button. Clicking anywhere on the bar opens the full **Now Playing** screen.
5. **Footer** ([App.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/App.jsx))
   - **Design**: Bottom status bar separated by `1px solid #D0DDE0` showing connection status (`Connected` / `Offline Mode`) and total library song count.

---

## 3. Main Pages (Views)

### Page 1: Home
- **View ID**: `home` (rendered in [App.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/App.jsx))
- **Purpose**: Main discovery and playback hub showing library metrics, resume playback, recent history, featured playlists, and browsable tracks.
- **Design & Layout**:
  1. **Welcome Heading**: Page H1 (`Welcome, <Name>`) with brief subtitle.
  2. **KPI Summary Grid** (`.kpi-grid`): 4-column desktop / 2-column mobile white cards (`Total Songs`, `Playlists`, `Liked Songs`, `Saved Offline`).
  3. **Guest Merge Banner** *(conditional)*: Appears on first sign-in if guest likes/playlists exist, offering **Merge into account** or **Discard**.
  4. **Category Filter Chips** ([CategoryChips.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/CategoryChips.jsx)): Horizontal scrollable filter buttons (`All`, `Bollywood`, `Romantic`, `Chill`, `Pop`, `Workout`, `Focus`, `Downloads`).
  5. **Continue Listening Card** (`.cl-card`, *conditional*): White card with `4px solid #33AACC` left accent border showing the last played song, saved timestamp, progress bar, and **Resume** button.
  6. **Recently Played Carousel**: Horizontal scrollable album cards of the last 30 unique tracks played, with a **Clear history** button and empty-state message.
  7. **Featured & Playlists** ([FeaturedCards.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/FeaturedCards.jsx)): Horizontal cards (`Bollywood Spotlight`, `Late Night Chill`, `Workout Boost`) with Play, Like All, and Save All Offline buttons.
  8. **Browse Popular Carousel** ([AlbumCarousel.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/AlbumCarousel.jsx)): Horizontal album cards for the active category.
  9. **Popular Genres List**: Striped list of genre playlists with cover art, song counts, and Play buttons.
  10. **Songs in Your Library** ([TrackList.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/TrackList.jsx) & [TrackRow.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/TrackRow.jsx)): Ranked (`#1`, `#2`, ...) striped list of tracks (20 shown by default with a **View all** toggle) and `⋯` options button on each row.

---

### Page 2: Search
- **View ID**: `search` ([SearchView.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/SearchView.jsx))
- **Purpose**: Filter and find songs by title, artist, category, or original filename.
- **Design & Layout**:
  1. **Page Heading**: `Search` (H1).
  2. **Search Input**: Full-width text input synced with the header `⌘K` search bar.
  3. **Category Filter Chips**: `All`, `Bollywood`, `Romantic`, `Chill`, `Pop`, `Workout`, `Focus`.
  4. **Results List**: Striped `.list` of matching `TrackRow` items, or a clear empty-state card when no songs match.

---

### Page 3: Library
- **View ID**: `library` ([LibraryView.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/LibraryView.jsx))
- **Purpose**: Manage personal music collections — upload new tracks (signed-in users), create/manage playlists, view offline-saved tracks, and browse liked songs.
- **Design & Layout**:
  1. **Page Heading**: `Library` (H1).
  2. **Upload Drop/Action Card** *(signed-in users only)*: Dashed-border card (`.up`) with turquoise upload icon button to open the Upload Modal.
  3. **Your Playlists Section**:
     - Header with **+ New playlist** button (toggles inline creation form with 40-char limit, character counter, and duplicate-name validation).
     - Striped list of user playlists showing cover thumbnail, playlist name, song count, total duration, **Shuffle**, and **Play** buttons (or an empty-state message).
  4. **Available Offline Section**: Striped list of tracks cached in IndexedDB on this device.
  5. **Liked Songs Section**: Striped list of tracks the user has liked.

---

### Page 4: Playlist Detail View
- **View ID**: `library` sub-view (`selectedPlaylist` state inside [LibraryView.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/LibraryView.jsx))
- **Purpose**: Inspect, play, reorder, rename, or delete a specific user-created playlist.
- **Design & Layout**:
  1. **Back Button**: `← Back to Library`.
  2. **Playlist Header**: `74x74px` cover thumbnail, playlist title (H1), song count, and total duration.
  3. **Action Bar**: **Play**, **Shuffle**, **Rename** (opens inline validated rename form), and **Delete** (opens in-app confirmation banner before deleting).
  4. **Ordered Track List**: Each song displays its `#rank`, cover, title, artist/duration/category, plus **Move Up (`↑`)**, **Move Down (`↓`)**, and **Remove (`✕`)** buttons.

---

### Page 5: Settings
- **View ID**: `settings` ([SettingsView.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/SettingsView.jsx))
- **Purpose**: Manage user account & cloud sync, PWA installation, offline mode, audio preferences, and storage cleanup.
- **Design & Layout**: Stacked `.set` white cards (`1px solid #D0DDE0` border, `4px` radius):
  1. **Account & Sync Card**:
     - *Signed-in*: User avatar, name, email, sync status badge (`Synced` / `Sync pending` / `Syncing...`), **Manage profile**, **Sync now**, **Sign out**, and **Delete account** (with confirmation).
     - *Guest*: Guest mode summary with **Sign in** and **Create account** buttons.
  2. **Install App Card**: Install Music Player as a standalone PWA (or browser install instructions).
  3. **Connection Status Card**: Displays `Online` or `Offline` status.
  4. **Offline Mode Toggle**: Switch to filter and play only device-cached songs.
  5. **Light Theme Toggle**: Switch between Light (Nautical) and Dark themes.
  6. **Playback Speed Card**: Shows current speed (`0.5x`–`2x`) and opens Playback Speed Sheet.
  7. **Crossfade & Gapless Slider Card**: Range slider (`0s` Gapless to `12s` Crossfade).
  8. **Equalizer Card**: Shows active 5-band EQ preset and opens Equalizer Sheet.
  9. **Sleep Timer Card**: Shows active countdown / `End of song` / `Off` and opens Sleep Timer Sheet.
  10. **Upload Music Shortcut** *(signed-in users only)*: Opens Upload Modal.
  11. **Storage & History Actions**: **Remove all offline downloads** and **Clear listening history**.

---

## 4. Fullscreen Overlay, Modals & Bottom Sheets

| Component | File | Purpose & Layout |
|---|---|---|
| **Now Playing Screen** | [NowPlaying.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/NowPlaying.jsx) | Fullscreen slide-up player with `#002244` top header, large `280px` cover art, title/artist + Like heart, interactive canvas waveform scrubber (`#33AACC` / `#D0DDE0`), transport controls (Shuffle, Prev, Play/Pause, Next, Repeat/Repeat-1), tabbed **Lyrics** & **Up Next** queue panel, volume slider, and quick buttons for **Sleep timer**, **EQ**, and **Speed**. |
| **Track Options Sheet** | [TrackOptionsSheet.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/TrackOptionsSheet.jsx) | Centered modal for song actions: **Play next**, **Add to playlist** (sub-view showing playlist membership `✓ Added` + inline create), **Like/Unlike**, and *(signed-in only)* **Download song**, **Save/Remove offline**, and **Delete from Cloudinary & MongoDB**. |
| **Upload Music Modal** | [UploadModal.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/UploadModal.jsx) | Signed-in only modal with drag-and-drop audio zone (up to 100MB), cleaned song name preview card with stock category cover art, 9 category selector chips, and upload submit button. |
| **Sleep Timer Sheet** | [SleepTimerSheet.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/SleepTimerSheet.jsx) | Modal displaying live remaining time and selectable options: `Off`, `5`, `15`, `30`, `45`, `60 minutes`, and `End of current song`. |
| **Equalizer Sheet** | [EqualizerSheet.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/EqualizerSheet.jsx) | 5-band vertical EQ (`60Hz`, `230Hz`, `910Hz`, `3.6kHz`, `14kHz` from `-12 dB` to `+12 dB`) with preset chips (`Flat`, `Bass boost`, `Vocal`, `Treble`, `Rock`, `Custom`) and Reset button. |
| **Playback Speed Sheet** | [PlaybackSpeedSheet.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/PlaybackSpeedSheet.jsx) | Preset chips (`0.5x` to `2x`), fine slider (`0.05x` steps), and **Keep speed when changing songs** toggle. |
| **Clerk Auth & Profile** | [ClerkBridge.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/ClerkBridge.jsx) | Bridges Clerk's native Sign-In, Sign-Up, and User Profile modals (name, photo, email, account deletion) into the app. |
| **Toast & Drop Overlay** | [Toast.jsx](file:///c:/Users/soura/Desktop/HTML/nodejs/MusicPlayer%20V.4/frontend/src/components/Toast.jsx) | Top-centered `#002244` status toast notifications and fullscreen drag-and-drop upload overlay (active for signed-in users). |
