const crypto = require('crypto');

const AUDIUS_BOOTSTRAP_URL = 'https://api.audius.co';
const APP_NAME = 'notspotify';
const REQUEST_TIMEOUT_MS = 8000;
const NODE_CACHE_TTL_MS = 30 * 60 * 1000; // 30 min

let cachedNodes = [];
let nodesFetchedAt = 0;
let nodeIndex = 0;

// Short-lived in-memory response cache
const responseCache = new Map();

function getCached(key) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value, ttlMs) {
  if (responseCache.size > 500) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function redactUrl(rawUrl) {
  return String(rawUrl || '')
    .replace(/([?&])(api_key|apikey|token|access_token)=[^&]*/gi, '$1$2=REDACTED');
}

async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getDiscoveryNodes(forceRefresh = false) {
  if (!forceRefresh && cachedNodes.length > 0 && Date.now() - nodesFetchedAt < NODE_CACHE_TTL_MS) {
    return cachedNodes;
  }
  const resp = await fetchWithTimeout(AUDIUS_BOOTSTRAP_URL, { headers: { Accept: 'application/json' } }, 6000);
  if (!resp.ok) {
    throw new Error(`Audius bootstrap failed with status ${resp.status}`);
  }
  const json = await resp.json();
  const list = Array.isArray(json?.data) ? json.data.filter((u) => typeof u === 'string' && u.startsWith('http')) : [];
  if (list.length === 0) {
    throw new Error('No Audius discovery nodes returned');
  }
  cachedNodes = list;
  nodesFetchedAt = Date.now();
  return cachedNodes;
}

function nextNode(nodes) {
  const node = nodes[nodeIndex % nodes.length];
  nodeIndex = (nodeIndex + 1) % nodes.length;
  return node.replace(/\/+$/, '');
}

async function audiusRequest(pathWithQuery, { ttlMs = 5 * 60 * 1000, cacheKey = null } = {}) {
  const key = cacheKey || pathWithQuery;
  const hit = getCached(key);
  if (hit) {
    return { data: hit, cache: 'hit' };
  }

  const nodes = await getDiscoveryNodes();
  const sep = pathWithQuery.includes('?') ? '&' : '?';
  const apiKey = process.env.AUDIUS_API_KEY;

  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const base = nextNode(nodes);
    const fullUrl = `${base}${pathWithQuery}${sep}app_name=${encodeURIComponent(APP_NAME)}`;
    const headers = { Accept: 'application/json' };
    if (apiKey) headers['x-api-key'] = apiKey;

    try {
      const resp = await fetchWithTimeout(fullUrl, { headers });

      if (resp.status === 401 || resp.status === 403) {
        const err = new Error('Music catalog service temporarily unavailable');
        err.status = 503;
        throw err;
      }

      if (resp.status === 429) {
        const retryAfter = Number(resp.headers.get('retry-after')) || 2;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, Math.min(4000, retryAfter * 1000)));
          continue;
        }
        const err = new Error('Too many requests to music catalog. Please try again shortly.');
        err.status = 429;
        throw err;
      }

      if (resp.status === 404) {
        const err = new Error('Requested item was not found');
        err.status = 404;
        throw err;
      }

      if (resp.status >= 500) {
        lastErr = new Error(`Upstream status ${resp.status}`);
        lastErr.status = 502;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
          continue;
        }
        throw lastErr;
      }

      if (!resp.ok) {
        const err = new Error(`Catalog error (${resp.status})`);
        err.status = resp.status;
        throw err;
      }

      const json = await resp.json();
      setCached(key, json, ttlMs);
      return { data: json, cache: 'miss' };
    } catch (err) {
      if (err.name === 'AbortError') {
        lastErr = new Error('Music catalog request timed out');
        lastErr.status = 504;
      } else if (err.status && err.status < 500 && err.status !== 429) {
        throw err;
      } else {
        lastErr = err;
      }
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
        continue;
      }
    }
  }

  throw lastErr || new Error('Audius service unavailable');
}

function normalizeTrack(t) {
  if (!t || !t.id) return null;
  const dur = Number(t.duration) > 0 ? Math.round(Number(t.duration)) : 180;
  const title = t.title || 'Untitled';
  const artist = t.user?.name || t.user?.handle || 'Audius Artist';
  const genre = t.genre || 'Electronic';
  const artwork =
    t.artwork?.['480x480'] ||
    t.artwork?.['150x150'] ||
    t.artwork?.['1000x1000'] ||
    '';

  return {
    id: `au_${t.id}`,
    audiusId: String(t.id),
    title,
    t: title,
    artist,
    a: artist,
    artistId: t.user?.id ? String(t.user.id) : null,
    artistHandle: t.user?.handle || null,
    album: t.mood || genre,
    dur,
    duration: dur,
    durationSec: dur,
    genres: genre ? [genre] : [],
    category: genre,
    tag: genre,
    explicit: Boolean(t.is_explicit),
    url: `/api/audius/tracks/${encodeURIComponent(t.id)}/stream`,
    previewUrl: `/api/audius/tracks/${encodeURIComponent(t.id)}/stream`,
    cover: artwork,
    artworkUrl: artwork,
    playCount: Number(t.play_count) || 0,
    source: 'audius',
    kind: 'audius'
  };
}

function normalizeArtist(u) {
  if (!u || !u.id) return null;
  return {
    id: String(u.id),
    name: u.name || u.handle || 'Artist',
    handle: u.handle || '',
    bio: u.bio || '',
    followerCount: Number(u.follower_count) || 0,
    trackCount: Number(u.track_count) || 0,
    avatarUrl: u.profile_picture?.['480x480'] || u.profile_picture?.['150x150'] || '',
    coverPhotoUrl: u.cover_photo?.['640x'] || u.cover_photo?.['2000x'] || '',
    verified: Boolean(u.is_verified),
    source: 'audius'
  };
}

function normalizePlaylist(p) {
  if (!p || !p.id) return null;
  return {
    id: String(p.id),
    name: p.playlist_name || 'Playlist',
    description: p.description || '',
    creator: p.user?.name || p.user?.handle || 'Audius',
    artworkUrl: p.artwork?.['480x480'] || p.artwork?.['150x150'] || '',
    trackCount: Array.isArray(p.tracks) ? p.tracks.length : Number(p.track_count) || 0,
    tracks: Array.isArray(p.tracks) ? p.tracks.map(normalizeTrack).filter(Boolean) : [],
    source: 'audius'
  };
}

function logAudiusRequest({ req, status, durationMs, cache = 'none', level = 'info', error = null }) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    requestId: req.requestId || crypto.randomUUID(),
    route: redactUrl(req.originalUrl || req.url),
    status,
    durationMs,
    cache
  };
  if (error) entry.error = String(error);
  console.log(JSON.stringify(entry));
}

module.exports = {
  APP_NAME,
  getDiscoveryNodes,
  nextNode,
  audiusRequest,
  normalizeTrack,
  normalizeArtist,
  normalizePlaylist,
  logAudiusRequest,
  redactUrl
};
