import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import CategoryChips from './components/CategoryChips';
import FeaturedCards from './components/FeaturedCards';
import AlbumCarousel from './components/AlbumCarousel';
import TrackList from './components/TrackList';
import MiniPlayer from './components/MiniPlayer';
import NowPlaying from './components/NowPlaying';
import BottomNav from './components/BottomNav';
import UploadModal from './components/UploadModal';
import SearchView from './components/SearchView';
import LibraryView from './components/LibraryView';
import SettingsView from './components/SettingsView';
import TrackOptionsSheet from './components/TrackOptionsSheet';
import SleepTimerSheet from './components/SleepTimerSheet';
import EqualizerSheet from './components/EqualizerSheet';
import PlaybackSpeedSheet from './components/PlaybackSpeedSheet';
import OnboardingTour from './components/OnboardingTour';
import Toast from './components/Toast';
import Icon from './components/Icon';
import CoverImage from './components/CoverImage';

import { PLAYLISTS, EQ_BANDS, EQ_PRESETS } from './constants';
import { cleanSongName, hashStr, getCoverImg, formatTime, formatCount } from './utils/cleaner';
import kv from './utils/storage';
import {
  fetchTracksApi,
  uploadTrackApi,
  deleteTrackApi,
  fetchUserDataApi,
  syncUserDataApi,
  deleteUserAccountApi,
  fetchAudiusTrendingApi,
  searchAudiusApi
} from './utils/api';

const CATEGORY_PAGE_SIZE = 25;
const CATEGORY_FETCH_QUERIES = {
  Bollywood: 'bollywood hindi',
  Romantic: 'romantic love songs',
  Chill: 'chill lofi beats',
  Pop: 'pop hits',
  Workout: 'workout gym energy',
  Focus: 'focus instrumental study'
};

const DEFAULT_CLERK_AUTH = {
  isLoaded: true,
  isSignedIn: false,
  user: null,
  getToken: async () => null,
  signOut: async () => { },
  openSignIn: null,
  openSignUp: null,
  openProfile: null
};

export default function App({ clerkConfigured = false, clerkAuth = DEFAULT_CLERK_AUTH }) {
  const {
    isLoaded: authLoaded,
    isSignedIn: rawIsSignedIn,
    user: rawClerkUser,
    getToken,
    signOut: clerkSignOut,
    openSignIn,
    openSignUp,
    openProfile
  } = clerkAuth;

  // Preserve cached signed-in identity when offline so Clerk network failure never logs user out
  const [cachedOfflineProfile, setCachedOfflineProfile] = useState(() => {
    try {
      const raw = localStorage.getItem('last_signed_in_profile');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  });
  const wasClerkSignedInRef = useRef(false);

  const isOfflineSessionFallback =
    (typeof navigator !== 'undefined' && !navigator.onLine && !rawIsSignedIn && Boolean(cachedOfflineProfile?.id)) ||
    (!authLoaded && !rawIsSignedIn && Boolean(cachedOfflineProfile?.id));
  const isSignedIn = rawIsSignedIn || isOfflineSessionFallback;
  const clerkUser = rawClerkUser || (isOfflineSessionFallback ? cachedOfflineProfile : null);
  // Navigation & View State
  const [activeView, setActiveView] = useState('home');
  const [activeCategory, setActiveCategory] = useState('All');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const headerSearchRef = useRef(null);
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'light';
  });
  const [accentColor, setAccentColor] = useState(() => {
    return localStorage.getItem('accent_color') || 'pink';
  });
  const [randomAccent, setRandomAccent] = useState(() => {
    try {
      return localStorage.getItem('random_accent') === 'true';
    } catch (e) {
      return false;
    }
  });
  const [offlineMode, setOfflineMode] = useState(false);

  // Tracks & Persistence
  const [tracks, setTracks] = useState([]);
  const [externalTracks, setExternalTracks] = useState({});
  const [audiusTrending, setAudiusTrending] = useState([]);
  const [audiusGenre, setAudiusGenre] = useState('All');
  const [audiusLoading, setAudiusLoading] = useState(false);
  const [hideExplicit, setHideExplicit] = useState(() => {
    try {
      return localStorage.getItem('hide_explicit') === 'true';
    } catch (e) {
      return false;
    }
  });
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  const registerExternalTracks = useCallback((list) => {
    if (!Array.isArray(list) || list.length === 0) return;
    setExternalTracks((prev) => {
      const next = { ...prev };
      let changed = false;
      list.forEach((t) => {
        if (t && t.id && next[t.id] !== t) {
          next[t.id] = t;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, []);
  const [likedIds, setLikedIds] = useState(new Set());
  const [savedIds, setSavedIds] = useState(new Set());
  const [playlists, setPlaylists] = useState(() => {
    try {
      const raw = localStorage.getItem('user_playlists');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });
  const [recentlyPlayed, setRecentlyPlayed] = useState(() => {
    try {
      const raw = localStorage.getItem('recently_played');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  });
  const [lastPlayback, setLastPlayback] = useState(() => {
    try {
      const raw = localStorage.getItem('last_playback');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  });
  const [audioBufferCache, setAudioBufferCache] = useState({});

  // Playback State
  const [currentTrackId, setCurrentTrackId] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(180);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(0); // 0: off, 1: all, 2: one
  const [queue, setQueue] = useState([]);
  const [baseList, setBaseList] = useState([]);

  // Modals & Overlays
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [optionsTrackId, setOptionsTrackId] = useState(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadModalFile, setUploadModalFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  // Sleep Timer State
  const [sleepTimerMode, setSleepTimerMode] = useState('off'); // 'off' | 'minutes' | 'end_of_song'
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState(0);
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState(0);
  const [sleepSheetOpen, setSleepSheetOpen] = useState(false);

  // Equalizer State (5 bands, -12 to +12 dB)
  const [eqState, setEqState] = useState(() => {
    try {
      const raw = localStorage.getItem('audio_eq');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.bands) && parsed.bands.length === 5) {
          return {
            preset: parsed.preset || 'flat',
            bands: parsed.bands.map((v) => Math.max(-12, Math.min(12, Number(v) || 0))),
            customBands: Array.isArray(parsed.customBands) && parsed.customBands.length === 5
              ? parsed.customBands.map((v) => Math.max(-12, Math.min(12, Number(v) || 0)))
              : [0, 0, 0, 0, 0]
          };
        }
      }
    } catch (e) { }
    return { preset: 'flat', bands: [0, 0, 0, 0, 0], customBands: [0, 0, 0, 0, 0] };
  });
  const [eqSheetOpen, setEqSheetOpen] = useState(false);

  // Crossfade & Gapless State (0 = Gapless, 1..12 = Crossfade seconds)
  const [crossfadeSeconds, setCrossfadeSeconds] = useState(() => {
    try {
      const raw = localStorage.getItem('audio_crossfade');
      const n = raw !== null ? Number(raw) : 0;
      return Number.isFinite(n) ? Math.max(0, Math.min(12, Math.round(n))) : 0;
    } catch (e) {
      return 0;
    }
  });

  // Playback Speed State (0.5x to 2x)
  const [keepPlaybackSpeed, setKeepPlaybackSpeed] = useState(() => {
    try {
      return localStorage.getItem('keep_playback_speed') === 'true';
    } catch (e) {
      return false;
    }
  });
  const [playbackSpeed, setPlaybackSpeed] = useState(() => {
    try {
      if (localStorage.getItem('keep_playback_speed') === 'true') {
        const n = Number(localStorage.getItem('playback_speed'));
        if (Number.isFinite(n)) return Math.max(0.5, Math.min(2, n));
      }
    } catch (e) { }
    return 1;
  });
  const [speedSheetOpen, setSpeedSheetOpen] = useState(false);

  // Network & PWA Install State
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [isAppInstalled, setIsAppInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator?.standalone === true
    );
  });

  // Cloud Sync & Guest Merge State
  const [isSyncing, setIsSyncing] = useState(false);
  const [hasPendingSync, setHasPendingSync] = useState(() => {
    try {
      return localStorage.getItem('pending_cloud_sync') === 'true';
    } catch (e) {
      return false;
    }
  });
  const [guestMergeOffer, setGuestMergeOffer] = useState(null); // { likes: [], playlists: [] }
  const pendingAuthActionRef = useRef(null);
  const prevSignedInRef = useRef(false);
  const cloudInitializedForUserRef = useRef(null);
  const syncTimestampsRef = useRef((() => {
    try {
      const raw = localStorage.getItem('user_data_timestamps');
      return raw ? JSON.parse(raw) : { likedUpdatedAt: 0, playlistsUpdatedAt: 0, recentlyPlayedUpdatedAt: 0, settingsUpdatedAt: 0 };
    } catch (e) {
      return { likedUpdatedAt: 0, playlistsUpdatedAt: 0, recentlyPlayedUpdatedAt: 0, settingsUpdatedAt: 0 };
    }
  })());

  // Audio References
  const streamAudioRef = useRef(null);
  const audioContextRef = useRef(null);
  const gainNodeRef = useRef(null);
  const bufferSourceRef = useRef(null);
  const startAtRef = useRef(0);
  const tokenRef = useRef(0);
  const toastTimeoutRef = useRef(null);
  const dragCounterRef = useRef(0);
  const listenedRef = useRef({ trackId: null, seconds: 0, counted: false });
  const pendingSeekRef = useRef(0);
  const restoredOnceRef = useRef(false);
  const tickCountRef = useRef(0);
  const sleepEndAtRef = useRef(null);
  const sleepFadeIntervalRef = useRef(null);
  const volumeRef = useRef(volume);
  const isMutedRef = useRef(isMuted);
  const isPlayingRef = useRef(isPlaying);
  const handleNextRef = useRef(null);
  const eqFiltersRef = useRef([]);
  const mediaSourceRef = useRef(null);
  const bufferGainRef = useRef(null);
  const streamGainRef = useRef(null);
  const isCrossfadingRef = useRef(false);
  const crossfadeOutRef = useRef({ timer: null, audio: null, bufferSource: null, gainNode: null });
  const preloadRef = useRef({ trackId: null, audio: null });
  const bufferAnchorRef = useRef({ ctxTime: 0, trackPos: 0, rate: 1 });
  const playbackSpeedRef = useRef(playbackSpeed);

  // Normalized Tracks Map (merges external Audius catalog + user's MongoDB/local tracks)
  const tracksMap = useMemo(() => {
    const map = { ...externalTracks };
    tracks.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [externalTracks, tracks]);

  const currentTrack = useMemo(() => {
    return currentTrackId ? tracksMap[currentTrackId] : null;
  }, [currentTrackId, tracksMap]);

  // Show Toast Helper
  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage('');
    }, 3000);
  }, []);

  // Auth Gate Helper: Guests can browse & play; saving/syncing/uploading requires sign-in
  const requireSignIn = useCallback(
    (actionLabel, resumeFn) => {
      if (!clerkConfigured) {
        showToast('Sign-in is not configured yet (add VITE_CLERK_PUBLISHABLE_KEY)');
        return false;
      }
      if (!isSignedIn) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          showToast('You are offline — connect to the internet to sign in');
          return false;
        }
        if (typeof resumeFn === 'function') {
          pendingAuthActionRef.current = resumeFn;
        }
        showToast(`Please sign in to ${actionLabel}`);
        if (openSignIn) openSignIn();
        return false;
      }
      return true;
    },
    [clerkConfigured, isSignedIn, openSignIn, showToast]
  );

  // Get a valid Clerk session token; if offline, skip silently without logging user out
  const getValidToken = useCallback(async () => {
    if (!isSignedIn || !getToken) return null;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
    try {
      const token = await getToken();
      if (!token) {
        if (typeof navigator !== 'undefined' && navigator.onLine) {
          showToast('Your session expired. Please sign in again to save or sync.');
          if (openSignIn) openSignIn();
        }
        return null;
      }
      return token;
    } catch (err) {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        showToast('Your session expired. Please sign in again to save or sync.');
        if (openSignIn) openSignIn();
      }
      return null;
    }
  }, [isSignedIn, getToken, openSignIn, showToast]);

  const scopedKey = useCallback(
    (baseKey, uidOverride) => {
      const uid = uidOverride !== undefined ? uidOverride : clerkUser?.id;
      return uid ? `u_${uid}:${baseKey}` : baseKey;
    },
    [clerkUser?.id]
  );

  const markPendingSync = useCallback(
    (fieldKey) => {
      const now = Date.now();
      if (fieldKey) {
        syncTimestampsRef.current[fieldKey] = now;
        try {
          localStorage.setItem(
            scopedKey('user_data_timestamps'),
            JSON.stringify(syncTimestampsRef.current)
          );
        } catch (e) { }
      }
      setHasPendingSync(true);
      try {
        localStorage.setItem(scopedKey('pending_cloud_sync'), 'true');
      } catch (e) { }
    },
    [scopedKey]
  );

  // Clear personal data from screen (and permanently from storage if deleting account)
  const clearPersonalLocalData = useCallback(async (deletePermanentForUid = null) => {
    setLikedIds(new Set());
    setPlaylists([]);
    setRecentlyPlayed([]);
    setLastPlayback(null);
    setSavedIds(new Set());
    setGuestMergeOffer(null);
    setHasPendingSync(false);
    setEqState({ preset: 'flat', bands: [0, 0, 0, 0, 0], customBands: [0, 0, 0, 0, 0] });
    setCrossfadeSeconds(0);
    setKeepPlaybackSpeed(false);
    setPlaybackSpeed(1);
    playbackSpeedRef.current = 1;
    syncTimestampsRef.current = {
      likedUpdatedAt: 0,
      playlistsUpdatedAt: 0,
      recentlyPlayedUpdatedAt: 0,
      savedIdsUpdatedAt: 0,
      settingsUpdatedAt: 0
    };
    try {
      localStorage.removeItem('user_playlists');
      localStorage.removeItem('recently_played');
      localStorage.removeItem('last_playback');
      localStorage.removeItem('pending_cloud_sync');
      localStorage.removeItem('user_data_timestamps');

      if (deletePermanentForUid) {
        const prefix = `u_${deletePermanentForUid}:`;
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && k.startsWith(prefix)) localStorage.removeItem(k);
        }
      }
    } catch (e) { }
    try {
      await kv.del('liked');
      await kv.del('user_playlists');
      await kv.del('recently_played');
      if (deletePermanentForUid) {
        const prefix = `u_${deletePermanentForUid}:`;
        const keys = await kv.keys();
        for (const k of keys) {
          if (typeof k === 'string' && k.startsWith(prefix)) {
            await kv.del(k);
          }
        }
      }
    } catch (e) { }
  }, []);

  const restoreUserLocalCache = useCallback(async (uid) => {
    if (!uid) return;
    const sk = (k) => `u_${uid}:${k}`;
    try {
      const kvLiked = await kv.get(sk('liked'));
      if (Array.isArray(kvLiked)) {
        setLikedIds(new Set(kvLiked));
      }

      const rawPl = localStorage.getItem(sk('user_playlists'));
      const kvPl = rawPl ? JSON.parse(rawPl) : await kv.get(sk('user_playlists'));
      if (Array.isArray(kvPl)) {
        setPlaylists(kvPl);
      }

      const rawHist = localStorage.getItem(sk('recently_played'));
      const kvHist = rawHist ? JSON.parse(rawHist) : await kv.get(sk('recently_played'));
      if (Array.isArray(kvHist)) {
        setRecentlyPlayed(kvHist);
      }

      const rawLast = localStorage.getItem(sk('last_playback'));
      if (rawLast) {
        const parsedLast = JSON.parse(rawLast);
        if (parsedLast && parsedLast.trackId) {
          setLastPlayback(parsedLast);
          setCurrentTrackId((prev) => prev || parsedLast.trackId);
          setBaseList((prev) => (prev.length ? prev : [parsedLast.trackId]));
          setQueue((prev) => (prev.length ? prev : [parsedLast.trackId]));
          setDuration(parsedLast.duration || 180);
          setCurrentTime(parsedLast.position || 0);
        }
      }

      const rawEq = localStorage.getItem(sk('audio_eq'));
      if (rawEq) {
        const parsedEq = JSON.parse(rawEq);
        if (parsedEq && Array.isArray(parsedEq.bands)) setEqState(parsedEq);
      }

      const rawCf = localStorage.getItem(sk('audio_crossfade'));
      if (rawCf !== null && Number.isFinite(Number(rawCf))) {
        setCrossfadeSeconds(Math.max(0, Math.min(12, Math.round(Number(rawCf)))));
      }

      const rawKeep = localStorage.getItem(sk('keep_playback_speed'));
      if (rawKeep !== null) {
        const keep = rawKeep === 'true';
        setKeepPlaybackSpeed(keep);
        if (keep) {
          const sp = Number(localStorage.getItem(sk('playback_speed')));
          if (Number.isFinite(sp)) {
            const clamped = Math.max(0.5, Math.min(2, sp));
            setPlaybackSpeed(clamped);
            playbackSpeedRef.current = clamped;
          }
        }
      }

      const rawTheme = localStorage.getItem(sk('theme'));
      if (rawTheme === 'light' || rawTheme === 'dark') {
        setTheme(rawTheme);
      }

      const rawTs = localStorage.getItem(sk('user_data_timestamps'));
      if (rawTs) {
        syncTimestampsRef.current = JSON.parse(rawTs);
      }
      setHasPendingSync(localStorage.getItem(sk('pending_cloud_sync')) === 'true');

      const keys = await kv.keys();
      const savedPrefix = `u_${uid}:saved:`;
      const newSaved = new Set();
      const extraMetas = [];
      for (const k of keys) {
        if (typeof k === 'string' && k.startsWith(savedPrefix)) {
          const sid = k.slice(savedPrefix.length);
          newSaved.add(sid);
          const rec = await kv.get(k).catch(() => null);
          if (rec && rec.meta) {
            extraMetas.push(rec.meta);
          }
        }
      }
      setSavedIds((prev) => new Set([...prev, ...newSaved]));
      if (extraMetas.length > 0) {
        setTracks((prev) => {
          const existingIds = new Set(prev.map((t) => t.id));
          const missing = extraMetas.filter((m) => m && m.id && !existingIds.has(m.id));
          return missing.length > 0 ? [...prev, ...missing] : prev;
        });
      }
    } catch (e) {
      console.warn('User local cache restore warning:', e);
    }
  }, []);

  const applyCloudUserData = useCallback(
    (data, uidOverride) => {
      if (!data) return;
      const uid = uidOverride || clerkUser?.id;
      const sk = (k) => (uid ? `u_${uid}:${k}` : k);

      if (Array.isArray(data.liked)) {
        const nextLiked = new Set(data.liked);
        setLikedIds(nextLiked);
        kv.set(sk('liked'), data.liked).catch(() => { });
      }

      if (Array.isArray(data.playlists)) {
        setPlaylists(data.playlists);
        try {
          localStorage.setItem(sk('user_playlists'), JSON.stringify(data.playlists));
        } catch (e) { }
        kv.set(sk('user_playlists'), data.playlists).catch(() => { });
      }

      if (Array.isArray(data.recentlyPlayed)) {
        setRecentlyPlayed(data.recentlyPlayed);
        try {
          localStorage.setItem(sk('recently_played'), JSON.stringify(data.recentlyPlayed));
        } catch (e) { }
        kv.set(sk('recently_played'), data.recentlyPlayed).catch(() => { });
      }

      if (data.lastPlayback && data.lastPlayback.trackId) {
        setLastPlayback(data.lastPlayback);
        try {
          localStorage.setItem(sk('last_playback'), JSON.stringify(data.lastPlayback));
        } catch (e) { }
      }

      if (data.settings && typeof data.settings === 'object') {
        if (data.settings.eq && Array.isArray(data.settings.eq.bands)) {
          setEqState(data.settings.eq);
          try {
            localStorage.setItem(sk('audio_eq'), JSON.stringify(data.settings.eq));
          } catch (e) { }
        }
        if (typeof data.settings.crossfadeSeconds === 'number') {
          setCrossfadeSeconds(data.settings.crossfadeSeconds);
          try {
            localStorage.setItem(sk('audio_crossfade'), String(data.settings.crossfadeSeconds));
          } catch (e) { }
        }
        if (typeof data.settings.keepPlaybackSpeed === 'boolean') {
          setKeepPlaybackSpeed(data.settings.keepPlaybackSpeed);
          try {
            localStorage.setItem(sk('keep_playback_speed'), String(data.settings.keepPlaybackSpeed));
          } catch (e) { }
        }
        if (typeof data.settings.playbackSpeed === 'number') {
          setPlaybackSpeed(data.settings.playbackSpeed);
          playbackSpeedRef.current = data.settings.playbackSpeed;
          try {
            localStorage.setItem(sk('playback_speed'), String(data.settings.playbackSpeed));
          } catch (e) { }
        }
        if (data.settings.theme === 'light' || data.settings.theme === 'dark') {
          setTheme(data.settings.theme);
          try {
            localStorage.setItem(sk('theme'), data.settings.theme);
          } catch (e) { }
        }
      }

      syncTimestampsRef.current = {
        likedUpdatedAt: data.likedUpdatedAt || 0,
        playlistsUpdatedAt: data.playlistsUpdatedAt || 0,
        recentlyPlayedUpdatedAt: data.recentlyPlayedUpdatedAt || 0,
        savedIdsUpdatedAt: data.savedIdsUpdatedAt || 0,
        settingsUpdatedAt: data.settings?.updatedAt || 0
      };
      try {
        localStorage.setItem(sk('user_data_timestamps'), JSON.stringify(syncTimestampsRef.current));
      } catch (e) { }
    },
    [clerkUser?.id]
  );

  // Sync current user state to MongoDB via verified Clerk session
  const syncWithCloud = useCallback(
    async (overrides = {}) => {
      if (!isSignedIn || !isOnline || !clerkUser?.id) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const token = await getValidToken();
      if (!token) return;

      setIsSyncing(true);
      try {
        const ts = syncTimestampsRef.current;
        const payload = {
          liked: overrides.liked ?? [...likedIds],
          likedUpdatedAt: overrides.likedUpdatedAt ?? (ts.likedUpdatedAt || Date.now()),
          playlists: overrides.playlists ?? playlists,
          playlistsUpdatedAt: overrides.playlistsUpdatedAt ?? (ts.playlistsUpdatedAt || Date.now()),
          recentlyPlayed: overrides.recentlyPlayed ?? recentlyPlayed,
          recentlyPlayedUpdatedAt:
            overrides.recentlyPlayedUpdatedAt ?? (ts.recentlyPlayedUpdatedAt || Date.now()),
          savedIds: overrides.savedIds ?? [...savedIds],
          savedIdsUpdatedAt: overrides.savedIdsUpdatedAt ?? (ts.savedIdsUpdatedAt || Date.now()),
          lastPlayback: overrides.lastPlayback ?? lastPlayback,
          settings: overrides.settings ?? {
            eq: eqState,
            crossfadeSeconds,
            keepPlaybackSpeed,
            playbackSpeed,
            theme,
            updatedAt: ts.settingsUpdatedAt || Date.now()
          }
        };

        const res = await syncUserDataApi(payload, token);
        if (res && res.data) {
          applyCloudUserData(res.data, clerkUser.id);
        }
        setHasPendingSync(false);
        try {
          localStorage.removeItem(scopedKey('pending_cloud_sync'));
        } catch (e) { }
      } catch (err) {
        if (err && err.status === 401) {
          showToast('Your session expired. Please sign in again to sync.');
          if (openSignIn) openSignIn();
        } else {
          console.warn('Cloud sync deferred:', err.message);
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [
      isSignedIn,
      isOnline,
      clerkUser?.id,
      getValidToken,
      likedIds,
      playlists,
      recentlyPlayed,
      savedIds,
      lastPlayback,
      eqState,
      crossfadeSeconds,
      keepPlaybackSpeed,
      playbackSpeed,
      theme,
      applyCloudUserData,
      scopedKey,
      showToast,
      openSignIn
    ]
  );

  const likedIdsRef = useRef(likedIds);
  const playlistsRef = useRef(playlists);
  useEffect(() => {
    likedIdsRef.current = likedIds;
    playlistsRef.current = playlists;
  }, [likedIds, playlists]);

  // Handle Clerk Sign-In, Sign-Out (only when genuinely online & Clerk loaded), and Guest Merge Offer
  useEffect(() => {
    // If offline at startup and Clerk hasn't loaded yet, restore cached user's offline songs immediately
    if (!isOnline && isOfflineSessionFallback && cachedOfflineProfile?.id) {
      if (cloudInitializedForUserRef.current !== cachedOfflineProfile.id) {
        cloudInitializedForUserRef.current = cachedOfflineProfile.id;
        restoreUserLocalCache(cachedOfflineProfile.id);
      }
      return;
    }

    if (!authLoaded) return;

    // Detect sign-out ONLY when online and Clerk previously had an active session
    if (isOnline && wasClerkSignedInRef.current && !rawIsSignedIn) {
      cloudInitializedForUserRef.current = null;
      wasClerkSignedInRef.current = false;
      setCachedOfflineProfile(null);
      try {
        localStorage.removeItem('last_signed_in_uid');
        localStorage.removeItem('last_signed_in_profile');
      } catch (e) { }
      clearPersonalLocalData(null);
      showToast('Signed out — personal data cleared');
    }
    if (isOnline && rawIsSignedIn) {
      wasClerkSignedInRef.current = true;
    }
    prevSignedInRef.current = rawIsSignedIn;

    if (!isSignedIn || !clerkUser?.id) return;

    // Resume any action the guest was trying to perform before signing in
    if (pendingAuthActionRef.current) {
      const fn = pendingAuthActionRef.current;
      pendingAuthActionRef.current = null;
      setTimeout(() => fn(), 100);
    }

    if (rawIsSignedIn && rawClerkUser?.id) {
      setCachedOfflineProfile(rawClerkUser);
      try {
        localStorage.setItem('last_signed_in_uid', rawClerkUser.id);
        localStorage.setItem('last_signed_in_profile', JSON.stringify(rawClerkUser));
      } catch (e) { }
    }

    if (cloudInitializedForUserRef.current === clerkUser.id) return;
    cloudInitializedForUserRef.current = clerkUser.id;
    try {
      localStorage.setItem('last_signed_in_uid', clerkUser.id);
      localStorage.setItem('last_signed_in_profile', JSON.stringify(clerkUser));
      const tourKey = `notspotify_tour_seen_${clerkUser.id}`;
      if (!localStorage.getItem(tourKey)) {
        setTourStep(0);
        setTourOpen(true);
      }
    } catch (e) { }

    (async () => {
      const guestLikes = [...likedIdsRef.current];
      const guestPlaylists = playlistsRef.current.slice();

      await restoreUserLocalCache(clerkUser.id);

      if (!isOnline) return;
      const token = await getValidToken();
      if (!token) return;

      try {
        const res = await fetchUserDataApi(token);
        const cloudData = res?.data;
        if (!cloudData) return;

        const alreadyMergedKey = `clerk_merged_${clerkUser.id}`;
        const hasGuestData =
          !localStorage.getItem(alreadyMergedKey) &&
          (guestLikes.length > 0 || guestPlaylists.length > 0) &&
          (!cloudData.liked?.length && !cloudData.playlists?.length);

        if (hasGuestData) {
          setGuestMergeOffer({
            likes: guestLikes,
            playlists: guestPlaylists
          });
          applyCloudUserData(
            {
              ...cloudData,
              liked: guestLikes,
              playlists: guestPlaylists
            },
            clerkUser.id
          );
        } else if (localStorage.getItem(`u_${clerkUser.id}:pending_cloud_sync`) === 'true') {
          await syncWithCloud();
        } else {
          applyCloudUserData(cloudData, clerkUser.id);
        }
      } catch (err) {
        if (err && err.status === 401) {
          showToast('Your session expired. Please sign in again to sync.');
        } else {
          console.warn('Initial cloud data fetch failed:', err.message);
        }
      }
    })();
  }, [
    authLoaded,
    isSignedIn,
    clerkUser?.id,
    isOnline,
    getValidToken,
    clearPersonalLocalData,
    restoreUserLocalCache,
    applyCloudUserData,
    syncWithCloud,
    showToast
  ]);

  // Auto-sync offline changes when connection returns
  useEffect(() => {
    if (isOnline && isSignedIn && hasPendingSync) {
      syncWithCloud();
    }
  }, [isOnline, isSignedIn, hasPendingSync, syncWithCloud]);

  const handleMergeGuestData = useCallback(async () => {
    if (!guestMergeOffer || !clerkUser?.id) return;
    try {
      localStorage.setItem(`clerk_merged_${clerkUser.id}`, 'true');
    } catch (e) { }
    const mergedLikes = [...new Set([...likedIds, ...guestMergeOffer.likes])];
    const existingNames = new Set(playlists.map((p) => p.name.trim().toLowerCase()));
    const mergedPlaylists = [
      ...playlists,
      ...guestMergeOffer.playlists.filter((gp) => !existingNames.has(gp.name.trim().toLowerCase()))
    ];
    setLikedIds(new Set(mergedLikes));
    setPlaylists(mergedPlaylists);
    setGuestMergeOffer(null);
    await syncWithCloud({
      liked: mergedLikes,
      likedUpdatedAt: Date.now(),
      playlists: mergedPlaylists,
      playlistsUpdatedAt: Date.now()
    });
    showToast('Guest likes and playlists merged into your account!');
  }, [guestMergeOffer, clerkUser?.id, likedIds, playlists, syncWithCloud, showToast]);

  const handleDiscardGuestData = useCallback(async () => {
    if (!clerkUser?.id) return;
    try {
      localStorage.setItem(`clerk_merged_${clerkUser.id}`, 'true');
    } catch (e) { }
    setGuestMergeOffer(null);
    const token = await getValidToken();
    if (token) {
      const res = await fetchUserDataApi(token).catch(() => null);
      if (res?.data) applyCloudUserData(res.data);
    }
    showToast('Loaded your account data');
  }, [clerkUser?.id, getValidToken, applyCloudUserData, showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      cloudInitializedForUserRef.current = null;
      wasClerkSignedInRef.current = false;
      prevSignedInRef.current = false;
      setCachedOfflineProfile(null);
      try {
        localStorage.removeItem('last_signed_in_uid');
        localStorage.removeItem('last_signed_in_profile');
      } catch (e) { }
      await clearPersonalLocalData();
      await clerkSignOut();
      showToast('Signed out — personal data cleared');
    } catch (err) {
      showToast('Could not sign out');
    }
  }, [clerkSignOut, clearPersonalLocalData, showToast]);

  // Theme synchronization (instant switch with zero transition delay)
  useEffect(() => {
    delete document.documentElement.dataset.accentFade;
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(scopedKey('theme'), theme);
    } catch (e) { }
  }, [theme, scopedKey]);

  // Accent color synchronization (pink, green, blue, orange, navy)
  useEffect(() => {
    document.documentElement.dataset.accent = accentColor;
    try {
      localStorage.setItem(scopedKey('accent_color'), accentColor);
      localStorage.setItem('accent_color', accentColor);
    } catch (e) { }
  }, [accentColor, scopedKey]);

  // Random accent interval (cycles every 20 seconds with a 3s fade only on accent change)
  useEffect(() => {
    try {
      localStorage.setItem('random_accent', String(randomAccent));
    } catch (e) { }
    if (!randomAccent) {
      delete document.documentElement.dataset.accentFade;
      return;
    }
    const ACCENTS = ['pink', 'green', 'blue', 'orange', 'navy'];
    let fadeTimeout = null;
    const timer = setInterval(() => {
      document.documentElement.dataset.accentFade = 'true';
      setAccentColor((prev) => {
        const pool = ACCENTS.filter((c) => c !== prev);
        return pool[Math.floor(Math.random() * pool.length)];
      });
      if (fadeTimeout) clearTimeout(fadeTimeout);
      fadeTimeout = setTimeout(() => {
        delete document.documentElement.dataset.accentFade;
      }, 3100);
    }, 20000);
    return () => {
      clearInterval(timer);
      if (fadeTimeout) clearTimeout(fadeTimeout);
      delete document.documentElement.dataset.accentFade;
    };
  }, [randomAccent]);

  // Check if a track is available offline (supported for all saved/uploaded tracks)
  const isAvailable = useCallback(
    (t) => {
      if (!t) return false;
      return t.kind === 'up' || savedIds.has(t.id);
    },
    [savedIds]
  );

  // Fetch Audius Trending tracks when online
  useEffect(() => {
    if (!isOnline || offlineMode) return;
    const controller = new AbortController();
    setAudiusLoading(true);
    fetchAudiusTrendingApi({ genre: audiusGenre, limit: 20, signal: controller.signal })
      .then((res) => {
        let list = Array.isArray(res?.tracks) ? res.tracks : [];
        if (hideExplicit) list = list.filter((t) => !t.explicit);
        setAudiusTrending(list);
        registerExternalTracks(list);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn('Audius trending fetch skipped:', err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setAudiusLoading(false);
      });
    return () => controller.abort();
  }, [isOnline, offlineMode, audiusGenre, hideExplicit, registerExternalTracks]);

  // Initialize Audio Context on demand (with 5-band Equalizer chain)
  const initAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        ctx.onstatechange = () => {
          if (isPlayingRef.current && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
            ctx.resume().catch(() => { });
          }
        };
        const gain = ctx.createGain();
        gain.gain.value = isMuted ? 0 : volume;
        gain.connect(ctx.destination);

        const filters = EQ_BANDS.map((band, idx) => {
          const filter = ctx.createBiquadFilter();
          filter.type = band.type;
          filter.frequency.value = band.freq;
          if (band.type === 'peaking') {
            filter.Q.value = 1.0;
          }
          filter.gain.value = eqState.bands[idx] ?? 0;
          return filter;
        });

        for (let i = 0; i < filters.length - 1; i++) {
          filters[i].connect(filters[i + 1]);
        }
        if (filters.length > 0) {
          filters[filters.length - 1].connect(gain);
        }

        eqFiltersRef.current = filters;
        audioContextRef.current = ctx;
        gainNodeRef.current = gain;
      }
    }
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume().catch(() => { });
    }
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
  }, [isMuted, volume, eqState.bands]);

  // Sync Equalizer gains in real time
  useEffect(() => {
    if (eqFiltersRef.current.length === 5) {
      eqState.bands.forEach((db, idx) => {
        if (eqFiltersRef.current[idx]) {
          eqFiltersRef.current[idx].gain.value = db;
        }
      });
    }
  }, [eqState.bands]);

  const persistEqState = useCallback(
    (nextEq) => {
      setEqState(nextEq);
      try {
        localStorage.setItem(scopedKey('audio_eq'), JSON.stringify(nextEq));
      } catch (e) { }
      kv.set(scopedKey('audio_eq'), nextEq).catch(() => { });
      if (isSignedIn) markPendingSync('settingsUpdatedAt');
    },
    [isSignedIn, markPendingSync, scopedKey]
  );

  const handleSelectEqPreset = useCallback(
    (presetId) => {
      const found = EQ_PRESETS.find((p) => p.id === presetId);
      if (!found) return;
      const nextBands = found.bands ? found.bands.slice() : eqState.customBands.slice();
      persistEqState({
        preset: found.id,
        bands: nextBands,
        customBands: eqState.customBands
      });
      showToast(`Equalizer: ${found.label}`);
    },
    [eqState.customBands, persistEqState, showToast]
  );

  const handleChangeEqBand = useCallback(
    (bandIndex, dbValue) => {
      const clamped = Math.max(-12, Math.min(12, Number(dbValue) || 0));
      const nextBands = eqState.bands.slice();
      nextBands[bandIndex] = clamped;
      persistEqState({
        preset: 'custom',
        bands: nextBands,
        customBands: nextBands
      });
    },
    [eqState.bands, persistEqState]
  );

  const handleChangeCrossfade = useCallback(
    (seconds) => {
      const clamped = Math.max(0, Math.min(12, Math.round(Number(seconds) || 0)));
      setCrossfadeSeconds(clamped);
      try {
        localStorage.setItem(scopedKey('audio_crossfade'), String(clamped));
      } catch (e) { }
      kv.set(scopedKey('audio_crossfade'), clamped).catch(() => { });
      if (isSignedIn) markPendingSync('settingsUpdatedAt');
      showToast(
        clamped === 0
          ? 'Crossfade off (Gapless playback active)'
          : `Crossfade set to ${clamped}s`
      );
    },
    [isSignedIn, markPendingSync, scopedKey, showToast]
  );

  const cancelCrossfade = useCallback(() => {
    isCrossfadingRef.current = false;
    const out = crossfadeOutRef.current;
    if (out.timer) {
      clearTimeout(out.timer);
      clearInterval(out.timer);
      out.timer = null;
    }
    if (out.bufferSource) {
      try {
        out.bufferSource.stop();
      } catch (e) { }
      try {
        out.bufferSource.disconnect();
      } catch (e) { }
      out.bufferSource = null;
    }
    if (out.gainNode) {
      try {
        out.gainNode.disconnect();
      } catch (e) { }
      out.gainNode = null;
    }
    if (out.audio) {
      try {
        out.audio.pause();
        out.audio.src = '';
      } catch (e) { }
      out.audio = null;
    }
  }, []);

  const handleChangePlaybackSpeed = useCallback(
    (newSpeed) => {
      const clamped = Math.max(0.5, Math.min(2, Math.round(Number(newSpeed) * 100) / 100));
      setPlaybackSpeed(clamped);
      playbackSpeedRef.current = clamped;

      if (keepPlaybackSpeed) {
        try {
          localStorage.setItem(scopedKey('playback_speed'), String(clamped));
        } catch (e) { }
      }

      if (streamAudioRef.current) {
        streamAudioRef.current.playbackRate = clamped;
        streamAudioRef.current.preservesPitch = true;
      }

      if (bufferSourceRef.current && audioContextRef.current) {
        const ctx = audioContextRef.current;
        const anchor = bufferAnchorRef.current;
        const nowPos = anchor.trackPos + (ctx.currentTime - anchor.ctxTime) * anchor.rate;
        bufferSourceRef.current.playbackRate.value = clamped;
        bufferAnchorRef.current = { ctxTime: ctx.currentTime, trackPos: nowPos, rate: clamped };
      }
    },
    [keepPlaybackSpeed]
  );

  const handleToggleKeepSpeed = useCallback(() => {
    setKeepPlaybackSpeed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(scopedKey('keep_playback_speed'), String(next));
        if (next) {
          localStorage.setItem(scopedKey('playback_speed'), String(playbackSpeedRef.current));
        } else {
          localStorage.removeItem(scopedKey('playback_speed'));
        }
      } catch (e) { }
      if (isSignedIn) markPendingSync('settingsUpdatedAt');
      showToast(next ? 'Speed kept across songs' : 'Speed resets to 1x on song change');
      return next;
    });
  }, [isSignedIn, markPendingSync, scopedKey, showToast]);

  // Apply volume changes
  useEffect(() => {
    const effectiveVol = isMuted ? 0 : volume;
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = effectiveVol;
    }
    if (streamAudioRef.current) {
      streamAudioRef.current.volume = effectiveVol;
    }
  }, [volume, isMuted]);

  // Load Tracks from MongoDB Atlas and restore IndexedDB (with full offline fallback)
  const loadInitialData = useCallback(async () => {
    let loaded = [];
    let fetchedOnline = false;

    try {
      const serverFiles = await fetchTracksApi();
      loaded = serverFiles.map((f) => {
        const clean = cleanSongName(f.title || f.originalname);
        const tid = f.id || ('c_' + f.clean_id);
        return {
          id: tid,
          public_id: f.public_id,
          clean_id: f.clean_id,
          t: clean.title || f.title || 'Song',
          title: clean.title || f.title || 'Song',
          a: clean.artist !== 'Uploaded' ? clean.artist : (f.artist || 'Uploaded'),
          artist: clean.artist !== 'Uploaded' ? clean.artist : (f.artist || 'Uploaded'),
          category: f.category || f.tag || 'Bollywood',
          tag: f.category || f.tag || 'Bollywood',
          originalname: f.originalname || f.title,
          kind: 'cloud',
          url: f.url,
          cover: f.cover || '',
          dur: f.duration || 180,
          duration: f.duration || 180,
          h: hashStr(clean.title || tid) % 360,
          bytes: f.bytes,
          ownerClerkId: f.ownerClerkId || null,
          created_at: f.created_at
        };
      });
      fetchedOnline = true;
      try {
        localStorage.setItem('cached_tracks', JSON.stringify(loaded));
      } catch (e) { }
      kv.set('cached_tracks', loaded).catch(() => { });
    } catch (err) {
      console.warn('Offline or server unreachable, loading cached tracks:', err);
      try {
        const kvCached = await kv.get('cached_tracks');
        if (Array.isArray(kvCached) && kvCached.length > 0) {
          loaded = kvCached;
        } else {
          const lsRaw = localStorage.getItem('cached_tracks');
          const lsParsed = lsRaw ? JSON.parse(lsRaw) : [];
          if (Array.isArray(lsParsed)) loaded = lsParsed;
        }
      } catch (cacheErr) {
        console.warn('Cache read error:', cacheErr);
      }
      if (loaded.length === 0) {
        showToast('You are offline — showing saved songs');
      }
    }

    // Restore from IndexedDB
    try {
      const keys = await kv.keys();
      const liked = await kv.get('liked');
      if (Array.isArray(liked)) {
        setLikedIds(new Set(liked));
      }

      const storedPlaylists = await kv.get('user_playlists');
      if (Array.isArray(storedPlaylists)) {
        setPlaylists((prev) => {
          if (prev.length > 0) return prev;
          try {
            localStorage.setItem('user_playlists', JSON.stringify(storedPlaylists));
          } catch (e) { }
          return storedPlaylists;
        });
      }

      const storedHistory = await kv.get('recently_played');
      if (Array.isArray(storedHistory)) {
        setRecentlyPlayed((prev) => {
          if (prev.length > 0) return prev;
          try {
            localStorage.setItem('recently_played', JSON.stringify(storedHistory));
          } catch (e) { }
          return storedHistory;
        });
      }

      let activeUid = clerkUser?.id || null;
      if (!activeUid) {
        try {
          activeUid = localStorage.getItem('last_signed_in_uid');
        } catch (e) { }
      }
      const scopedSavedPrefix = activeUid ? `u_${activeUid}:saved:` : null;

      const newSaved = new Set();
      for (const k of keys) {
        if (typeof k !== 'string') continue;
        let sid = null;
        if (k.startsWith('saved:')) {
          sid = k.slice(6);
        } else if (scopedSavedPrefix && k.startsWith(scopedSavedPrefix)) {
          sid = k.slice(scopedSavedPrefix.length);
        }

        if (sid) {
          newSaved.add(sid);
          if (!loaded.some((x) => x.id === sid)) {
            const savedRec = await kv.get(k);
            if (savedRec && savedRec.meta) {
              loaded.push(savedRec.meta);
            }
          }
        } else if (k.startsWith('up:')) {
          const upRecord = await kv.get(k);
          if (upRecord && upRecord.meta) {
            if (!loaded.some((x) => x.id === upRecord.meta.id)) {
              loaded.push(upRecord.meta);
            }
          }
        }
      }
      setSavedIds((prev) => new Set([...prev, ...newSaved]));
    } catch (dbErr) {
      console.warn('IndexedDB restore error:', dbErr);
    }

    setTracks(loaded);
    setIsInitialLoading(false);

    if (!fetchedOnline && loaded.length === 0) {
      showToast('Offline: no saved songs found on this device');
    }

    // Restore last played song & position once on startup (paused)
    if (!restoredOnceRef.current) {
      restoredOnceRef.current = true;
      try {
        const rawLast = localStorage.getItem('last_playback');
        const parsedLast = rawLast ? JSON.parse(rawLast) : null;
        if (parsedLast && parsedLast.trackId) {
          const matched = loaded.find((t) => t.id === parsedLast.trackId);
          if (matched) {
            const dur = parsedLast.duration || matched.dur || 180;
            const pos = Math.max(0, Math.min(dur - 0.5, parsedLast.position || 0));
            setCurrentTrackId(matched.id);
            setBaseList([matched.id]);
            setQueue([matched.id]);
            setDuration(dur);
            setCurrentTime(pos);
            setLastPlayback({
              trackId: matched.id,
              position: pos,
              duration: dur,
              updatedAt: parsedLast.updatedAt || Date.now()
            });
          }
        }
      } catch (e) { }
    }
  }, [showToast]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleDeleteAccount = useCallback(async () => {
    const token = await getValidToken();
    if (!token) return;
    try {
      const uid = clerkUser?.id || null;
      await deleteUserAccountApi(token);
      await clearPersonalLocalData(uid);
      await clerkSignOut();
      loadInitialData();
      showToast('Account and all associated data deleted');
    } catch (err) {
      showToast(err.message || 'Could not delete account');
    }
  }, [clerkUser?.id, getValidToken, clearPersonalLocalData, clerkSignOut, loadInitialData, showToast]);

  // Network online/offline listeners & PWA install prompt listener
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast('Back online! Syncing your library...');
      loadInitialData();
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast('You are offline. Saved songs still play.');
    };
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    const handleAppInstalled = () => {
      setInstallPromptEvent(null);
      setIsAppInstalled(true);
      showToast('notspotify installed!');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [loadInitialData, showToast]);

  const handleInstallApp = useCallback(async () => {
    if (installPromptEvent) {
      installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice.catch(() => null);
      if (choice && choice.outcome === 'accepted') {
        setInstallPromptEvent(null);
      }
      return;
    }
    showToast('To install: open browser menu and tap "Install" or "Add to Home Screen"');
  }, [installPromptEvent, showToast]);

  // Decode buffer helper for waveform / offline audio
  const getAudioBuffer = useCallback(
    async (track) => {
      if (!track) return null;
      if (audioBufferCache[track.id]) return audioBufferCache[track.id];

      initAudioContext();
      const ctx = audioContextRef.current;
      if (!ctx) return null;

      try {
        let arrayBuf;
        if (track.kind === 'up') {
          const r = await kv.get('up:' + track.id);
          if (!r) throw new Error('Local file not found');
          arrayBuf = r.data.slice(0);
        } else {
          let fallbackUid = null;
          try {
            fallbackUid = clerkUser?.id || localStorage.getItem('last_signed_in_uid');
          } catch (e) { }
          const s =
            (await kv.get(scopedKey('saved:' + track.id))) ||
            (fallbackUid ? await kv.get(`u_${fallbackUid}:saved:${track.id}`) : null) ||
            (await kv.get('saved:' + track.id));
          if (s && Array.isArray(s.channels) && s.channels.length > 0 && s.length && s.sampleRate) {
            const reconstructed = ctx.createBuffer(s.channels.length, s.length, s.sampleRate);
            for (let ch = 0; ch < s.channels.length; ch++) {
              reconstructed.copyToChannel(new Float32Array(s.channels[ch]), ch);
            }
            setAudioBufferCache((prev) => ({ ...prev, [track.id]: reconstructed }));
            return reconstructed;
          } else if (s && s.data) {
            arrayBuf = s.data.slice(0);
          } else if (track.url) {
            const resp = await fetch(track.url);
            if (!resp.ok) throw new Error('Network response not ok');
            arrayBuf = await resp.arrayBuffer();
          }
        }

        if (arrayBuf) {
          const decoded = await ctx.decodeAudioData(arrayBuf);
          setAudioBufferCache((prev) => ({ ...prev, [track.id]: decoded }));
          return decoded;
        }
      } catch (e) {
        console.warn('Audio decoding error:', e);
      }
      return null;
    },
    [audioBufferCache, initAudioContext, scopedKey]
  );

  // Record track in Recently Played (max 30 unique, newest first; requires sign-in)
  const recordRecentlyPlayed = useCallback(
    (trackId) => {
      if (!trackId || !isSignedIn) return;
      const now = Date.now();
      setRecentlyPlayed((prev) => {
        const next = [
          { trackId, playedAt: now },
          ...prev.filter((item) => item.trackId !== trackId)
        ].slice(0, 30);
        try {
          localStorage.setItem(scopedKey('recently_played'), JSON.stringify(next));
        } catch (e) { }
        kv.set(scopedKey('recently_played'), next).catch(() => { });
        markPendingSync('recentlyPlayedUpdatedAt');
        if (isOnline) {
          syncWithCloud({ recentlyPlayed: next, recentlyPlayedUpdatedAt: now });
        }
        return next;
      });
    },
    [isSignedIn, isOnline, scopedKey, markPendingSync, syncWithCloud]
  );

  // Save last played song & position (saves locally every tick; cloud sync only on pause/seek/track change)
  const saveLastPlayback = useCallback(
    (trackId, position, dur, shouldMarkSync = false) => {
      if (!trackId || !isSignedIn) return;
      const payload = {
        trackId,
        position: Math.max(0, position || 0),
        duration: dur || 180,
        updatedAt: Date.now()
      };
      setLastPlayback(payload);
      try {
        localStorage.setItem(scopedKey('last_playback'), JSON.stringify(payload));
      } catch (e) { }
      if (shouldMarkSync) {
        markPendingSync();
      }
    },
    [isSignedIn, scopedKey, markPendingSync]
  );

  const handleClearHistory = useCallback(() => {
    setRecentlyPlayed([]);
    setLastPlayback(null);
    try {
      localStorage.removeItem(scopedKey('recently_played'));
      localStorage.removeItem(scopedKey('last_playback'));
    } catch (e) { }
    kv.del(scopedKey('recently_played')).catch(() => { });
    if (isSignedIn) {
      const now = Date.now();
      markPendingSync('recentlyPlayedUpdatedAt');
      if (isOnline) {
        syncWithCloud({ recentlyPlayed: [], recentlyPlayedUpdatedAt: now, lastPlayback: null });
      }
    }
    showToast('Listening history cleared');
  }, [scopedKey, isSignedIn, isOnline, markPendingSync, syncWithCloud, showToast]);

  // Play a track
  const playTrack = useCallback(
    async (id, list, shuffleOverride, startOffset = 0, fadeInDuration = 0) => {
      initAudioContext();
      const target = tracksMap[id];
      if (!target) return;

      if (fadeInDuration <= 0) {
        cancelCrossfade();
      }

      const useShuffle = typeof shuffleOverride === 'boolean' ? shuffleOverride : shuffle;
      if (typeof shuffleOverride === 'boolean') {
        setShuffle(shuffleOverride);
      }

      // Reset playback speed to 1x when changing song unless keepPlaybackSpeed is enabled
      let effectiveRate = playbackSpeedRef.current;
      if (id !== currentTrackId && !keepPlaybackSpeed && effectiveRate !== 1) {
        effectiveRate = 1;
        setPlaybackSpeed(1);
        playbackSpeedRef.current = 1;
      }

      const currentList = list && list.length ? list : baseList.includes(id) ? baseList : [id];
      setBaseList(currentList);

      // Build queue
      let newQueue = currentList.slice();
      if (useShuffle) {
        const rest = newQueue.filter((x) => x !== id);
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        newQueue = [id, ...rest];
      }

      const offset = Math.max(0, startOffset || 0);
      listenedRef.current = { trackId: id, seconds: 0, counted: false };
      pendingSeekRef.current = offset;

      setQueue(newQueue);
      setCurrentTrackId(id);
      setCurrentTime(offset);
      setDuration(target.dur || target.duration || 180);
      setIsPlaying(true);
      saveLastPlayback(id, offset, target.dur || target.duration || 180);

      // Stop existing Web Audio source
      tokenRef.current++;
      if (bufferSourceRef.current) {
        try {
          bufferSourceRef.current.stop();
        } catch (e) { }
        bufferSourceRef.current.disconnect();
        bufferSourceRef.current = null;
      }

      // Stop HTML5 Audio if playing (and clear src if switching to an offline buffer)
      const isOfflineTrack = target.kind === 'up' || savedIds.has(id) || Boolean(audioBufferCache[id]);
      if (streamAudioRef.current) {
        streamAudioRef.current.pause();
        streamAudioRef.current.currentTime = 0;
        if (isOfflineTrack) {
          streamAudioRef.current.removeAttribute('src');
          streamAudioRef.current.load();
        }
      }

      if (isOfflineTrack) {
        try {
          let fallbackUid = null;
          try {
            fallbackUid = clerkUser?.id || localStorage.getItem('last_signed_in_uid');
          } catch (e) { }
          const offlineRec =
            target.kind === 'up'
              ? await kv.get('up:' + target.id)
              : (await kv.get(scopedKey('saved:' + target.id))) ||
              (fallbackUid ? await kv.get(`u_${fallbackUid}:saved:${target.id}`) : null) ||
              (await kv.get('saved:' + target.id));

          // Fast path: play compressed ArrayBuffer OR legacy PCM via native <audio> Blob URL
          if (offlineRec && (offlineRec.data || (Array.isArray(offlineRec.channels) && offlineRec.channels.length > 0 && offlineRec.length && offlineRec.sampleRate))) {
            try {
              const prevSrc = streamAudioRef.current?.src;
              if (prevSrc && prevSrc.startsWith('blob:')) {
                try { URL.revokeObjectURL(prevSrc); } catch (e) { }
              }

              let blob;
              if (offlineRec.data) {
                blob = new Blob([offlineRec.data], {
                  type: offlineRec.mimeType || 'audio/mpeg'
                });
              } else {
                // Convert legacy Float32 PCM channels to a standard 16-bit WAV Blob for reliable native <audio> playback
                const numCh = offlineRec.channels.length;
                const numFrames = offlineRec.length;
                const sr = offlineRec.sampleRate;
                const wavBuf = new ArrayBuffer(44 + numFrames * numCh * 2);
                const view = new DataView(wavBuf);
                const writeStr = (off, str) => {
                  for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
                };
                writeStr(0, 'RIFF');
                view.setUint32(4, 36 + numFrames * numCh * 2, true);
                writeStr(8, 'WAVE');
                writeStr(12, 'fmt ');
                view.setUint32(16, 16, true);
                view.setUint16(20, 1, true);
                view.setUint16(22, numCh, true);
                view.setUint32(24, sr, true);
                view.setUint32(28, sr * numCh * 2, true);
                view.setUint16(32, numCh * 2, true);
                view.setUint16(34, 16, true);
                writeStr(36, 'data');
                view.setUint32(40, numFrames * numCh * 2, true);
                let byteOffset = 44;
                for (let i = 0; i < numFrames; i++) {
                  for (let ch = 0; ch < numCh; ch++) {
                    const sample = Math.max(-1, Math.min(1, offlineRec.channels[ch][i] || 0));
                    view.setInt16(byteOffset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
                    byteOffset += 2;
                  }
                }
                blob = new Blob([wavBuf], { type: 'audio/wav' });
              }

              const blobUrl = URL.createObjectURL(blob);
              if (!streamAudioRef.current) {
                const audio = new Audio();
                audio.crossOrigin = 'anonymous';
                audio.playsInline = true;
                audio.preload = 'auto';
                audio.setAttribute('playsinline', '');
                audio.setAttribute('webkit-playsinline', '');
                audio.addEventListener('ended', () => {
                  if (handleNextRef.current) handleNextRef.current(true);
                });
                audio.addEventListener('timeupdate', () => {
                  setCurrentTime(audio.currentTime);
                });
                audio.addEventListener('loadedmetadata', () => {
                  if (audio.duration && isFinite(audio.duration)) {
                    setDuration(audio.duration);
                    if (pendingSeekRef.current > 0) {
                      const seekTo = Math.min(audio.duration - 0.2, pendingSeekRef.current);
                      audio.currentTime = seekTo;
                      setCurrentTime(seekTo);
                      pendingSeekRef.current = 0;
                    }
                  }
                });
                audio.addEventListener('error', () => {
                  showToast('Error playing offline audio');
                });
                streamAudioRef.current = audio;
              }
              if (audioContextRef.current && audioContextRef.current.state !== 'running') {
                audioContextRef.current.resume().catch(() => { });
              }
              streamAudioRef.current.src = blobUrl;
              streamAudioRef.current.volume = isMuted ? 0 : volume;
              streamAudioRef.current.playbackRate = effectiveRate;
              streamAudioRef.current.preservesPitch = true;
              await streamAudioRef.current.play();
              return;
            } catch (blobErr) {
              console.warn('Blob offline play fallback to WebAudio:', blobErr);
            }
          }

          initAudioContext();
          const buf = await getAudioBuffer(target);
          if (!buf) throw new Error('Buffer decode failed');
          const ctx = audioContextRef.current;
          if (!ctx) throw new Error('AudioContext unavailable');
          if (ctx.state !== 'running') {
            ctx.resume().catch(() => { });
          }
          setDuration(buf.duration);

          const safeOffset = Math.max(0, Math.min(buf.duration - 0.2, offset));
          setCurrentTime(safeOffset);

          const deckGain = ctx.createGain();
          if (fadeInDuration > 0) {
            const now = ctx.currentTime;
            deckGain.gain.setValueAtTime(0, now);
            deckGain.gain.linearRampToValueAtTime(1, now + fadeInDuration);
          } else {
            deckGain.gain.value = 1;
          }
          deckGain.connect(eqFiltersRef.current[0] || gainNodeRef.current);
          bufferGainRef.current = deckGain;

          const myToken = ++tokenRef.current;
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = effectiveRate;
          src.connect(deckGain);
          startAtRef.current = ctx.currentTime - safeOffset;
          bufferAnchorRef.current = { ctxTime: ctx.currentTime, trackPos: safeOffset, rate: effectiveRate };
          src.start(0, safeOffset);
          src.onended = () => {
            if (myToken === tokenRef.current) {
              if (handleNextRef.current) handleNextRef.current(true);
            }
          };
          bufferSourceRef.current = src;
        } catch (err) {
          showToast('Could not play offline track');
        }
      } else if (target.url) {
        if (offlineMode || !isOnline) {
          setIsPlaying(false);
          showToast('Song not saved for offline playback');
          return;
        }
        // Stream via HTML5 Audio element
        if (!streamAudioRef.current) {
          const audio = new Audio();
          audio.crossOrigin = 'anonymous';
          audio.playsInline = true;
          audio.preload = 'auto';
          audio.setAttribute('playsinline', '');
          audio.setAttribute('webkit-playsinline', '');
          audio.addEventListener('ended', () => {
            if (handleNextRef.current) handleNextRef.current(true);
          });
          audio.addEventListener('timeupdate', () => {
            setCurrentTime(audio.currentTime);
          });
          audio.addEventListener('loadedmetadata', () => {
            if (audio.duration && isFinite(audio.duration)) {
              setDuration(audio.duration);
              if (pendingSeekRef.current > 0) {
                const seekTo = Math.min(audio.duration - 0.2, pendingSeekRef.current);
                audio.currentTime = seekTo;
                setCurrentTime(seekTo);
                pendingSeekRef.current = 0;
              }
            }
          });
          audio.addEventListener('error', () => {
            showToast('Error streaming audio');
          });
          if (audioContextRef.current && !mediaSourceRef.current) {
            try {
              const ctx = audioContextRef.current;
              const deckGain = ctx.createGain();
              deckGain.gain.value = 1;
              deckGain.connect(eqFiltersRef.current[0] || gainNodeRef.current);
              const mediaSrc = ctx.createMediaElementSource(audio);
              mediaSrc.connect(deckGain);
              mediaSourceRef.current = mediaSrc;
              streamGainRef.current = deckGain;
            } catch (e) {
              console.warn('MediaElementSource EQ attach skipped:', e);
            }
          }
          streamAudioRef.current = audio;
        }

        if (streamGainRef.current && audioContextRef.current) {
          const now = audioContextRef.current.currentTime;
          streamGainRef.current.gain.cancelScheduledValues(now);
          if (fadeInDuration > 0) {
            streamGainRef.current.gain.setValueAtTime(0, now);
            streamGainRef.current.gain.linearRampToValueAtTime(1, now + fadeInDuration);
          } else {
            streamGainRef.current.gain.setValueAtTime(1, now);
          }
        }

        streamAudioRef.current.src = target.url;
        streamAudioRef.current.volume = isMuted ? 0 : volume;
        streamAudioRef.current.playbackRate = effectiveRate;
        streamAudioRef.current.preservesPitch = true;
        streamAudioRef.current.play().catch((e) => console.warn('Stream play err:', e));

        // Background fetch buffer for waveform (skip for remote Audius streams — uses fallback waveform)
        if (target.source !== 'audius') {
          getAudioBuffer(target).then((buf) => {
            if (buf && buf.duration) setDuration(buf.duration);
          });
        }
      }

      // Update MediaSession
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        const coverSrc = getCoverImg(target);
        navigator.mediaSession.metadata = new MediaMetadata({
          title: target.t || target.title,
          artist: target.a || target.artist || 'Uploaded',
          album: target.category || 'notspotify',
          artwork: [
            { src: coverSrc, sizes: '96x96', type: 'image/jpeg' },
            { src: coverSrc, sizes: '192x192', type: 'image/jpeg' },
            { src: coverSrc, sizes: '512x512', type: 'image/jpeg' }
          ]
        });
        navigator.mediaSession.playbackState = 'playing';
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracksMap, baseList, shuffle, savedIds, isMuted, volume, getAudioBuffer, showToast]
  );

  // Keep refs synced for timers & fade-outs
  useEffect(() => {
    volumeRef.current = volume;
    isMutedRef.current = isMuted;
    isPlayingRef.current = isPlaying;
  }, [volume, isMuted, isPlaying]);

  const clearSleepFade = useCallback(() => {
    if (sleepFadeIntervalRef.current) {
      clearInterval(sleepFadeIntervalRef.current);
      sleepFadeIntervalRef.current = null;
    }
    const restoreVol = isMutedRef.current ? 0 : volumeRef.current;
    if (gainNodeRef.current) gainNodeRef.current.gain.value = restoreVol;
    if (streamAudioRef.current) streamAudioRef.current.volume = restoreVol;
  }, []);

  const triggerSleepFadeAndPause = useCallback(() => {
    if (sleepFadeIntervalRef.current) return;
    sleepEndAtRef.current = null;

    if (!isPlayingRef.current) {
      setSleepTimerMode('off');
      setSleepTimerMinutes(0);
      setSleepTimerRemaining(0);
      showToast('Sleep timer ended');
      return;
    }

    const savedVol = isMutedRef.current ? 0 : volumeRef.current;
    const steps = 20;
    let step = 0;

    sleepFadeIntervalRef.current = setInterval(() => {
      step += 1;
      const factor = Math.max(0, 1 - step / steps);
      const nextVol = savedVol * factor;

      if (gainNodeRef.current) gainNodeRef.current.gain.value = nextVol;
      if (streamAudioRef.current) streamAudioRef.current.volume = nextVol;

      if (step >= steps) {
        clearInterval(sleepFadeIntervalRef.current);
        sleepFadeIntervalRef.current = null;

        // Pause playback
        setIsPlaying(false);
        if (streamAudioRef.current) streamAudioRef.current.pause();
        if (bufferSourceRef.current) {
          tokenRef.current++;
          try {
            bufferSourceRef.current.stop();
          } catch (e) { }
          bufferSourceRef.current.disconnect();
          bufferSourceRef.current = null;
        }

        // Restore user's volume cleanly
        const restoreVol = isMutedRef.current ? 0 : volumeRef.current;
        if (gainNodeRef.current) gainNodeRef.current.gain.value = restoreVol;
        if (streamAudioRef.current) streamAudioRef.current.volume = restoreVol;

        setSleepTimerMode('off');
        setSleepTimerMinutes(0);
        setSleepTimerRemaining(0);
        showToast('Sleep timer ended — playback paused');
      }
    }, 100);
  }, [showToast]);

  const handleSelectSleepTimer = useCallback(
    (option) => {
      clearSleepFade();
      if (option === 'end_of_song') {
        sleepEndAtRef.current = null;
        setSleepTimerMode('end_of_song');
        setSleepTimerMinutes(0);
        setSleepTimerRemaining(0);
        showToast('Sleep timer: End of current song');
      } else if (!option || option <= 0) {
        sleepEndAtRef.current = null;
        setSleepTimerMode('off');
        setSleepTimerMinutes(0);
        setSleepTimerRemaining(0);
        showToast('Sleep timer off');
      } else {
        const totalSec = option * 60;
        sleepEndAtRef.current = Date.now() + totalSec * 1000;
        setSleepTimerMode('minutes');
        setSleepTimerMinutes(option);
        setSleepTimerRemaining(totalSec);
        showToast(`Sleep timer set for ${option} minute${option === 1 ? '' : 's'}`);
      }
    },
    [clearSleepFade, showToast]
  );

  // Sleep timer countdown (pausing and resuming does not cancel the timer)
  useEffect(() => {
    if (sleepTimerMode !== 'minutes') return;

    const timerId = setInterval(() => {
      if (!sleepEndAtRef.current) return;
      const rem = Math.max(0, Math.ceil((sleepEndAtRef.current - Date.now()) / 1000));
      setSleepTimerRemaining(rem);
      if (rem <= 0) {
        clearInterval(timerId);
        triggerSleepFadeAndPause();
      }
    }, 500);

    return () => clearInterval(timerId);
  }, [sleepTimerMode, triggerSleepFadeAndPause]);

  // Next Track Logic
  const handleNext = useCallback(
    (auto = false) => {
      if (!currentTrackId) return;

      if (auto && sleepTimerMode === 'end_of_song') {
        setIsPlaying(false);
        setCurrentTime(0);
        if (streamAudioRef.current) streamAudioRef.current.pause();
        if (bufferSourceRef.current) {
          tokenRef.current++;
          try {
            bufferSourceRef.current.stop();
          } catch (e) { }
          bufferSourceRef.current.disconnect();
          bufferSourceRef.current = null;
        }
        setSleepTimerMode('off');
        setSleepTimerMinutes(0);
        setSleepTimerRemaining(0);
        showToast('Sleep timer ended');
        return;
      }

      if (auto && repeat === 2) {
        // Repeat one
        seekAudio(0);
        return;
      }

      let nextIndex = queue.indexOf(currentTrackId) + 1;
      const isOfflineNow = offlineMode || !isOnline;
      if (isOfflineNow && queue.length > 0) {
        let hops = 0;
        while (hops < queue.length) {
          const idx = nextIndex % queue.length;
          const candidate = tracksMap[queue[idx]];
          if (candidate && isAvailable(candidate)) {
            nextIndex = idx;
            break;
          }
          nextIndex = idx + 1;
          hops++;
        }
        if (hops >= queue.length) {
          setIsPlaying(false);
          showToast('No offline songs left in queue');
          return;
        }
      } else if (nextIndex >= queue.length) {
        if (repeat === 1 || !auto) {
          nextIndex = 0;
        } else {
          // End of queue
          setIsPlaying(false);
          setCurrentTime(0);
          if (streamAudioRef.current) streamAudioRef.current.pause();
          return;
        }
      }

      const nextId = queue[nextIndex];
      if (nextId) playTrack(nextId);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentTrackId, queue, repeat, sleepTimerMode, showToast]
  );

  useEffect(() => {
    handleNextRef.current = handleNext;
  }, [handleNext]);

  // Previous Track Logic
  const handlePrev = useCallback(() => {
    if (!currentTrackId) return;
    if (currentTime > 3) {
      seekAudio(0);
      return;
    }
    let prevIndex = queue.indexOf(currentTrackId) - 1;
    if (prevIndex < 0) prevIndex = queue.length - 1;
    const prevId = queue[prevIndex];
    if (prevId) playTrack(prevId);
  }, [currentTrackId, currentTime, queue, playTrack]);

  // Toggle Play / Pause
  const handleTogglePlay = useCallback(() => {
    initAudioContext();
    if (!currentTrackId) {
      if (tracks.length) {
        const isOfflineNow = offlineMode || !isOnline;
        const pool = tracks.filter((t) => !isOfflineNow || isAvailable(t));
        if (pool.length) playTrack(pool[0].id, pool.map((t) => t.id));
      }
      return;
    }

    if (isPlaying) {
      cancelCrossfade();
      setIsPlaying(false);
      saveLastPlayback(currentTrackId, currentTime, duration);
      if (streamAudioRef.current) {
        streamAudioRef.current.pause();
      }
      if (bufferSourceRef.current) {
        tokenRef.current++;
        try {
          bufferSourceRef.current.stop();
        } catch (e) { }
        bufferSourceRef.current.disconnect();
        bufferSourceRef.current = null;
      }
    } else {
      const isBlobStream = Boolean(streamAudioRef.current && streamAudioRef.current.src && streamAudioRef.current.src.startsWith('blob:'));
      const isOfflineCurrent =
        currentTrack &&
        (currentTrack.kind === 'up' || savedIds.has(currentTrack.id) || Boolean(audioBufferCache[currentTrack.id]));

      // If restored from lastPlayback or offline track needs starting, start via playTrack
      const hasActiveStream = streamAudioRef.current && streamAudioRef.current.src && (isBlobStream || !isOfflineCurrent);
      const hasCachedBuffer = !isBlobStream && currentTrack && audioBufferCache[currentTrack.id];
      if (currentTrack && !hasActiveStream && !hasCachedBuffer) {
        playTrack(currentTrackId, baseList, undefined, currentTime);
        return;
      }

      if (audioContextRef.current && audioContextRef.current.state !== 'running') {
        audioContextRef.current.resume().catch(() => { });
      }
      setIsPlaying(true);
      if (hasActiveStream && streamAudioRef.current) {
        streamAudioRef.current.playbackRate = playbackSpeedRef.current;
        streamAudioRef.current.preservesPitch = true;
        streamAudioRef.current.play().catch(() => { });
      } else if (currentTrack) {
        const buf = audioBufferCache[currentTrack.id];
        if (buf) {
          const ctx = audioContextRef.current;
          const deckGain = ctx.createGain();
          deckGain.gain.value = 1;
          deckGain.connect(eqFiltersRef.current[0] || gainNodeRef.current);
          bufferGainRef.current = deckGain;

          const myToken = ++tokenRef.current;
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = playbackSpeedRef.current;
          src.connect(deckGain);
          startAtRef.current = ctx.currentTime - currentTime;
          bufferAnchorRef.current = { ctxTime: ctx.currentTime, trackPos: currentTime, rate: playbackSpeedRef.current };
          src.start(0, currentTime);
          src.onended = () => {
            if (myToken === tokenRef.current) handleNext(true);
          };
          bufferSourceRef.current = src;
        }
      }
    }
  }, [
    currentTrackId,
    isPlaying,
    tracks,
    offlineMode,
    isAvailable,
    playTrack,
    currentTrack,
    audioBufferCache,
    currentTime,
    duration,
    baseList,
    saveLastPlayback,
    handleNext,
    initAudioContext
  ]);

  // Seek Audio
  const seekAudio = useCallback(
    (seconds) => {
      const s = Math.max(0, Math.min(duration - 0.2, seconds));
      setCurrentTime(s);
      if (currentTrackId) {
        saveLastPlayback(currentTrackId, s, duration);
      }

      const isBlobSeek = Boolean(streamAudioRef.current && streamAudioRef.current.src && streamAudioRef.current.src.startsWith('blob:'));
      const isOfflineSeek =
        currentTrack &&
        (currentTrack.kind === 'up' || savedIds.has(currentTrack.id) || Boolean(audioBufferCache[currentTrack.id]));
      if (streamAudioRef.current && streamAudioRef.current.src && (isBlobSeek || !isOfflineSeek)) {
        streamAudioRef.current.currentTime = s;
        if (isPlaying) streamAudioRef.current.play().catch(() => { });
      } else if (currentTrack && audioBufferCache[currentTrack.id]) {
        if (isPlaying) {
          tokenRef.current++;
          if (bufferSourceRef.current) {
            try {
              bufferSourceRef.current.stop();
            } catch (e) { }
            bufferSourceRef.current.disconnect();
          }
          const ctx = audioContextRef.current;
          const deckGain = ctx.createGain();
          deckGain.gain.value = 1;
          deckGain.connect(eqFiltersRef.current[0] || gainNodeRef.current);
          bufferGainRef.current = deckGain;

          const myToken = ++tokenRef.current;
          const src = ctx.createBufferSource();
          src.buffer = audioBufferCache[currentTrack.id];
          src.playbackRate.value = playbackSpeedRef.current;
          src.connect(deckGain);
          startAtRef.current = ctx.currentTime - s;
          bufferAnchorRef.current = { ctxTime: ctx.currentTime, trackPos: s, rate: playbackSpeedRef.current };
          src.start(0, s);
          src.onended = () => {
            if (myToken === tokenRef.current) handleNext(true);
          };
          bufferSourceRef.current = src;
        }
      }
    },
    [duration, currentTrack, currentTrackId, isPlaying, audioBufferCache, saveLastPlayback, handleNext]
  );

  // Refs for MediaSession headphone / lock-screen gesture handlers
  const mediaHandlersRef = useRef({});
  mediaHandlersRef.current = {
    isPlaying,
    currentTime,
    duration,
    handleTogglePlay,
    handlePrev,
    handleNext,
    seekAudio,
    saveLastPlayback,
    currentTrackId
  };

  // Headphone gestures, Bluetooth controls, and Lock-screen MediaSession handlers
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const setHandler = (action, fn) => {
      try {
        ms.setActionHandler(action, fn);
      } catch (e) { }
    };

    setHandler('play', () => {
      if (audioContextRef.current && audioContextRef.current.state !== 'running') {
        audioContextRef.current.resume().catch(() => { });
      }
      if (!mediaHandlersRef.current.isPlaying) {
        mediaHandlersRef.current.handleTogglePlay();
      }
    });

    setHandler('pause', () => {
      if (mediaHandlersRef.current.isPlaying) {
        mediaHandlersRef.current.handleTogglePlay();
      }
    });

    setHandler('previoustrack', () => {
      mediaHandlersRef.current.handlePrev();
    });

    setHandler('nexttrack', () => {
      mediaHandlersRef.current.handleNext(true);
    });

    setHandler('seekbackward', (details) => {
      const offset = details?.seekOffset || 10;
      const nextPos = Math.max(0, mediaHandlersRef.current.currentTime - offset);
      mediaHandlersRef.current.seekAudio(nextPos);
    });

    setHandler('seekforward', (details) => {
      const offset = details?.seekOffset || 10;
      const nextPos = Math.min(mediaHandlersRef.current.duration || 0, mediaHandlersRef.current.currentTime + offset);
      mediaHandlersRef.current.seekAudio(nextPos);
    });

    setHandler('seekto', (details) => {
      if (typeof details?.seekTime === 'number') {
        mediaHandlersRef.current.seekAudio(details.seekTime);
      }
    });

    setHandler('stop', () => {
      if (mediaHandlersRef.current.isPlaying) {
        mediaHandlersRef.current.handleTogglePlay();
      }
      mediaHandlersRef.current.seekAudio(0);
    });

    return () => {
      ['play', 'pause', 'previoustrack', 'nexttrack', 'seekbackward', 'seekforward', 'seekto', 'stop'].forEach((a) =>
        setHandler(a, null)
      );
    };
  }, []);

  // Keep lock-screen playbackState & progress bar synced
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    ms.playbackState = currentTrackId ? (isPlaying ? 'playing' : 'paused') : 'none';
    if (currentTrackId && typeof ms.setPositionState === 'function' && duration > 0) {
      try {
        ms.setPositionState({
          duration,
          playbackRate: playbackSpeed || 1,
          position: Math.min(duration, Math.max(0, currentTime))
        });
      } catch (e) { }
    }
  }, [isPlaying, currentTrackId, currentTime, duration, playbackSpeed]);

  // Keep audio active when screen turns off / app goes to background
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (isPlayingRef.current && audioContextRef.current && audioContextRef.current.state !== 'running') {
        audioContextRef.current.resume().catch(() => { });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Time tracker for Web Audio
  useEffect(() => {
    let animId;
    const updateTime = () => {
      if (isPlaying && bufferSourceRef.current && audioContextRef.current) {
        const anchor = bufferAnchorRef.current;
        const current = anchor.trackPos + (audioContextRef.current.currentTime - anchor.ctxTime) * anchor.rate;
        setCurrentTime(Math.min(duration, Math.max(0, current)));
      }
      animId = requestAnimationFrame(updateTime);
    };
    animId = requestAnimationFrame(updateTime);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, duration]);

  // Gapless preloading: preload next song in queue so transitions have zero silence
  useEffect(() => {
    if (!isPlaying || !currentTrackId || queue.length === 0) return;
    let nextIdx = queue.indexOf(currentTrackId) + 1;
    if (nextIdx >= queue.length) {
      if (repeat === 1) nextIdx = 0;
      else return;
    }
    const nextId = queue[nextIdx];
    const nextTrack = nextId ? tracksMap[nextId] : null;
    if (!nextTrack || nextId === currentTrackId) return;

    if (!audioBufferCache[nextId]) {
      getAudioBuffer(nextTrack).catch(() => { });
    }
    if (nextTrack.url && preloadRef.current.trackId !== nextId) {
      if (!preloadRef.current.audio) {
        const pre = new Audio();
        pre.crossOrigin = 'anonymous';
        pre.preload = 'auto';
        preloadRef.current.audio = pre;
      }
      preloadRef.current.trackId = nextId;
      preloadRef.current.audio.src = nextTrack.url;
    }
  }, [isPlaying, currentTrackId, queue, repeat, tracksMap, audioBufferCache, getAudioBuffer]);

  // Crossfade trigger: blend end of current song into start of next song (skipped if repeat-one is on)
  useEffect(() => {
    if (
      !isPlaying ||
      !currentTrackId ||
      crossfadeSeconds <= 0 ||
      repeat === 2 ||
      sleepTimerMode === 'end_of_song' ||
      isCrossfadingRef.current
    ) {
      return;
    }

    const dur = duration || 180;
    const remaining = dur - currentTime;
    const effectiveFade = Math.min(crossfadeSeconds, Math.max(0.5, dur * 0.4));

    if (remaining <= 0.2 || remaining > effectiveFade) return;

    let nextIdx = queue.indexOf(currentTrackId) + 1;
    if (nextIdx >= queue.length) {
      if (repeat === 1) nextIdx = 0;
      else return;
    }
    const nextId = queue[nextIdx];
    if (!nextId || !tracksMap[nextId]) return;

    // Trigger crossfade!
    isCrossfadingRef.current = true;
    const fadeSec = Math.max(0.3, Math.min(effectiveFade, remaining));
    const ctx = audioContextRef.current;

    if (bufferSourceRef.current && bufferGainRef.current && ctx) {
      const outSrc = bufferSourceRef.current;
      const outGain = bufferGainRef.current;
      bufferSourceRef.current = null;
      bufferGainRef.current = null;
      tokenRef.current++;

      const now = ctx.currentTime;
      outGain.gain.cancelScheduledValues(now);
      outGain.gain.setValueAtTime(outGain.gain.value, now);
      outGain.gain.linearRampToValueAtTime(0, now + fadeSec);

      const timer = setTimeout(() => {
        try {
          outSrc.stop();
        } catch (e) { }
        try {
          outSrc.disconnect();
          outGain.disconnect();
        } catch (e) { }
        crossfadeOutRef.current = { timer: null, audio: null, bufferSource: null, gainNode: null };
        isCrossfadingRef.current = false;
      }, fadeSec * 1000 + 80);

      crossfadeOutRef.current = { timer, audio: null, bufferSource: outSrc, gainNode: outGain };
    } else if (streamAudioRef.current) {
      const outAudio = streamAudioRef.current;
      const outGain = streamGainRef.current;
      streamAudioRef.current = null;
      mediaSourceRef.current = null;
      streamGainRef.current = null;

      if (outGain && ctx) {
        const now = ctx.currentTime;
        outGain.gain.cancelScheduledValues(now);
        outGain.gain.setValueAtTime(outGain.gain.value, now);
        outGain.gain.linearRampToValueAtTime(0, now + fadeSec);

        const timer = setTimeout(() => {
          try {
            outAudio.pause();
            outAudio.src = '';
            outGain.disconnect();
          } catch (e) { }
          crossfadeOutRef.current = { timer: null, audio: null, bufferSource: null, gainNode: null };
          isCrossfadingRef.current = false;
        }, fadeSec * 1000 + 80);
        crossfadeOutRef.current = { timer, audio: outAudio, bufferSource: null, gainNode: outGain };
      } else {
        const startVol = outAudio.volume;
        const steps = Math.max(5, Math.round(fadeSec * 10));
        let step = 0;
        const timer = setInterval(() => {
          step += 1;
          outAudio.volume = Math.max(0, startVol * (1 - step / steps));
          if (step >= steps) {
            clearInterval(timer);
            try {
              outAudio.pause();
              outAudio.src = '';
            } catch (e) { }
            crossfadeOutRef.current = { timer: null, audio: null, bufferSource: null, gainNode: null };
            isCrossfadingRef.current = false;
          }
        }, 100);
        crossfadeOutRef.current = { timer, audio: outAudio, bufferSource: null, gainNode: null };
      }
    } else {
      isCrossfadingRef.current = false;
      return;
    }

    playTrack(nextId, undefined, undefined, 0, fadeSec);
  }, [
    isPlaying,
    currentTrackId,
    currentTime,
    duration,
    crossfadeSeconds,
    repeat,
    sleepTimerMode,
    queue,
    tracksMap,
    playTrack
  ]);

  // Listening history tracker (10s or 30% of length, whichever comes first) + periodic position save
  const latestPosRef = useRef({ trackId: null, pos: 0, dur: 180 });
  useEffect(() => {
    latestPosRef.current = { trackId: currentTrackId, pos: currentTime, dur: duration };
  }, [currentTrackId, currentTime, duration]);

  useEffect(() => {
    if (!isPlaying || !currentTrackId) return;

    const intervalId = setInterval(() => {
      if (listenedRef.current.trackId !== currentTrackId) {
        listenedRef.current = { trackId: currentTrackId, seconds: 0, counted: false };
      }
      listenedRef.current.seconds += 0.5;

      const dur = latestPosRef.current.dur || 180;
      const threshold = Math.min(10, Math.max(1, dur * 0.3));
      if (!listenedRef.current.counted && listenedRef.current.seconds >= threshold) {
        listenedRef.current.counted = true;
        recordRecentlyPlayed(currentTrackId);
      }

      tickCountRef.current += 1;
      if (tickCountRef.current % 4 === 0) {
        saveLastPlayback(currentTrackId, latestPosRef.current.pos, dur);
      }
    }, 500);

    return () => clearInterval(intervalId);
  }, [isPlaying, currentTrackId, recordRecentlyPlayed, saveLastPlayback]);

  // Save playback position before page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      const { trackId, pos, dur } = latestPosRef.current;
      if (trackId) {
        try {
          localStorage.setItem(
            'last_playback',
            JSON.stringify({
              trackId,
              position: Math.max(0, pos || 0),
              duration: dur || 180,
              updatedAt: Date.now()
            })
          );
        } catch (e) { }
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
    };
  }, []);

  // Shuffle toggle
  const handleToggleShuffle = useCallback(() => {
    const nextShuffle = !shuffle;
    setShuffle(nextShuffle);
    if (currentTrackId) {
      let ids = baseList.includes(currentTrackId) ? baseList.slice() : [currentTrackId];
      if (nextShuffle) {
        const rest = ids.filter((i) => i !== currentTrackId);
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        ids = [currentTrackId, ...rest];
      }
      setQueue(ids);
    }
    showToast(`Shuffle ${nextShuffle ? 'on' : 'off'}`);
  }, [shuffle, currentTrackId, baseList, showToast]);

  // Repeat cycle
  const handleCycleRepeat = useCallback(() => {
    const nextRepeat = (repeat + 1) % 3;
    setRepeat(nextRepeat);
    showToast(['Repeat off', 'Repeat all', 'Repeat one'][nextRepeat]);
  }, [repeat, showToast]);

  // Like Track Toggle (requires sign-in)
  const handleToggleLike = useCallback(
    (id) => {
      if (!requireSignIn('save liked songs', () => handleToggleLike(id))) return;
      setLikedIds((prev) => {
        const nextSet = new Set(prev);
        if (nextSet.has(id)) {
          nextSet.delete(id);
          showToast('Removed from liked songs');
        } else {
          nextSet.add(id);
          showToast('Added to liked songs');
        }
        const arr = [...nextSet];
        kv.set(scopedKey('liked'), arr);
        markPendingSync('likedUpdatedAt');
        if (isOnline) {
          syncWithCloud({ liked: arr, likedUpdatedAt: Date.now() });
        }
        return nextSet;
      });
    },
    [requireSignIn, showToast, scopedKey, markPendingSync, isOnline, syncWithCloud]
  );

  // Download song file to user's device (signed-in users only)
  const handleDownloadSong = useCallback(
    async (id) => {
      if (!requireSignIn('download songs', () => handleDownloadSong(id))) return;
      const target = tracksMap[id];
      if (!target || !target.url) {
        showToast('Download URL unavailable for this song');
        return;
      }
      const cleanName = (target.t || target.title || 'song').replace(/[\\/:*?"<>|]/g, '_');
      const ext = (target.format || 'mp3').toLowerCase();
      showToast(`Downloading "${target.t || target.title}"...`);
      try {
        const resp = await fetch(target.url);
        if (!resp.ok) throw new Error('Network error');
        const blob = await resp.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = `${cleanName}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
        showToast(`"${target.t || target.title}" downloaded!`);
      } catch (err) {
        showToast('Could not download song — check your connection');
      }
    },
    [requireSignIn, tracksMap, showToast]
  );

  // Save Track Offline (requires sign-in)
  const handleSaveOffline = useCallback(
    async (id) => {
      if (!requireSignIn('download songs offline', () => handleSaveOffline(id))) return;
      const target = tracksMap[id];
      if (!target) return;
      showToast(`Saving "${target.t || target.title}" offline...`);

      try {
        let arrayBuf = null;
        let detectedMime = target.format ? `audio/${target.format}` : 'audio/mpeg';
        if (target.kind === 'up') {
          const r = await kv.get('up:' + id);
          if (r && r.data) arrayBuf = r.data.slice(0);
          if (r && r.mimeType) detectedMime = r.mimeType;
        } else if (target.url) {
          const resp = await fetch(target.url);
          if (!resp.ok) throw new Error('Network response not ok');
          const ct = resp.headers.get('content-type');
          if (ct) detectedMime = ct.split(';')[0].trim();
          arrayBuf = await resp.arrayBuffer();
        }
        if (!arrayBuf) throw new Error('Audio download failed');

        await kv.set(scopedKey('saved:' + id), {
          data: arrayBuf,
          mimeType: detectedMime,
          meta: target
        });

        if (target.isExternal || target.source === 'audius') {
          setTracks((prev) => (prev.some((t) => t.id === id) ? prev : [...prev, target]));
        }

        setSavedIds((prev) => {
          const nextSet = new Set(prev);
          nextSet.add(id);
          const arr = [...nextSet];
          markPendingSync('savedIdsUpdatedAt');
          if (isOnline) {
            syncWithCloud({ savedIds: arr, savedIdsUpdatedAt: Date.now() });
          }
          return nextSet;
        });

        showToast(`"${target.t || target.title}" saved offline`);
      } catch (err) {
        if (err && err.name === 'QuotaExceededError') {
          showToast('Not enough storage space to save this song offline');
        } else {
          showToast('Could not save offline');
        }
      }
    },
    [requireSignIn, tracksMap, getAudioBuffer, scopedKey, markPendingSync, isOnline, syncWithCloud, showToast]
  );

  // Remove Offline Track
  const handleRemoveOffline = useCallback(
    async (id) => {
      const target = tracksMap[id];
      await kv.del(scopedKey('saved:' + id));
      await kv.del('saved:' + id);
      if (target && (target.isExternal || target.source === 'audius')) {
        setTracks((prev) => prev.filter((t) => t.id !== id));
      }
      setSavedIds((prev) => {
        const nextSet = new Set(prev);
        nextSet.delete(id);
        const arr = [...nextSet];
        if (isSignedIn) {
          markPendingSync('savedIdsUpdatedAt');
          if (isOnline) {
            syncWithCloud({ savedIds: arr, savedIdsUpdatedAt: Date.now() });
          }
        }
        return nextSet;
      });
      showToast('Removed offline download');
    },
    [tracksMap, scopedKey, isSignedIn, isOnline, markPendingSync, syncWithCloud, showToast]
  );

  // Queue Next
  const handlePlayNext = useCallback(
    (id) => {
      if (!currentTrackId) {
        playTrack(id, [id]);
        return;
      }
      setQueue((prev) => {
        const nextQueue = prev.filter((i) => i !== id);
        const curIdx = nextQueue.indexOf(currentTrackId);
        nextQueue.splice(curIdx + 1, 0, id);
        return nextQueue;
      });
      showToast('Playing next');
    },
    [currentTrackId, playTrack, showToast]
  );

  // Persist playlists safely & trigger cloud sync
  const persistPlaylists = useCallback(
    (nextPlaylists) => {
      setPlaylists(nextPlaylists);
      try {
        localStorage.setItem(scopedKey('user_playlists'), JSON.stringify(nextPlaylists));
      } catch (err) {
        console.warn('localStorage playlist save error:', err);
        showToast('Storage is full; playlist saved in memory only');
      }
      kv.set(scopedKey('user_playlists'), nextPlaylists).catch((err) => {
        console.warn('IndexedDB playlist save error:', err);
      });
      if (isSignedIn) {
        const now = Date.now();
        markPendingSync('playlistsUpdatedAt');
        if (isOnline) {
          syncWithCloud({ playlists: nextPlaylists, playlistsUpdatedAt: now });
        }
      }
    },
    [scopedKey, showToast, isSignedIn, isOnline, markPendingSync, syncWithCloud]
  );

  // Validate playlist name (required, max 40 chars, no duplicates)
  const validatePlaylistName = useCallback(
    (rawName, excludeId = null) => {
      const trimmed = (rawName || '').trim();
      if (!trimmed) {
        return { ok: false, error: 'Playlist name is required' };
      }
      if (trimmed.length > 40) {
        return { ok: false, error: 'Playlist name must be 40 characters or less' };
      }
      const duplicate = playlists.some(
        (p) =>
          p.id !== excludeId &&
          p.name.trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: 'A playlist with this name already exists' };
      }
      return { ok: true, name: trimmed };
    },
    [playlists]
  );

  const handleCreatePlaylist = useCallback(
    (rawName, initialTrackId = null) => {
      if (!requireSignIn('create playlists')) {
        return { ok: false, error: 'Sign in required to create playlists' };
      }
      const check = validatePlaylistName(rawName);
      if (!check.ok) return check;

      const newPlaylist = {
        id: 'pl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        name: check.name,
        trackIds: initialTrackId ? [initialTrackId] : [],
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      const next = [newPlaylist, ...playlists];
      persistPlaylists(next);
      showToast(
        initialTrackId
          ? `Created "${newPlaylist.name}" and added song`
          : `Playlist "${newPlaylist.name}" created`
      );
      return { ok: true, playlist: newPlaylist };
    },
    [playlists, validatePlaylistName, persistPlaylists, showToast]
  );

  const handleRenamePlaylist = useCallback(
    (playlistId, rawName) => {
      if (!requireSignIn('rename playlists')) {
        return { ok: false, error: 'Sign in required' };
      }
      const check = validatePlaylistName(rawName, playlistId);
      if (!check.ok) return check;

      const next = playlists.map((p) =>
        p.id === playlistId ? { ...p, name: check.name, updatedAt: Date.now() } : p
      );
      persistPlaylists(next);
      showToast(`Renamed playlist to "${check.name}"`);
      return { ok: true };
    },
    [requireSignIn, playlists, validatePlaylistName, persistPlaylists, showToast]
  );

  const handleDeletePlaylist = useCallback(
    (playlistId) => {
      if (!requireSignIn('delete playlists')) return;
      const target = playlists.find((p) => p.id === playlistId);
      const next = playlists.filter((p) => p.id !== playlistId);
      persistPlaylists(next);
      if (target) showToast(`Deleted "${target.name}"`);
    },
    [requireSignIn, playlists, persistPlaylists, showToast]
  );

  const handleSavePlaylistOffline = useCallback(
    async (playlistId) => {
      if (!requireSignIn('download playlists offline', () => handleSavePlaylistOffline(playlistId))) return;
      if (!isOnline) {
        showToast('Connect to the internet to download new songs');
        return;
      }
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl || !pl.trackIds || pl.trackIds.length === 0) {
        showToast('Playlist has no songs to save');
        return;
      }
      const toSave = pl.trackIds.filter((id) => tracksMap[id] && !savedIds.has(id) && tracksMap[id].kind !== 'up');
      if (toSave.length === 0) {
        showToast('All songs in this playlist are already saved offline');
        return;
      }
      showToast(`Saving ${toSave.length} song${toSave.length === 1 ? '' : 's'} for offline...`);
      for (const id of toSave) {
        await handleSaveOffline(id);
      }
      showToast(`"${pl.name}" is now available offline!`);
    },
    [requireSignIn, isOnline, playlists, tracksMap, savedIds, handleSaveOffline, showToast]
  );

  const handleToggleTrackInPlaylist = useCallback(
    (playlistId, trackId) => {
      if (!requireSignIn('update playlists', () => handleToggleTrackInPlaylist(playlistId, trackId))) return;
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      const exists = pl.trackIds.includes(trackId);
      const next = playlists.map((p) => {
        if (p.id !== playlistId) return p;
        return {
          ...p,
          updatedAt: Date.now(),
          trackIds: exists
            ? p.trackIds.filter((id) => id !== trackId)
            : [...p.trackIds, trackId]
        };
      });
      persistPlaylists(next);
      showToast(exists ? `Removed from "${pl.name}"` : `Added to "${pl.name}"`);
    },
    [requireSignIn, playlists, persistPlaylists, showToast]
  );

  const handleRemoveTrackFromPlaylist = useCallback(
    (playlistId, trackId) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      const next = playlists.map((p) =>
        p.id === playlistId
          ? { ...p, trackIds: p.trackIds.filter((id) => id !== trackId) }
          : p
      );
      persistPlaylists(next);
      showToast(`Removed song from "${pl.name}"`);
    },
    [playlists, persistPlaylists, showToast]
  );

  const handleReorderPlaylistTrack = useCallback(
    (playlistId, fromIndex, toIndex) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      const validIds = pl.trackIds.filter((id) => Boolean(tracksMap[id]));
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= validIds.length ||
        toIndex >= validIds.length ||
        fromIndex === toIndex
      ) {
        return;
      }
      const updated = validIds.slice();
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);

      const next = playlists.map((p) =>
        p.id === playlistId ? { ...p, trackIds: updated } : p
      );
      persistPlaylists(next);
    },
    [playlists, tracksMap, persistPlaylists]
  );

  const handlePlayPlaylist = useCallback(
    (playlistId, shuffleMode = false) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      const playableIds = pl.trackIds.filter((id) => {
        const t = tracksMap[id];
        if (!t) return false;
        return !offlineMode || isAvailable(t);
      });
      if (playableIds.length === 0) {
        showToast(
          offlineMode
            ? 'No offline songs in this playlist'
            : 'Add songs to this playlist first'
        );
        return;
      }
      const startId = shuffleMode
        ? playableIds[Math.floor(Math.random() * playableIds.length)]
        : playableIds[0];
      playTrack(startId, playableIds, shuffleMode);
    },
    [playlists, tracksMap, offlineMode, isAvailable, playTrack, showToast]
  );

  // Delete Track from Cloudinary and MongoDB (requires sign-in)
  const handleDeleteTrack = useCallback(
    async (id) => {
      if (!requireSignIn('delete songs', () => handleDeleteTrack(id))) return;
      const target = tracksMap[id];
      if (!target) return;
      if (!window.confirm(`Delete "${target.t || target.title}" from Cloudinary and MongoDB?`)) {
        return;
      }

      const token = await getValidToken();
      if (!token) return;

      const delKey = target.public_id || target.clean_id || id.replace(/^c_/, '');
      try {
        await deleteTrackApi(delKey, token);
      } catch (err) {
        if (err && err.status === 401) {
          showToast('Your session expired. Please sign in again to delete songs.');
          if (openSignIn) openSignIn();
          return;
        }
        if (err && err.status === 403) {
          showToast(err.message || 'You can only delete your own uploads');
          return;
        }
        console.warn('Backend delete warning:', err);
      }

      await kv.del('up:' + id);
      await kv.del('saved:' + id);

      setSavedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });

      // Remove deleted song from every user-created playlist
      const updatedPlaylists = playlists.map((p) =>
        p.trackIds.includes(id)
          ? { ...p, trackIds: p.trackIds.filter((tid) => tid !== id) }
          : p
      );
      persistPlaylists(updatedPlaylists);

      // Remove deleted song from recently played & last playback
      setRecentlyPlayed((prev) => {
        const next = prev.filter((item) => item.trackId !== id);
        try {
          localStorage.setItem('recently_played', JSON.stringify(next));
        } catch (e) { }
        kv.set('recently_played', next).catch(() => { });
        return next;
      });
      if (lastPlayback && lastPlayback.trackId === id) {
        setLastPlayback(null);
        try {
          localStorage.removeItem('last_playback');
        } catch (e) { }
      }

      if (currentTrackId === id) {
        setIsPlaying(false);
        setCurrentTrackId(null);
        if (streamAudioRef.current) streamAudioRef.current.pause();
      }

      setTracks((prev) => prev.filter((t) => t.id !== id));
      setOptionsTrackId(null);
      showToast(`"${target.t || target.title}" deleted from Cloudinary & MongoDB`);
    },
    [requireSignIn, getValidToken, openSignIn, tracksMap, currentTrackId, playlists, lastPlayback, persistPlaylists, showToast]
  );

  // Upload handler (Cloudinary + MongoDB; requires sign-in)
  const handleUploadFile = useCallback(
    async (file, chosenCategory) => {
      if (!file) return;
      if (!requireSignIn('upload music', () => handleUploadFile(file, chosenCategory))) return;

      const token = await getValidToken();
      if (!token) return;

      setIsUploading(true);
      const clean = cleanSongName(file.name);
      showToast(`Uploading "${clean.title}" (${(file.size / (1024 * 1024)).toFixed(1)} MB)...`);

      try {
        const formData = new FormData();
        formData.append('music_file', file);
        formData.append('category', chosenCategory || 'Bollywood');

        const result = await uploadTrackApi(formData, token);
        if (result && result.success && result.track) {
          const t = result.track;
          const cleanT = cleanSongName(t.title || t.originalname);
          const newTrack = {
            id: t.id,
            public_id: t.public_id,
            clean_id: t.clean_id,
            t: cleanT.title || t.title,
            title: cleanT.title || t.title,
            a: cleanT.artist !== 'Uploaded' ? cleanT.artist : (t.artist || 'Uploaded'),
            artist: cleanT.artist !== 'Uploaded' ? cleanT.artist : (t.artist || 'Uploaded'),
            category: t.category || chosenCategory,
            tag: t.category || chosenCategory,
            kind: 'cloud',
            url: t.url,
            cover: t.cover || '',
            dur: t.duration || 180,
            duration: t.duration || 180,
            h: hashStr(t.title || t.id) % 360,
            bytes: t.bytes,
            ownerClerkId: t.ownerClerkId || clerkUser?.id || null,
            created_at: t.created_at
          };

          setTracks((prev) => [newTrack, ...prev]);
          setUploadModalOpen(false);
          setUploadModalFile(null);
          showToast(`"${newTrack.t}" uploaded to Cloudinary & MongoDB!`);
          playTrack(newTrack.id);
        } else {
          showToast('Upload succeeded! Refreshing library...');
          loadInitialData();
        }
      } catch (err) {
        console.error('Upload error:', err);
        if (err && err.status === 401) {
          showToast('Your session expired. Please sign in again to upload.');
          if (openSignIn) openSignIn();
        } else {
          showToast(err?.message ? `Upload failed: ${err.message}` : 'Upload failed. Check MongoDB & Cloudinary connection.');
        }
      } finally {
        setIsUploading(false);
      }
    },
    [requireSignIn, getValidToken, openSignIn, clerkUser?.id, loadInitialData, playTrack, showToast]
  );

  const effectiveOffline = offlineMode || !isOnline;

  const [categoryExtraTracks, setCategoryExtraTracks] = useState({});
  const [categoryOffsets, setCategoryOffsets] = useState({});
  const [categoryHasMore, setCategoryHasMore] = useState({});
  const [categoryLoading, setCategoryLoading] = useState({});
  const categoryLoadingRef = useRef({});

  const fetchMoreForCategory = useCallback(
    async (cat) => {
      if (!cat || cat === 'Downloads' || effectiveOffline) return;
      if (categoryLoadingRef.current[cat]) return;
      categoryLoadingRef.current[cat] = true;
      setCategoryLoading((prev) => ({ ...prev, [cat]: true }));
      const offset = categoryOffsets[cat] ?? 0;

      try {
        let rawList = [];
        if (cat === 'All') {
          const res = await fetchAudiusTrendingApi({
            limit: CATEGORY_PAGE_SIZE,
            offset
          });
          rawList = Array.isArray(res?.tracks) ? res.tracks : [];
        } else {
          const q = CATEGORY_FETCH_QUERIES[cat] || cat;
          const res = await searchAudiusApi({
            q,
            type: 'track',
            limit: CATEGORY_PAGE_SIZE,
            offset
          });
          rawList = Array.isArray(res?.results) ? res.results : [];
        }

        let list = hideExplicit ? rawList.filter((t) => !t.explicit) : rawList;
        if (cat !== 'All') {
          list = list.map((t) => ({ ...t, category: t.category || cat, tag: t.tag || cat }));
        }

        if (list.length > 0) {
          registerExternalTracks(list);
          setCategoryExtraTracks((prev) => {
            const existing = prev[cat] || [];
            const seen = new Set(existing.map((x) => x.id));
            const uniqueNew = list.filter((x) => x && x.id && !seen.has(x.id));
            return { ...prev, [cat]: [...existing, ...uniqueNew] };
          });
        }

        setCategoryOffsets((prev) => ({ ...prev, [cat]: offset + rawList.length }));
        setCategoryHasMore((prev) => ({ ...prev, [cat]: rawList.length >= CATEGORY_PAGE_SIZE }));
      } catch (err) {
        console.warn(`Category "${cat}" fetch failed:`, err.message);
      } finally {
        categoryLoadingRef.current[cat] = false;
        setCategoryLoading((prev) => ({ ...prev, [cat]: false }));
      }
    },
    [effectiveOffline, categoryOffsets, hideExplicit, registerExternalTracks]
  );

  // Auto-fetch 25 songs for the selected filter when local matches < 25
  useEffect(() => {
    if (effectiveOffline || isInitialLoading) return;
    const cat = activeCategory || 'All';
    if (cat === 'Downloads') return;
    if (categoryOffsets[cat] !== undefined) return;

    const localCount =
      cat === 'All'
        ? tracks.length
        : tracks.filter(
            (t) => ((t.category || t.tag) || '').toLowerCase() === cat.toLowerCase()
          ).length;

    if (localCount < CATEGORY_PAGE_SIZE) {
      fetchMoreForCategory(cat);
    }
  }, [activeCategory, effectiveOffline, isInitialLoading, tracks, categoryOffsets, fetchMoreForCategory]);

  // Filter tracks by category chip
  const filteredTracks = useMemo(() => {
    const cat = activeCategory || 'All';
    const allKnown = effectiveOffline || cat === 'Downloads'
      ? Object.values(tracksMap)
      : tracks;
    const list = allKnown.filter((t) => !effectiveOffline || isAvailable(t));

    if (cat === 'Downloads') {
      return list.filter(isAvailable);
    }

    const localMatched =
      cat === 'All'
        ? list
        : list.filter(
            (t) => ((t.category || t.tag) || '').toLowerCase() === cat.toLowerCase()
          );

    if (effectiveOffline) return localMatched;

    const extras = categoryExtraTracks[cat] || [];
    if (extras.length === 0) return localMatched;

    const seen = new Set(localMatched.map((t) => t.id));
    const merged = [...localMatched];
    for (const t of extras) {
      if (t && t.id && !seen.has(t.id)) {
        seen.add(t.id);
        merged.push(t);
      }
    }
    return merged;
  }, [tracks, tracksMap, effectiveOffline, isAvailable, activeCategory, categoryExtraTracks]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveView('search');
        headerSearchRef.current?.focus();
        return;
      }

      if (e.key === 'Escape') {
        setNowPlayingOpen(false);
        setOptionsTrackId(null);
        setUploadModalOpen(false);
        setSleepSheetOpen(false);
        setEqSheetOpen(false);
        setSpeedSheetOpen(false);
        return;
      }

      if (/INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') {
        return;
      }

      if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.shiftKey && e.key === 'ArrowRight') {
        handleNext(false);
      } else if (e.shiftKey && e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight' && e.target.type !== 'range') {
        seekAudio(currentTime + 5);
      } else if (e.key === 'ArrowLeft' && e.target.type !== 'range') {
        seekAudio(currentTime - 5);
      } else if (e.key === 'm' || e.key === 'M') {
        setIsMuted((prev) => {
          showToast(!prev ? 'Muted' : 'Unmuted');
          return !prev;
        });
      } else if ((e.key === 'l' || e.key === 'L') && currentTrackId) {
        handleToggleLike(currentTrackId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleTogglePlay, handleNext, handlePrev, seekAudio, currentTime, currentTrackId, handleToggleLike, showToast]);

  // Drag and drop across whole page (signed-in users only)
  const handleDragEnter = (e) => {
    e.preventDefault();
    if (!isSignedIn) return;
    dragCounterRef.current++;
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    dragCounterRef.current--;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragOver(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (!requireSignIn('upload music', () => {
        setUploadModalFile(droppedFile);
        setUploadModalOpen(true);
      })) return;
      setUploadModalFile(droppedFile);
      setUploadModalOpen(true);
    }
  };

  const eqPresetLabel = useMemo(() => {
    const found = EQ_PRESETS.find((p) => p.id === eqState.preset);
    return found ? found.label : 'Flat';
  }, [eqState.preset]);

  const offlineAvailableTracks = useMemo(() => {
    const seen = new Set();
    return Object.values(tracksMap).filter((t) => {
      if (!t || !t.id || seen.has(t.id)) return false;
      seen.add(t.id);
      return isAvailable(t);
    });
  }, [tracksMap, isAvailable]);

  const offlineArtistCount = useMemo(() => {
    const set = new Set();
    offlineAvailableTracks.forEach((t) => {
      const name = (t.a || t.artist || '').trim().toLowerCase();
      if (name && name !== 'uploaded' && name !== 'unknown artist') {
        set.add(name);
      }
    });
    return set.size;
  }, [offlineAvailableTracks]);

  const sidebarCategoryCounts = useMemo(() => {
    if (!effectiveOffline) {
      return {
        All: '1M+',
        Bollywood: '180K+',
        Romantic: '95K+',
        Chill: '220K+',
        Pop: '310K+',
        Workout: '85K+',
        Focus: '140K+',
        Downloads: savedIds.size
      };
    }
    return offlineAvailableTracks.reduce(
      (acc, t) => {
        const cat = (t.category || t.tag || '').trim();
        if (cat) acc[cat] = (acc[cat] || 0) + 1;
        return acc;
      },
      { All: offlineAvailableTracks.length, Downloads: savedIds.size }
    );
  }, [effectiveOffline, offlineAvailableTracks, savedIds.size]);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  const recentlyPlayedTracks = useMemo(() => {
    return recentlyPlayed
      .map((item) => tracksMap[item.trackId])
      .filter((t) => Boolean(t) && (!effectiveOffline || isAvailable(t)));
  }, [recentlyPlayed, tracksMap, effectiveOffline, isAvailable]);

  const continueTrack = useMemo(() => {
    if (!lastPlayback || !lastPlayback.trackId) return null;
    const t = tracksMap[lastPlayback.trackId];
    if (!t) return null;
    if (effectiveOffline && !isAvailable(t)) return null;
    return t;
  }, [lastPlayback, tracksMap, effectiveOffline, isAvailable]);

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <Header
        canInstall={Boolean(installPromptEvent) && !isAppInstalled}
        onInstallApp={handleInstallApp}
        isSignedIn={isSignedIn}
        user={clerkUser}
        onOpenSignIn={openSignIn}
        onOpenProfile={openProfile}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onNavigate={setActiveView}
        onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
        searchInputRef={headerSearchRef}
        globalSearchQuery={globalSearchQuery}
        onGlobalSearchChange={(val) => {
          setGlobalSearchQuery(val);
          if (activeView !== 'search') setActiveView('search');
        }}
        onOpenUpload={() => {
          if (!requireSignIn('upload music', () => {
            setUploadModalFile(null);
            setUploadModalOpen(true);
          })) return;
          setUploadModalFile(null);
          setUploadModalOpen(true);
        }}
      />

      <div className="app-shell">
        <Sidebar
          activeView={activeView}
          activeCategory={activeCategory}
          onSelectCategory={(cat) => {
            setActiveCategory(cat);
            setActiveView('home');
            setNowPlayingOpen(false);
          }}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onSelectView={(v) => {
            setActiveView(v);
            setNowPlayingOpen(false);
            window.scrollTo(0, 0);
          }}
          isOnline={isOnline}
          categoryCounts={sidebarCategoryCounts}
        />

        <main id="main">
          {/* Network / Offline Status Pill */}
          {(offlineMode || !isOnline) && (
            <div
              className="netpill"
              style={!isOnline ? { borderColor: 'var(--color-error)', color: 'var(--color-error)' } : undefined}
            >
              <Icon name="wifi" size={18} />
              {!isOnline
                ? 'You are offline — playing saved songs only'
                : 'Offline mode: saved songs only'}
            </div>
          )}

          {/* VIEW 1: HOME */}
          {activeView === 'home' && isInitialLoading && tracks.length === 0 && (
            <div aria-busy="true" aria-label="Loading music library">
              <div className="hero-block">
                <div className="skeleton" style={{ width: '180px', height: '28px', marginBottom: '14px', borderRadius: 'var(--radius-pill)' }} />
                <div className="skeleton" style={{ width: 'min(480px, 90%)', height: '48px', marginBottom: '12px' }} />
                <div className="skeleton" style={{ width: 'min(360px, 75%)', height: '20px', marginBottom: '20px' }} />
                <div style={{ display: 'flex', gap: '8px' }}>
                  <div className="skeleton" style={{ width: '132px', height: '44px', borderRadius: 'var(--radius-pill)' }} />
                  <div className="skeleton" style={{ width: '112px', height: '44px', borderRadius: 'var(--radius-pill)' }} />
                </div>
              </div>

              <div className="kpi-grid">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="skeleton skeleton-kpi" />
                ))}
              </div>

              <div className="car" style={{ marginBottom: 'var(--space-lg)' }}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="skeleton skeleton-card" />
                ))}
              </div>

              <div>
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="skeleton skeleton-row" />
                ))}
              </div>
            </div>
          )}

          {activeView === 'home' && !(isInitialLoading && tracks.length === 0) && (
            <div className="fade-in-view">
              {activeCategory !== 'All' ? (
                <>
                  <CategoryChips
                    activeCategory={activeCategory}
                    onSelectCategory={setActiveCategory}
                  />
                  <div className="section-header" style={{ marginTop: 'var(--space-md)' }}>
                    <div className="section-header-left">
                      <span className="eyebrow">Genre Filter</span>
                      <h2>{activeCategory} ({filteredTracks.length})</h2>
                      <p className="section-desc">
                        Showing only songs in {activeCategory}.
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={filteredTracks.length === 0}
                        onClick={() => {
                          if (filteredTracks.length === 0) return;
                          const ids = filteredTracks.map((t) => t.id);
                          const shuffled = [...ids].sort(() => Math.random() - 0.5);
                          playTrack(shuffled[0], shuffled);
                        }}
                      >
                        <Icon name="shuf" size={16} /> Shuffle
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setActiveCategory('All')}
                      >
                        Show all
                      </button>
                    </div>
                  </div>
                  <TrackList
                    tracks={filteredTracks}
                    currentTrackId={currentTrackId}
                    isAvailable={isAvailable}
                    onPlayTrack={(id, ids) => playTrack(id, ids)}
                    onOpenOptions={(id) => setOptionsTrackId(id)}
                    showRanks={true}
                    allowExpand={true}
                  />
                </>
              ) : (
                <>
                  {/* 1. Hero */}
                  <section className="hero-block">
                    <div className="hero-content">
                      <div className="hero-welcome">
                        <span>Welcome{isSignedIn && clerkUser?.fullName ? ',' : ''}</span>
                        {isSignedIn && clerkUser?.fullName && (
                          <span className="hero-user-name">
                            {clerkUser.fullName.trim().split(/\s+/)[0]}
                          </span>
                        )}
                      </div>
                      <h1>Everything you love. Ready to play.</h1>
                      <p className="hero-sub">
                        Stream, organize, and save your personal music collection anywhere.
                      </p>
                      <div className="hero-actions">
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={filteredTracks.length === 0}
                          onClick={() => {
                            if (filteredTracks.length === 0) return;
                            const ids = filteredTracks.map((t) => t.id);
                            const shuffled = [...ids].sort(() => Math.random() - 0.5);
                            playTrack(shuffled[0], shuffled);
                          }}
                        >
                          <Icon name="shuf" size={18} /> Shuffle all
                        </button>
                        {isSignedIn && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => {
                              setUploadModalFile(null);
                              setUploadModalOpen(true);
                            }}
                          >
                            <Icon name="up" size={18} /> Upload
                          </button>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 2. Drop zone (signed-in users only) */}
                  {isSignedIn && (
                    <div
                      className="drop-card"
                      style={{ cursor: 'pointer', marginBottom: 'var(--space-lg)' }}
                      onClick={() => {
                        setUploadModalFile(null);
                        setUploadModalOpen(true);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setUploadModalFile(null);
                          setUploadModalOpen(true);
                        }
                      }}
                    >
                      <div className="drop-card-title">Drop a song</div>
                      <div className="format-chips">
                        <span className="chip">MP3</span>
                        <span className="chip">WAV</span>
                        <span className="chip">M4A</span>
                        <span className="chip">OGG</span>
                        <span className="chip">FLAC</span>
                      </div>
                      <button type="button" className="btn btn-accent">
                        <Icon name="up" size={18} /> Choose file
                      </button>
                    </div>
                  )}

                  {/* 3. Stat tiles */}
                  <div className="kpi-grid">
                    <div className="kpi-tile">
                      <div className="kpi-title">Total Songs</div>
                      <div className="kpi-value">
                        {!effectiveOffline ? '1M+' : formatCount(offlineAvailableTracks.length)}
                      </div>
                      <div className="kpi-sub">
                        {!effectiveOffline ? 'Streaming & Library' : 'Available Offline'}
                      </div>
                    </div>
                    <div className="kpi-tile">
                      <div className="kpi-title">Artists</div>
                      <div className="kpi-value">
                        {!effectiveOffline ? '250K+' : formatCount(offlineArtistCount)}
                      </div>
                      <div className="kpi-sub">
                        {!effectiveOffline ? 'Global Creators' : 'Offline Library'}
                      </div>
                    </div>
                    <div className="kpi-tile">
                      <div className="kpi-title">Liked</div>
                      <div className="kpi-value">{formatCount(isSignedIn || likedIds.size > 0 ? likedIds.size : 0)}</div>
                      <div className="kpi-sub">{isSignedIn ? 'Favorites' : 'Sign in to save'}</div>
                    </div>
                    <div className="kpi-tile">
                      <div className="kpi-title">Saved Offline</div>
                      <div className="kpi-value">{formatCount(isSignedIn || savedIds.size > 0 ? savedIds.size : 0)}</div>
                      <div className="kpi-sub">Device Cache</div>
                    </div>
                  </div>

                  {/* 4. Guest merge banner (conditional) */}
                  {guestMergeOffer && isSignedIn && (
                    <div
                      className="pl-form"
                      style={{
                        background: 'var(--color-secondary-soft)',
                        borderColor: 'var(--color-border-strong)',
                        marginBottom: 'var(--space-lg)'
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: '0.9375rem', marginBottom: '4px' }}>
                        Merge guest likes &amp; playlists?
                      </div>
                      <div style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginBottom: '12px' }}>
                        You have {guestMergeOffer.likes.length} liked song{guestMergeOffer.likes.length === 1 ? '' : 's'} and{' '}
                        {guestMergeOffer.playlists.length} playlist{guestMergeOffer.playlists.length === 1 ? '' : 's'} from guest mode.
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-primary" onClick={handleMergeGuestData}>
                          Merge into account
                        </button>
                        <button type="button" className="btn btn-secondary" onClick={handleDiscardGuestData}>
                          Discard
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 5. Category chips */}
                  <CategoryChips
                    activeCategory={activeCategory}
                    onSelectCategory={setActiveCategory}
                  />

                  {/* 6. 01 Quick actions */}
                  <div className="section-header">
                    <div className="section-header-left">
                      <span className="eyebrow">01  Quick actions</span>
                      <h2>Jump right in</h2>
                    </div>
                  </div>
                  <div className="quick-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setActiveView('library')}
                    >
                      <Icon name="heart" size={16} /> Liked
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setActiveView('library')}
                    >
                      <Icon name="dl" size={16} /> Downloads
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={filteredTracks.length === 0}
                      onClick={() => {
                        if (filteredTracks.length === 0) return;
                        const ids = filteredTracks.map((t) => t.id);
                        const shuffled = [...ids].sort(() => Math.random() - 0.5);
                        playTrack(shuffled[0], shuffled);
                      }}
                    >
                      <Icon name="shuf" size={16} /> Shuffle
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setActiveView('library')}
                    >
                      <Icon name="plus" size={16} /> New playlist
                    </button>
                  </div>

                  {/* 7. 02 Continue listening & Recently played */}
                  <div className="section-header">
                    <div className="section-header-left">
                      <span className="eyebrow">02  Listen</span>
                      <h2>Recently played ({recentlyPlayedTracks.length})</h2>
                      <p className="section-desc">Pick up where you left off or revisit recent tracks.</p>
                    </div>
                    {recentlyPlayedTracks.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ minHeight: '36px', padding: '0 14px', fontSize: '0.875rem' }}
                        onClick={handleClearHistory}
                      >
                        Clear history
                      </button>
                    )}
                  </div>

                  {continueTrack && lastPlayback && (!isPlaying || currentTrackId !== continueTrack.id) && (
                    <div className="cl-card">
                      <CoverImage track={continueTrack} />
                      <div className="cl-info">
                        <div className="cl-label">Continue listening</div>
                        <div className="tt">{continueTrack.t || continueTrack.title}</div>
                        <div className="sub">
                          {continueTrack.a || continueTrack.artist || 'Uploaded'} •{' '}
                          {formatTime(lastPlayback.position)} / {formatTime(lastPlayback.duration)}
                        </div>
                        <div className="cl-bar">
                          <div
                            className="cl-bar-fill"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(
                                  0,
                                  lastPlayback.duration > 0
                                    ? (lastPlayback.position / lastPlayback.duration) * 100
                                    : 0
                                )
                              )}%`
                            }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-accent"
                        onClick={() =>
                          playTrack(continueTrack.id, [continueTrack.id], undefined, lastPlayback.position)
                        }
                      >
                        <Icon name="play" size={16} /> Resume
                      </button>
                    </div>
                  )}

                  {recentlyPlayedTracks.length > 0 ? (
                    <AlbumCarousel
                      tracks={recentlyPlayedTracks}
                      onPlayTrack={(id, ids) => playTrack(id, ids)}
                    />
                  ) : (
                    <p className="empty" style={{ paddingTop: '12px', paddingBottom: '12px' }}>
                      Nothing here yet — play any song for 10 seconds to build your history.
                    </p>
                  )}

                  {/* 8. 03 Featured */}
                  <div className="section-header">
                    <div className="section-header-left">
                      <span className="eyebrow">03  Featured</span>
                      <h2>Curated collections</h2>
                      <p className="section-desc">Instant mixes grouped by mood and genre.</p>
                    </div>
                  </div>
                  <FeaturedCards
                    tracks={tracks}
                    offline={offlineMode}
                    isAvailable={isAvailable}
                    isSignedIn={isSignedIn}
                    onPlayPlaylist={(ids) => playTrack(ids[0], ids)}
                    onLikeAll={(ids) => {
                      if (!requireSignIn('save liked songs')) return;
                      setLikedIds((prev) => {
                        const next = new Set(prev);
                        ids.forEach((id) => next.add(id));
                        const arr = [...next];
                        kv.set('liked', arr);
                        markPendingSync('likedUpdatedAt');
                        if (isOnline) syncWithCloud({ liked: arr, likedUpdatedAt: Date.now() });
                        return next;
                      });
                      showToast('Added to liked songs');
                    }}
                    onDownloadAll={async (ids) => {
                      if (!requireSignIn('download songs offline')) return;
                      let n = 0;
                      for (const id of ids) {
                        if (!savedIds.has(id)) {
                          await handleSaveOffline(id);
                          n++;
                        }
                      }
                      if (!n) showToast('Everything here is already saved');
                    }}
                    onOpenUpload={() => {
                      if (!requireSignIn('upload music', () => {
                        setUploadModalFile(null);
                        setUploadModalOpen(true);
                      })) return;
                      setUploadModalFile(null);
                      setUploadModalOpen(true);
                    }}
                  />

                  {/* 9. 04 Browse popular & genres */}
                  <div className="section-header">
                    <div className="section-header-left">
                      <span className="eyebrow">04  Browse</span>
                      <h2>Popular &amp; genres ({filteredTracks.length})</h2>
                      <p className="section-desc">Explore trending tracks and genre playlists.</p>
                    </div>
                    <button
                      type="button"
                      className="section-link"
                      onClick={() => setActiveView('library')}
                    >
                      All →
                    </button>
                  </div>
                  <AlbumCarousel
                    tracks={filteredTracks}
                    onPlayTrack={(id, ids) => playTrack(id, ids)}
                  />

                  {/* Trending Now (Full-Length Streaming) */}
                  {isOnline && !offlineMode && (
                    <>
                      <div className="section-header" style={{ marginTop: 'var(--space-lg)' }}>
                        <div className="section-header-left">
                          <span className="eyebrow">Discover • Full-Length</span>
                          <h2>Trending Now ({formatCount(audiusTrending.length)})</h2>
                          <p className="section-desc">Stream full-length tracks across genres.</p>
                        </div>
                        <button
                          type="button"
                          className="section-link"
                          onClick={() => setActiveView('search')}
                        >
                          Search →
                        </button>
                      </div>
                      <div className="chips" style={{ marginBottom: '14px' }}>
                        {['All', 'Electronic', 'Hip-Hop/Rap', 'Lo-Fi', 'Pop', 'Rock', 'R&B/Soul'].map((g) => (
                          <button
                            key={g}
                            type="button"
                            className={`chip ${audiusGenre === g ? 'on' : ''}`}
                            aria-pressed={audiusGenre === g}
                            onClick={() => setAudiusGenre(g)}
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                      {audiusLoading && audiusTrending.length === 0 ? (
                        <div className="car" style={{ marginBottom: 'var(--space-lg)' }}>
                          {[0, 1, 2, 3].map((i) => (
                            <div key={i} className="skeleton skeleton-card" />
                          ))}
                        </div>
                      ) : (
                        <AlbumCarousel
                          tracks={audiusTrending}
                          onPlayTrack={(id, ids) => playTrack(id, ids)}
                        />
                      )}
                    </>
                  )}

                  <div className="list plr" style={{ marginTop: 'var(--space-md)' }}>
                    {PLAYLISTS.map((p, idx) => {
                      const genreTracks = tracks.filter((t) =>
                        ((t.category || t.tag) || '').toLowerCase() === p.tag.toLowerCase()
                      );
                      const first = genreTracks[0];
                      if (!first) return null;
                      const genreIds = genreTracks.map((t) => t.id);

                      return (
                        <div
                          key={idx}
                          className="row"
                          onClick={() => playTrack(first.id, genreIds)}
                        >
                          <div className="cov">
                            <img src={getCoverImg(first)} alt={p.name} loading="lazy" />
                          </div>
                          <div className="tx">
                            <div className="tt">{p.name}</div>
                            <div className="sub">
                              By {p.by} • {genreTracks.length} songs
                            </div>
                          </div>
                          <span className="pb">
                            <Icon name="play" size={18} />
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* 10. 05 Your library */}
                  <div className="section-header">
                    <div className="section-header-left">
                      <span className="eyebrow">05  Your library</span>
                      <h2>
                        {activeCategory === 'All'
                          ? 'All tracks'
                          : activeCategory === 'Downloads'
                            ? 'Saved offline'
                            : `${activeCategory} tracks`}{' '}
                        ({filteredTracks.length})
                      </h2>
                      <p className="section-desc">
                        {activeCategory === 'All'
                          ? 'Your complete music collection ready to stream.'
                          : activeCategory === 'Downloads'
                            ? 'Songs saved on this device for offline playback.'
                            : `Curated ${activeCategory} songs ready to stream.`}
                      </p>
                    </div>
                  </div>
                  {categoryLoading[activeCategory] && filteredTracks.length === 0 ? (
                    <div className="list">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <div key={i} className="skeleton skeleton-row" />
                      ))}
                    </div>
                  ) : (
                    <TrackList
                      tracks={filteredTracks}
                      currentTrackId={currentTrackId}
                      isAvailable={isAvailable}
                      onPlayTrack={(id, ids) => playTrack(id, ids)}
                      onOpenOptions={(id) => setOptionsTrackId(id)}
                      showRanks={true}
                      allowExpand={true}
                      pageSize={CATEGORY_PAGE_SIZE}
                      resetKey={activeCategory}
                      hasMore={
                        !effectiveOffline &&
                        activeCategory !== 'Downloads' &&
                        (categoryHasMore[activeCategory] ?? true)
                      }
                      isLoadingMore={Boolean(categoryLoading[activeCategory])}
                      onViewMore={() => fetchMoreForCategory(activeCategory)}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {/* VIEW 2: SEARCH */}
          {activeView === 'search' && (
            <SearchView
              tracks={tracks}
              currentTrackId={currentTrackId}
              isAvailable={isAvailable}
              offline={effectiveOffline}
              isOnline={isOnline}
              hideExplicit={hideExplicit}
              queryOverride={globalSearchQuery}
              onQueryChange={setGlobalSearchQuery}
              onPlayTrack={(id, ids) => playTrack(id, ids)}
              onOpenOptions={(id) => setOptionsTrackId(id)}
              onRegisterExternalTracks={registerExternalTracks}
            />
          )}

          {/* VIEW 3: LIBRARY */}
          {activeView === 'library' && (
            <LibraryView
              tracks={tracks}
              tracksMap={tracksMap}
              likedSet={likedIds}
              playlists={playlists}
              currentTrackId={currentTrackId}
              isSignedIn={isSignedIn}
              isAvailable={isAvailable}
              onOpenUpload={() => {
                if (!requireSignIn('upload music', () => {
                  setUploadModalFile(null);
                  setUploadModalOpen(true);
                })) return;
                setUploadModalFile(null);
                setUploadModalOpen(true);
              }}
              onPlayTrack={(id, ids) => playTrack(id, ids)}
              onOpenOptions={(id) => setOptionsTrackId(id)}
              onCreatePlaylist={handleCreatePlaylist}
              onRenamePlaylist={handleRenamePlaylist}
              onDeletePlaylist={handleDeletePlaylist}
              onPlayPlaylist={handlePlayPlaylist}
              onRemoveTrackFromPlaylist={handleRemoveTrackFromPlaylist}
              onReorderPlaylistTrack={handleReorderPlaylistTrack}
              onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
              onSavePlaylistOffline={handleSavePlaylistOffline}
            />
          )}

          {/* VIEW 4: SETTINGS */}
          {activeView === 'settings' && (
            <SettingsView
              offline={offlineMode}
              theme={theme}
              accentColor={accentColor}
              randomAccent={randomAccent}
              totalSaved={savedIds.size}
              totalTracks={tracks.length}
              historyCount={recentlyPlayed.length}
              sleepTimerMode={sleepTimerMode}
              sleepTimerRemaining={sleepTimerRemaining}
              eqPresetLabel={eqPresetLabel}
              crossfadeSeconds={crossfadeSeconds}
              playbackSpeed={playbackSpeed}
              keepPlaybackSpeed={keepPlaybackSpeed}
              hideExplicit={hideExplicit}
              isOnline={isOnline}
              canInstall={Boolean(installPromptEvent)}
              isInstalled={isAppInstalled}
              clerkConfigured={clerkConfigured}
              isSignedIn={isSignedIn}
              user={clerkUser}
              isSyncing={isSyncing}
              hasPendingSync={hasPendingSync}
              onToggleOffline={() => {
                if (!requireSignIn('use offline mode')) return;
                const next = !offlineMode;
                setOfflineMode(next);
                showToast(next ? 'Offline mode on' : 'Offline mode off');
              }}
              onToggleTheme={() => {
                const next = theme === 'light' ? 'dark' : 'light';
                setTheme(next);
              }}
              onToggleHideExplicit={() => {
                setHideExplicit((prev) => {
                  const next = !prev;
                  try {
                    localStorage.setItem('hide_explicit', String(next));
                  } catch (e) { }
                  showToast(next ? 'Explicit tracks hidden' : 'Explicit tracks shown');
                  return next;
                });
              }}
              onChangeAccentColor={(color) => {
                setRandomAccent(false);
                setAccentColor(color);
              }}
              onToggleRandomAccent={() => {
                setRandomAccent((prev) => {
                  const next = !prev;
                  if (next) {
                    const ACCENTS = ['pink', 'green', 'blue', 'orange', 'navy'];
                    const pool = ACCENTS.filter((c) => c !== accentColor);
                    setAccentColor(pool[Math.floor(Math.random() * pool.length)]);
                  }
                  return next;
                });
              }}
              onOpenUpload={() => {
                if (!requireSignIn('upload music', () => {
                  setUploadModalFile(null);
                  setUploadModalOpen(true);
                })) return;
                setUploadModalFile(null);
                setUploadModalOpen(true);
              }}
              onOpenSleepTimer={() => setSleepSheetOpen(true)}
              onOpenEq={() => setEqSheetOpen(true)}
              onChangeCrossfade={handleChangeCrossfade}
              onOpenSpeed={() => setSpeedSheetOpen(true)}
              onInstallApp={handleInstallApp}
              onOpenSignIn={openSignIn}
              onOpenSignUp={openSignUp}
              onOpenProfile={openProfile}
              onSignOut={handleSignOut}
              onSyncNow={() => syncWithCloud()}
              onDeleteAccount={handleDeleteAccount}
              onClearOffline={async () => {
                for (const id of [...savedIds]) {
                  await kv.del(scopedKey('saved:' + id));
                  await kv.del('saved:' + id);
                }
                setSavedIds(new Set());
                if (isSignedIn) {
                  markPendingSync('savedIdsUpdatedAt');
                  if (isOnline) syncWithCloud({ savedIds: [], savedIdsUpdatedAt: Date.now() });
                }
                showToast('Offline copies removed');
              }}
              onClearHistory={handleClearHistory}
              onOpenTour={() => {
                setTourStep(0);
                setTourOpen(true);
              }}
            />
          )}

          <footer className="app-footer">
            <div>
              <div className="footer-wordmark">
                notspotify<span>.</span>
              </div>
              <p className="section-desc" style={{ marginTop: '4px' }}>
                Your music, anywhere.
              </p>
            </div>
            <div className="footer-meta">
              <span>{isOnline ? 'Online' : 'Offline Mode'}</span>
              <span>•</span>
              <span>
                {!effectiveOffline ? '1M+ songs' : `${formatCount(offlineAvailableTracks.length)} songs`}
              </span>
            </div>
          </footer>
        </main>
      </div>

      {/* Mini Player */}
      {currentTrack && (
        <MiniPlayer
          track={currentTrack}
          isPlaying={isPlaying}
          progressPercent={progressPercent}
          onTogglePlay={handleTogglePlay}
          onOpenNowPlaying={() => setNowPlayingOpen(true)}
        />
      )}

      {/* Floating Bottom Nav */}
      <BottomNav
        activeView={activeView}
        onSelectView={(v) => {
          setActiveView(v);
          setNowPlayingOpen(false);
          window.scrollTo(0, 0);
        }}
      />

      {/* Fullscreen Now Playing Overlay */}
      <NowPlaying
        isOpen={nowPlayingOpen}
        track={currentTrack}
        tracksMap={tracksMap}
        queue={queue}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        shuffle={shuffle}
        repeat={repeat}
        isLiked={currentTrackId ? likedIds.has(currentTrackId) : false}
        volume={volume}
        audioBuffer={currentTrackId ? audioBufferCache[currentTrackId] : null}
        onClose={() => setNowPlayingOpen(false)}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={() => handleNext(false)}
        onSeek={seekAudio}
        onToggleShuffle={handleToggleShuffle}
        onCycleRepeat={handleCycleRepeat}
        onToggleLike={handleToggleLike}
        onOpenOptions={(id) => setOptionsTrackId(id)}
        onPlayTrack={(id) => playTrack(id)}
        onChangeVolume={(v) => {
          setVolume(v);
          setIsMuted(false);
        }}
        sleepTimerMode={sleepTimerMode}
        sleepTimerRemaining={sleepTimerRemaining}
        onOpenSleepTimer={() => setSleepSheetOpen(true)}
        eqPresetLabel={eqPresetLabel}
        onOpenEq={() => setEqSheetOpen(true)}
        playbackSpeed={playbackSpeed}
        onOpenSpeed={() => setSpeedSheetOpen(true)}
      />

      {/* Track Options Sheet Drawer */}
      <TrackOptionsSheet
        isOpen={!!optionsTrackId}
        track={optionsTrackId ? tracksMap[optionsTrackId] : null}
        isLiked={optionsTrackId ? likedIds.has(optionsTrackId) : false}
        isSaved={optionsTrackId ? savedIds.has(optionsTrackId) : false}
        isSignedIn={isSignedIn}
        currentUserId={clerkUser?.id || null}
        playlists={playlists}
        onClose={() => setOptionsTrackId(null)}
        onPlayNext={handlePlayNext}
        onToggleLike={handleToggleLike}
        onSaveOffline={handleSaveOffline}
        onRemoveOffline={handleRemoveOffline}
        onDownloadSong={handleDownloadSong}
        onDelete={handleDeleteTrack}
        onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
        onCreatePlaylist={handleCreatePlaylist}
      />

      {/* Upload Modal */}
      <UploadModal
        isOpen={uploadModalOpen}
        initialFile={uploadModalFile}
        isUploading={isUploading}
        onClose={() => {
          setUploadModalOpen(false);
          setUploadModalFile(null);
        }}
        onUpload={handleUploadFile}
      />

      {/* Sleep Timer Sheet */}
      <SleepTimerSheet
        isOpen={sleepSheetOpen}
        mode={sleepTimerMode}
        selectedMinutes={sleepTimerMinutes}
        remainingSeconds={sleepTimerRemaining}
        songRemainingSeconds={Math.max(0, Math.ceil(duration - currentTime))}
        onClose={() => setSleepSheetOpen(false)}
        onSelectTimer={handleSelectSleepTimer}
      />

      {/* Equalizer Sheet */}
      <EqualizerSheet
        isOpen={eqSheetOpen}
        preset={eqState.preset}
        bands={eqState.bands}
        onClose={() => setEqSheetOpen(false)}
        onSelectPreset={handleSelectEqPreset}
        onChangeBand={handleChangeEqBand}
      />

      {/* Playback Speed Sheet */}
      <PlaybackSpeedSheet
        isOpen={speedSheetOpen}
        speed={playbackSpeed}
        keepSpeed={keepPlaybackSpeed}
        onClose={() => setSpeedSheetOpen(false)}
        onChangeSpeed={handleChangePlaybackSpeed}
        onToggleKeepSpeed={handleToggleKeepSpeed}
      />

      {/* One-Time Signed-In Navigation Tour */}
      <OnboardingTour
        isOpen={tourOpen}
        stepIndex={tourStep}
        userFirstName={clerkUser?.fullName ? clerkUser.fullName.trim().split(/\s+/)[0] : ''}
        onNext={() => setTourStep((prev) => prev + 1)}
        onPrev={() => setTourStep((prev) => Math.max(0, prev - 1))}
        onSkip={() => {
          setTourOpen(false);
          if (clerkUser?.id) {
            try {
              localStorage.setItem(`notspotify_tour_seen_${clerkUser.id}`, 'true');
            } catch (e) { }
          }
          setActiveView('home');
        }}
        onClose={() => {
          setTourOpen(false);
          if (clerkUser?.id) {
            try {
              localStorage.setItem(`notspotify_tour_seen_${clerkUser.id}`, 'true');
            } catch (e) { }
          }
          setActiveView('home');
        }}
        onNavigate={(v) => {
          setActiveView(v);
          setNowPlayingOpen(false);
        }}
      />

      {/* Toast Notification */}
      <Toast message={toastMessage} />

      {/* Fullscreen Drag & Drop Overlay */}
      <div className={`drop ${isDragOver ? 'show' : ''}`}>
        Drop audio files to upload to your library
      </div>
    </div>
  );
}
