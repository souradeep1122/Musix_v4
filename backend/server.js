const path = require('path');
const crypto = require('crypto');
const { Readable } = require('stream');
require('dotenv').config({ path: path.join(__dirname, '.env'), override: true });
const express = require('express');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const { clerkMiddleware, getAuth, clerkClient } = require('@clerk/express');
const { Webhook } = require('svix');
const Mongo = require('./user');
const UserData = require('./models/UserData');
const MusicActivityLog = require('./models/MusicActivityLog');
const {
  APP_NAME,
  getDiscoveryNodes,
  nextNode,
  audiusRequest,
  normalizeTrack,
  normalizeArtist,
  normalizePlaylist,
  logAudiusRequest
} = require('./audius');

const app = express();
const PORT = process.env.PORT || 5000;
const CLERK_CONFIGURED = Boolean(process.env.CLERK_SECRET_KEY && process.env.CLERK_PUBLISHABLE_KEY);

const ALLOWED_ORIGINS = new Set(
  [
    'https://notsportify.vercel.app',
    'http://localhost:3000',
    'http://localhost:3001',
    ...(process.env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean)
  ]
);

// Strict CORS Middleware (allows production Vercel, local dev, and configured ALLOWED_ORIGIN)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Vary', 'Origin');
  } else if (!origin) {
    res.header('Access-Control-Allow-Origin', 'https://notsportify.vercel.app');
  }
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, Range');
  res.header('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Helper: delete all user data & uploads from MongoDB and Cloudinary
async function deleteAllUserData(clerkUserId) {
  if (!clerkUserId) return;
  try {
    const userUploads = await Mongo.find({ ownerClerkId: clerkUserId }).lean();
    for (const doc of userUploads) {
      if (doc.public_id) {
        try {
          let r = await cloudinary.uploader.destroy(doc.public_id, { resource_type: 'video' });
          if (r.result !== 'ok') {
            await cloudinary.uploader.destroy(doc.public_id, { resource_type: 'raw' });
          }
        } catch (cErr) {
          console.warn('Cloudinary cleanup warning:', cErr.message);
        }
      }
    }
    await Mongo.deleteMany({ ownerClerkId: clerkUserId });
    await UserData.deleteOne({ clerkUserId });
    console.log('Deleted all user data and uploads for Clerk user:', clerkUserId);
  } catch (err) {
    console.error('Error deleting user data:', err.message);
  }
}

// Clerk Webhook endpoint (MUST be before express.json() so svix verifies raw body)
app.post('/api/webhooks/clerk', express.raw({ type: 'application/json' }), async (req, res) => {
  const secret = process.env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!secret) {
    return res.status(500).json({ success: false, message: 'CLERK_WEBHOOK_SIGNING_SECRET is not configured' });
  }

  const svixId = req.headers['svix-id'];
  const svixTimestamp = req.headers['svix-timestamp'];
  const svixSignature = req.headers['svix-signature'];
  if (!svixId || !svixTimestamp || !svixSignature) {
    return res.status(400).json({ success: false, message: 'Missing Svix webhook headers' });
  }

  let evt;
  try {
    const wh = new Webhook(secret);
    const payloadStr = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
    evt = wh.verify(payloadStr, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    });
  } catch (err) {
    console.error('Clerk webhook signature verification failed:', err.message);
    return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
  }

  const { type, data } = evt;
  try {
    if (type === 'user.created' || type === 'user.updated') {
      const primaryEmail =
        (data.email_addresses || []).find((e) => e.id === data.primary_email_address_id)?.email_address ||
        data.email_addresses?.[0]?.email_address ||
        '';
      const fullName = [data.first_name, data.last_name].filter(Boolean).join(' ').trim();

      await UserData.findOneAndUpdate(
        { clerkUserId: data.id },
        {
          $set: {
            email: primaryEmail,
            name: fullName,
            imageUrl: data.image_url || '',
          },
          $setOnInsert: {
            clerkUserId: data.id,
          },
        },
        { upsert: true, returnDocument: 'after' }
      );
    } else if (type === 'user.deleted') {
      await deleteAllUserData(data.id);
    }
    return res.json({ success: true });
  } catch (err) {
    console.error('Clerk webhook handler error:', err.message);
    return res.status(500).json({ success: false, message: 'Webhook processing error' });
  }
});

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

if (CLERK_CONFIGURED) {
  app.use(clerkMiddleware());
} else {
  console.warn('Clerk keys missing (CLERK_PUBLISHABLE_KEY / CLERK_SECRET_KEY). Protected auth endpoints will return 503.');
}

// Middleware: verify Clerk session on protected routes (never trust client-sent userId)
function requireClerkAuth(req, res, next) {
  if (!CLERK_CONFIGURED) {
    return res.status(503).json({
      success: false,
      code: 'CLERK_NOT_CONFIGURED',
      message: 'Authentication is not configured on the server yet.'
    });
  }
  const auth = getAuth(req);
  if (!auth || !auth.userId) {
    return res.status(401).json({
      success: false,
      code: 'UNAUTHORIZED',
      message: 'Authentication required. Please sign in.'
    });
  }
  req.clerkUserId = auth.userId;
  next();
}

// Helper: resolve verified user's name and email (Gmail ID) from Clerk
async function getVerifiedClerkUserInfo(clerkUserId) {
  let userName = '';
  let userEmail = '';

  try {
    const clerkUser = await clerkClient.users.getUser(clerkUserId);
    if (clerkUser) {
      const primaryEmailObj =
        (clerkUser.emailAddresses || []).find((e) => e.id === clerkUser.primaryEmailAddressId) ||
        clerkUser.emailAddresses?.[0];
      userEmail = primaryEmailObj?.emailAddress || '';
      userName =
        [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
        clerkUser.username ||
        userEmail ||
        'User';
    }
  } catch (err) {
    console.warn('Clerk getUser fallback to UserData:', err.message);
  }

  if (!userEmail || !userName) {
    try {
      const ud = await UserData.findOne({ clerkUserId }).lean();
      if (ud) {
        if (!userEmail && ud.email) userEmail = ud.email;
        if (!userName && ud.name) userName = ud.name;
      }
    } catch (e) {}
  }

  return { userName: userName || 'User', userEmail };
}

// Cloudinary Configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'dzcf32qac',
  api_key: process.env.CLOUDINARY_API_KEY || '983461817852631',
  api_secret: process.env.CLOUDINARY_API_SECRET || 'lKzveCmrBIOTEENfohkMwMVRrd4'
});

// Configure Multer storage to Cloudinary using resource_type: 'auto' (supports audio up to 100MB)
const storage = new CloudinaryStorage({
  cloudinary,
  params: async (req, file) => {
    return {
      folder: 'music_uploads',
      resource_type: 'auto',
      use_filename: true,
      unique_filename: true,
    };
  },
});

const ALLOWED_AUDIO_EXT = new Set(['.mp3', '.wav', '.m4a', '.ogg', '.flac', '.aac', '.opus', '.webm', '.mpeg']);

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100 MB limit
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isAudioMime = (file.mimetype || '').startsWith('audio/') || file.mimetype === 'video/webm';
    if (isAudioMime || ALLOWED_AUDIO_EXT.has(ext)) {
      return cb(null, true);
    }
    const err = new Error('Only audio files (MP3, WAV, M4A, OGG, FLAC, AAC, OPUS, WEBM) are allowed');
    err.status = 400;
    return cb(err, false);
  }
});

// Helper function to extract ONLY the clean music name (no numbers, no bitrates, no IDs, no duplicate titles)
function cleanSongName(rawName) {
  if (!rawName) return { title: 'Untitled Track', artist: 'Uploaded' };

  let s = rawName;

  // 1. Decode URI and common HTML entities
  try { s = decodeURIComponent(s); } catch (e) { }
  s = s.replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');

  // 2. Remove file extensions (including double extensions like .mp3.mp3)
  s = s.replace(/(\.(mp3|wav|ogg|m4a|flac|aac|opus|webm))+$/gi, '');

  // 3. Remove corrupted unicode artifacts
  s = s.replace(/[^\x20-\x7E]+/g, ' ');

  // 4. Underscores to spaces
  s = s.replace(/_+/g, ' ');

  // 5. Remove quality / bitrate numbers like (320 kbps), (128 kbps), (256k), 320 Kbps, 128k, [256k]
  s = s.replace(/\s*[\(\[]?\s*\d+\s*(?:kbps|kbs|kb|k)\s*[\)\]]?/gi, '');

  // 6. Remove trailing song ID numbers (e.g. - 26224, _26224) and track counters like (1)
  s = s.replace(/\s*-\s*\d{3,}\s*$/g, '');
  s = s.replace(/\s*[\(\[]\s*\d+\s*[\)\]]\s*$/g, '');

  // 7. Remove typical download/YouTube clutter tags
  s = s.replace(/\s*[\(\[]?\s*(?:official\s*(?:music\s*)?video|music\s*video|official\s*audio|lyric(?:s|al)?\s*(?:video)?|lyrics|full\s*song|video\s*song|8d\s*audio|audio\s*song|total\s*lofi|soundtrack|single)\s*[\)\]]?/gi, '');
  s = s.replace(/\s*[\(\[]?\s*(?:slowed\s*(?:and|&|\+)?\s*reverb(?:ed)?|reverb(?:ed)?)\s*[\)\]]?/gi, '');

  s = s.replace(/\s{2,}/g, ' ').trim();

  // 8. Split artist and title if delimiter exists (' - ' or ' – ')
  let artist = 'Uploaded';
  let title = s;

  if (s.includes(' - ')) {
    const parts = s.split(' - ');
    artist = parts[0].trim();
    title = parts.slice(1).join(' - ').trim();
  } else if (s.includes(' – ')) {
    const parts = s.split(' – ');
    artist = parts[0].trim();
    title = parts.slice(1).join(' – ').trim();
  }

  // 9. If artist and title are essentially the same (e.g. 'Ve Junoon' - 'Ve Junoon')
  const normA = artist.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const normT = title.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  if (normA && normT && (normA === normT || normT.startsWith(normA) || normA.startsWith(normT))) {
    title = artist;
    artist = 'Uploaded';
  }

  // 10. Extract '(From "Movie")' into artist/album if artist is 'Uploaded'
  const fromMatch = title.match(/\s*[\(\[]\s*From\s+["']?([^"'\]\)]+)["']?\s*[\)\]]/i);
  if (fromMatch) {
    if (artist === 'Uploaded') artist = fromMatch[1].trim();
    title = title.replace(fromMatch[0], '').trim();
  }

  const fromMatchA = artist.match(/\s*[\(\[]\s*From\s+["']?([^"'\]\)]+)["']?\s*[\)\]]/i);
  if (fromMatchA) {
    artist = fromMatchA[1].trim();
  }

  // 11. Remove duplicated repeated title phrases (e.g. "Asal Mein Asal Mein" -> "Asal Mein")
  const words = title.split(' ');
  if (words.length >= 4 && words.length % 2 === 0) {
    const half = words.length / 2;
    const firstHalf = words.slice(0, half).join(' ');
    const secondHalf = words.slice(half).join(' ');
    if (firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
      title = firstHalf;
    }
  }

  // 12. Strip any remaining brackets or punctuation
  title = title.replace(/\s*[\(\[]\s*[\)\]]/g, '');
  title = title.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '').trim();
  artist = artist.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '').trim();

  return { title: title || rawName, artist: artist || 'Uploaded' };
}

// Helper function to fetch all tracks from MongoDB
async function getAllTracks() {
  try {
    const mongoDocs = await Mongo.find({}).sort({ created_at: -1 });

    const tracks = mongoDocs.map((doc, index) => {
      const cleanId = doc.public_id ? doc.public_id.split('/').pop() : `track_${index}`;
      const { title, artist } = cleanSongName(doc.OriginalName);

      // Infer category if not set on older documents
      let category = doc.category;
      if (!category || category === 'General' || category === 'Uploads') {
        const lower = (doc.OriginalName || '').toLowerCase();
        if (lower.includes('workout') || lower.includes('gym') || lower.includes('bass') || lower.includes('remix')) {
          category = 'Workout';
        } else if (lower.includes('slowed') || lower.includes('reverb') || lower.includes('lofi') || lower.includes('chill') || lower.includes('night') || lower.includes('acoustic')) {
          category = 'Chill';
        } else if (lower.includes('pyaar') || lower.includes('love') || lower.includes('dil') || lower.includes('sanam') || lower.includes('tum') || lower.includes('tera') || lower.includes('reprise')) {
          category = 'Romantic';
        } else if (lower.includes('arijit') || lower.includes('lata') || lower.includes('kishore') || lower.includes('awarapan') || lower.includes('hindi') || lower.includes('bollywood') || lower.includes('kumar')) {
          category = 'Bollywood';
        } else if (lower.includes('focus') || lower.includes('study') || lower.includes('instrumental') || lower.includes('raga') || lower.includes('piano')) {
          category = 'Focus';
        } else if (lower.includes('rock') || lower.includes('metal') || lower.includes('band')) {
          category = 'Rock';
        } else {
          category = 'Bollywood';
        }
      }

      return {
        id: 'c_' + cleanId,
        public_id: doc.public_id,
        clean_id: cleanId,
        title: title,
        originalname: doc.OriginalName,
        artist: artist !== 'Uploaded' ? artist : 'Uploaded',
        category: category,
        tag: category,
        url: doc.url,
        cover: doc.cover || '',
        format: doc.format || 'mp3',
        bytes: doc.bytes || 0,
        duration: doc.duration || null,
        ownerClerkId: doc.ownerClerkId || null,
        created_at: doc.created_at,
        kind: 'cloud'
      };
    });

    return tracks;
  } catch (err) {
    console.error('Error fetching tracks from MongoDB:', err);
    return [];
  }
}

// Health & readiness endpoints
app.get(['/health', '/api/health'], (req, res) => {
  res.json({ status: 'ok', server: 'notspotify Backend API', timestamp: new Date() });
});

app.get('/api/ready', async (req, res) => {
  try {
    const nodes = await getDiscoveryNodes();
    res.json({ status: 'ready', audiusNodes: nodes.length, timestamp: new Date() });
  } catch (err) {
    res.status(503).json({ status: 'degraded', message: 'Audius discovery nodes unreachable' });
  }
});

// Per-visitor rate limiter & structured logger for /api/audius/*
const audiusRateBuckets = new Map();
function audiusRateLimit(req, res, next) {
  req.requestId = crypto.randomUUID();
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxReq = 60;
  const bucket = audiusRateBuckets.get(ip) || [];
  const recent = bucket.filter((ts) => now - ts < windowMs);
  if (recent.length >= maxReq) {
    logAudiusRequest({ req, status: 429, durationMs: 0, cache: 'none', level: 'warn', error: 'Rate limit exceeded' });
    return res.status(429).json({ success: false, message: 'Too many requests. Please wait a moment and try again.' });
  }
  recent.push(now);
  audiusRateBuckets.set(ip, recent);
  if (audiusRateBuckets.size > 1000) {
    const firstKey = audiusRateBuckets.keys().next().value;
    if (firstKey) audiusRateBuckets.delete(firstKey);
  }
  next();
}

function validateIdParam(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id);
}

function parseLimitOffset(req, defaultLimit = 20, maxLimit = 50) {
  const rawLimit = req.query.limit !== undefined ? Number(req.query.limit) : defaultLimit;
  const rawOffset = req.query.offset !== undefined ? Number(req.query.offset) : 0;
  if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > maxLimit) {
    return { error: `limit must be an integer between 1 and ${maxLimit}` };
  }
  if (!Number.isInteger(rawOffset) || rawOffset < 0 || rawOffset > 1000) {
    return { error: 'offset must be an integer between 0 and 1000' };
  }
  return { limit: rawLimit, offset: rawOffset };
}

// GET /api/audius/search?q=&type=track|user|playlist&limit=&offset=
app.get('/api/audius/search', audiusRateLimit, async (req, res) => {
  const start = Date.now();
  const q = String(req.query.q || '').trim();
  const type = String(req.query.type || 'track').toLowerCase();
  if (!q || q.length > 120) {
    logAudiusRequest({ req, status: 400, durationMs: Date.now() - start, level: 'warn', error: 'Invalid query' });
    return res.status(400).json({ success: false, message: 'Search query (q) must be 1 to 120 characters.' });
  }
  if (!['track', 'user', 'playlist'].includes(type)) {
    logAudiusRequest({ req, status: 400, durationMs: Date.now() - start, level: 'warn', error: 'Invalid type' });
    return res.status(400).json({ success: false, message: 'type must be track, user, or playlist.' });
  }
  const paging = parseLimitOffset(req, 20, 50);
  if (paging.error) {
    logAudiusRequest({ req, status: 400, durationMs: Date.now() - start, level: 'warn', error: paging.error });
    return res.status(400).json({ success: false, message: paging.error });
  }

  try {
    const endpoint = type === 'track' ? '/v1/tracks/search' : type === 'user' ? '/v1/users/search' : '/v1/playlists/search';
    const { data, cache } = await audiusRequest(
      `${endpoint}?query=${encodeURIComponent(q)}&limit=${paging.limit}&offset=${paging.offset}`,
      { ttlMs: 5 * 60 * 1000 }
    );
    const items = Array.isArray(data?.data) ? data.data : [];
    const results =
      type === 'track'
        ? items.map(normalizeTrack).filter(Boolean)
        : type === 'user'
          ? items.map(normalizeArtist).filter(Boolean)
          : items.map(normalizePlaylist).filter(Boolean);

    logAudiusRequest({ req, status: 200, durationMs: Date.now() - start, cache });
    return res.json({ success: true, type, count: results.length, results });
  } catch (err) {
    const status = err.status || 502;
    logAudiusRequest({ req, status, durationMs: Date.now() - start, level: 'error', error: err.message });
    return res.status(status).json({ success: false, message: err.message || 'Search failed' });
  }
});

// GET /api/audius/trending?genre=&limit=&offset=&time=
app.get('/api/audius/trending', audiusRateLimit, async (req, res) => {
  const start = Date.now();
  const genre = String(req.query.genre || '').trim();
  const time = String(req.query.time || 'week').toLowerCase();
  if (genre.length > 60) {
    return res.status(400).json({ success: false, message: 'genre is too long' });
  }
  if (!['week', 'month', 'year', 'allTime'].includes(req.query.time ? String(req.query.time) : 'week')) {
    return res.status(400).json({ success: false, message: 'time must be week, month, year, or allTime' });
  }
  const paging = parseLimitOffset(req, 20, 50);
  if (paging.error) {
    return res.status(400).json({ success: false, message: paging.error });
  }

  try {
    const genreParam = genre ? `&genre=${encodeURIComponent(genre)}` : '';
    const timeParam = req.query.time ? `&time=${encodeURIComponent(String(req.query.time))}` : '&time=week';
    const { data, cache } = await audiusRequest(
      `/v1/tracks/trending?limit=${paging.limit}&offset=${paging.offset}${genreParam}${timeParam}`,
      { ttlMs: 10 * 60 * 1000 }
    );
    const tracks = (Array.isArray(data?.data) ? data.data : []).map(normalizeTrack).filter(Boolean);
    logAudiusRequest({ req, status: 200, durationMs: Date.now() - start, cache });
    return res.json({ success: true, count: tracks.length, tracks });
  } catch (err) {
    const status = err.status || 502;
    logAudiusRequest({ req, status, durationMs: Date.now() - start, level: 'error', error: err.message });
    return res.status(status).json({ success: false, message: err.message || 'Trending fetch failed' });
  }
});

// GET /api/audius/tracks/:id
app.get('/api/audius/tracks/:id', audiusRateLimit, async (req, res) => {
  const start = Date.now();
  const { id } = req.params;
  if (!validateIdParam(id)) {
    return res.status(400).json({ success: false, message: 'Invalid track ID' });
  }
  try {
    const { data, cache } = await audiusRequest(`/v1/tracks/${encodeURIComponent(id)}`, { ttlMs: 30 * 60 * 1000 });
    const track = normalizeTrack(data?.data);
    if (!track) return res.status(404).json({ success: false, message: 'Track not found' });
    logAudiusRequest({ req, status: 200, durationMs: Date.now() - start, cache });
    return res.json({ success: true, track });
  } catch (err) {
    const status = err.status || 502;
    logAudiusRequest({ req, status, durationMs: Date.now() - start, level: 'error', error: err.message });
    return res.status(status).json({ success: false, message: err.message || 'Track lookup failed' });
  }
});

// GET /api/audius/tracks/:id/stream (proxies audio stream with Range support)
app.get('/api/audius/tracks/:id/stream', audiusRateLimit, async (req, res) => {
  const start = Date.now();
  const { id } = req.params;
  if (!validateIdParam(id)) {
    return res.status(400).json({ success: false, message: 'Invalid track ID' });
  }
  try {
    const nodes = await getDiscoveryNodes();
    const apiKey = process.env.AUDIUS_API_KEY;
    const headers = {};
    if (req.headers.range) headers.Range = req.headers.range;
    if (apiKey) headers['x-api-key'] = apiKey;

    let upstream = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const base = nextNode(nodes);
      const streamUrl = `${base}/v1/tracks/${encodeURIComponent(id)}/stream?app_name=${encodeURIComponent(APP_NAME)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const resp = await fetch(streamUrl, { headers, redirect: 'follow', signal: controller.signal });
        clearTimeout(timer);
        if (resp.ok || resp.status === 206) {
          upstream = resp;
          break;
        }
      } catch (e) {
        clearTimeout(timer);
      }
    }

    if (!upstream || !upstream.body) {
      logAudiusRequest({ req, status: 502, durationMs: Date.now() - start, level: 'error', error: 'Stream unavailable' });
      return res.status(502).json({ success: false, message: 'Audio stream unavailable' });
    }

    res.status(upstream.status);
    ['content-type', 'content-length', 'content-range', 'accept-ranges'].forEach((h) => {
      const val = upstream.headers.get(h);
      if (val) res.setHeader(h, val);
    });
    res.setHeader('Cache-Control', 'no-store');

    logAudiusRequest({ req, status: upstream.status, durationMs: Date.now() - start, cache: 'none' });
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (err) {
    const status = err.status || 502;
    logAudiusRequest({ req, status, durationMs: Date.now() - start, level: 'error', error: err.message });
    if (!res.headersSent) {
      return res.status(status).json({ success: false, message: 'Stream error' });
    }
  }
});

// GET /api/audius/artists/:id and /api/audius/artists/:id/tracks
app.get('/api/audius/artists/:id', audiusRateLimit, async (req, res) => {
  const start = Date.now();
  const { id } = req.params;
  if (!validateIdParam(id)) return res.status(400).json({ success: false, message: 'Invalid artist ID' });
  try {
    const { data, cache } = await audiusRequest(`/v1/users/${encodeURIComponent(id)}`, { ttlMs: 30 * 60 * 1000 });
    const artist = normalizeArtist(data?.data);
    if (!artist) return res.status(404).json({ success: false, message: 'Artist not found' });
    logAudiusRequest({ req, status: 200, durationMs: Date.now() - start, cache });
    return res.json({ success: true, artist });
  } catch (err) {
    const status = err.status || 502;
    logAudiusRequest({ req, status, durationMs: Date.now() - start, level: 'error', error: err.message });
    return res.status(status).json({ success: false, message: err.message });
  }
});

app.get('/api/audius/artists/:id/tracks', audiusRateLimit, async (req, res) => {
  const start = Date.now();
  const { id } = req.params;
  if (!validateIdParam(id)) return res.status(400).json({ success: false, message: 'Invalid artist ID' });
  const paging = parseLimitOffset(req, 20, 50);
  if (paging.error) return res.status(400).json({ success: false, message: paging.error });
  try {
    const { data, cache } = await audiusRequest(
      `/v1/users/${encodeURIComponent(id)}/tracks?limit=${paging.limit}&offset=${paging.offset}`,
      { ttlMs: 15 * 60 * 1000 }
    );
    const tracks = (Array.isArray(data?.data) ? data.data : []).map(normalizeTrack).filter(Boolean);
    logAudiusRequest({ req, status: 200, durationMs: Date.now() - start, cache });
    return res.json({ success: true, count: tracks.length, tracks });
  } catch (err) {
    const status = err.status || 502;
    logAudiusRequest({ req, status, durationMs: Date.now() - start, level: 'error', error: err.message });
    return res.status(status).json({ success: false, message: err.message });
  }
});

// GET /api/audius/playlists/trending and /api/audius/playlists/:id
app.get('/api/audius/playlists/trending', audiusRateLimit, async (req, res) => {
  const start = Date.now();
  const paging = parseLimitOffset(req, 12, 30);
  if (paging.error) return res.status(400).json({ success: false, message: paging.error });
  try {
    const { data, cache } = await audiusRequest(
      `/v1/playlists/trending?limit=${paging.limit}&offset=${paging.offset}`,
      { ttlMs: 15 * 60 * 1000 }
    );
    const playlists = (Array.isArray(data?.data) ? data.data : []).map(normalizePlaylist).filter(Boolean);
    logAudiusRequest({ req, status: 200, durationMs: Date.now() - start, cache });
    return res.json({ success: true, count: playlists.length, playlists });
  } catch (err) {
    const status = err.status || 502;
    logAudiusRequest({ req, status, durationMs: Date.now() - start, level: 'error', error: err.message });
    return res.status(status).json({ success: false, message: err.message });
  }
});

app.get('/api/audius/playlists/:id', audiusRateLimit, async (req, res) => {
  const start = Date.now();
  const { id } = req.params;
  if (!validateIdParam(id)) return res.status(400).json({ success: false, message: 'Invalid playlist ID' });
  try {
    const { data, cache } = await audiusRequest(`/v1/playlists/${encodeURIComponent(id)}`, { ttlMs: 15 * 60 * 1000 });
    const raw = Array.isArray(data?.data) ? data.data[0] : data?.data;
    const playlist = normalizePlaylist(raw);
    if (!playlist) return res.status(404).json({ success: false, message: 'Playlist not found' });
    logAudiusRequest({ req, status: 200, durationMs: Date.now() - start, cache });
    return res.json({ success: true, playlist });
  } catch (err) {
    const status = err.status || 502;
    logAudiusRequest({ req, status, durationMs: Date.now() - start, level: 'error', error: err.message });
    return res.status(status).json({ success: false, message: err.message });
  }
});

// GET /api/tracks: public route so guests can browse and play songs
app.get('/api/tracks', async (req, res) => {
  try {
    const tracks = await getAllTracks();
    res.json({ success: true, count: tracks.length, tracks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/user/data: fetch authenticated user's synced likes, playlists, history, settings
app.get('/api/user/data', requireClerkAuth, async (req, res) => {
  try {
    let doc = await UserData.findOne({ clerkUserId: req.clerkUserId }).lean();
    if (!doc) {
      doc = await UserData.create({ clerkUserId: req.clerkUserId });
      doc = doc.toObject();
    }
    return res.json({ success: true, data: doc });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Merge helper for playlists: keep most recent change per playlist & respect newer list updates
function mergePlaylists(serverList = [], clientList = [], serverTs = 0, clientTs = 0) {
  if (clientTs > serverTs) return clientList;
  if (serverTs > clientTs) {
    // Keep server list order/deletions, but update any individual playlist whose updatedAt is newer on client
    const clientById = new Map(clientList.map((p) => [p.id, p]));
    return serverList.map((sp) => {
      const cp = clientById.get(sp.id);
      if (cp && (cp.updatedAt || 0) > (sp.updatedAt || 0)) return cp;
      return sp;
    });
  }
  return serverList;
}

// Per-user sync lock to prevent concurrent Mongoose VersionError races
const userSyncLocks = new Map();
function withUserSyncLock(clerkUserId, fn) {
  const prev = userSyncLocks.get(clerkUserId) || Promise.resolve();
  const next = prev.then(fn, fn);
  userSyncLocks.set(clerkUserId, next.catch(() => {}));
  return next;
}

// PUT /api/user/sync: sync user data against Clerk user ID (most recent change wins)
app.put('/api/user/sync', requireClerkAuth, async (req, res) => {
  try {
    const result = await withUserSyncLock(req.clerkUserId, async () => {
      let doc = await UserData.findOne({ clerkUserId: req.clerkUserId }).lean();
      if (!doc) {
        const created = await UserData.findOneAndUpdate(
          { clerkUserId: req.clerkUserId },
          { $setOnInsert: { clerkUserId: req.clerkUserId } },
          { returnDocument: 'after', upsert: true }
        ).lean();
        doc = created;
      }

      const body = req.body || {};
      const updates = {};

      if (Array.isArray(body.liked)) {
        const clientTs = Number(body.likedUpdatedAt) || 0;
        if (clientTs >= (doc.likedUpdatedAt || 0)) {
          updates.liked = body.liked;
          updates.likedUpdatedAt = clientTs;
        }
      }

      if (Array.isArray(body.playlists)) {
        const clientTs = Number(body.playlistsUpdatedAt) || 0;
        updates.playlists = mergePlaylists(doc.playlists, body.playlists, doc.playlistsUpdatedAt || 0, clientTs);
        updates.playlistsUpdatedAt = Math.max(doc.playlistsUpdatedAt || 0, clientTs);
      }

      if (Array.isArray(body.recentlyPlayed)) {
        const clientTs = Number(body.recentlyPlayedUpdatedAt) || 0;
        if (clientTs >= (doc.recentlyPlayedUpdatedAt || 0)) {
          updates.recentlyPlayed = body.recentlyPlayed.slice(0, 30);
          updates.recentlyPlayedUpdatedAt = clientTs;
        }
      }

      if (Array.isArray(body.savedIds)) {
        const clientTs = Number(body.savedIdsUpdatedAt) || 0;
        if (clientTs >= (doc.savedIdsUpdatedAt || 0)) {
          updates.savedIds = body.savedIds;
          updates.savedIdsUpdatedAt = clientTs;
        }
      }

      if (body.lastPlayback && typeof body.lastPlayback === 'object') {
        const clientTs = Number(body.lastPlayback.updatedAt) || 0;
        const serverTs = Number(doc.lastPlayback?.updatedAt) || 0;
        if (clientTs >= serverTs) {
          updates.lastPlayback = body.lastPlayback;
        }
      }

      if (body.settings && typeof body.settings === 'object') {
        const clientTs = Number(body.settings.updatedAt) || 0;
        const serverTs = Number(doc.settings?.updatedAt) || 0;
        if (clientTs >= serverTs) {
          updates.settings = body.settings;
        }
      }

      if (Object.keys(updates).length === 0) {
        return doc;
      }

      const updatedDoc = await UserData.findOneAndUpdate(
        { clerkUserId: req.clerkUserId },
        { $set: updates },
        { returnDocument: 'after', upsert: true }
      ).lean();
      return updatedDoc;
    });

    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/user/account: delete user's data, uploads, stats, and Clerk account
app.delete('/api/user/account', requireClerkAuth, async (req, res) => {
  try {
    const uid = req.clerkUserId;
    await deleteAllUserData(uid);
    try {
      await clerkClient.users.deleteUser(uid);
    } catch (cErr) {
      console.warn('Clerk user deletion note:', cErr.message);
    }
    return res.json({ success: true, message: 'Account and all associated data deleted' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/upload: requires sign-in, uploads audio to Cloudinary and MongoDB
app.post(['/api/upload', '/upload'], requireClerkAuth, upload.single('music_file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file was uploaded' });
    }

    console.log('Successfully uploaded to Cloudinary:', req.file.filename);

    const category = (req.body.category || 'Bollywood').trim();
    const cover = (req.body.cover || '').trim();
    const { userName, userEmail } = await getVerifiedClerkUserInfo(req.clerkUserId);

    // Save song metadata to MongoDB Atlas (musicfiles collection)
    const musicFile = new Mongo({
      public_id: req.file.filename,
      OriginalName: req.file.originalname,
      category: category,
      cover: cover,
      ownerClerkId: req.clerkUserId,
      uploadedByName: userName,
      uploadedByEmail: userEmail,
      format: req.file.format || path.extname(req.file.originalname).slice(1) || 'mp3',
      url: req.file.path,
      bytes: req.file.size,
      duration: req.file.duration || null,
      created_at: new Date()
    });

    await musicFile.save();
    console.log('Successfully saved to MongoDB:', req.file.originalname, 'by:', userName, userEmail);

    // Format clean response using cleanSongName
    const cleanId = req.file.filename.split('/').pop();
    const { title, artist } = cleanSongName(req.file.originalname);

    // Store separate upload activity log with user's name and email (Gmail ID)
    try {
      await MusicActivityLog.create({
        action: 'upload',
        clerkUserId: req.clerkUserId,
        userName,
        userEmail,
        trackId: 'c_' + cleanId,
        publicId: req.file.filename,
        songTitle: title,
        originalName: req.file.originalname,
        category
      });
    } catch (logErr) {
      console.warn('Upload activity log error:', logErr.message);
    }

    const trackData = {
      id: 'c_' + cleanId,
      public_id: req.file.filename,
      clean_id: cleanId,
      title: title,
      originalname: req.file.originalname,
      artist: artist,
      category: category,
      tag: category,
      url: req.file.path,
      cover: cover,
      ownerClerkId: req.clerkUserId,
      format: musicFile.format,
      bytes: req.file.size,
      duration: req.file.duration,
      created_at: musicFile.created_at,
      kind: 'cloud'
    };

    return res.json({ success: true, track: trackData });
  } catch (err) {
    console.error('Upload error in Cloudinary / MongoDB:', err);
    return res.status(500).json({ success: false, message: err.message || 'Upload failed' });
  }
});

// Delete route: requires sign-in, checks ownership, deletes from Cloudinary AND MongoDB, logs user info
async function deleteTrack(req, res) {
  const publicId = req.params.id;
  const idd = publicId.startsWith('music_uploads/') ? publicId : `music_uploads/${publicId}`;
  const cleanId = publicId.split('/').pop();

  let existing = null;
  try {
    existing = await Mongo.findOne({
      $or: [{ public_id: idd }, { public_id: publicId }, { public_id: cleanId }]
    }).lean();
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Track not found' });
    }
    if (!existing.ownerClerkId || existing.ownerClerkId !== req.clerkUserId) {
      return res.status(403).json({ success: false, message: 'You can only delete your own uploads' });
    }
  } catch (lookupErr) {
    console.warn('Track ownership check warning:', lookupErr.message);
    return res.status(500).json({ success: false, message: 'Could not verify track ownership' });
  }

  console.log('Deleting track from Cloudinary & MongoDB:', idd);

  // 1. Delete from Cloudinary (try video first for auto audio, then raw)
  try {
    let result = await cloudinary.uploader.destroy(idd, { resource_type: 'video' });
    if (result.result !== 'ok') {
      result = await cloudinary.uploader.destroy(idd, { resource_type: 'raw' });
    }
    console.log('Cloudinary destroy result:', result);
  } catch (cErr) {
    console.warn('Cloudinary destroy warning:', cErr.message);
  }

  // 2. Delete from MongoDB
  try {
    const mongoResult = await Mongo.deleteOne({
      $or: [
        { public_id: idd },
        { public_id: publicId },
        { public_id: cleanId }
      ]
    });
    console.log('MongoDB delete result:', mongoResult);
  } catch (mErr) {
    console.error('MongoDB delete error:', mErr.message);
  }

  // 3. Store separate delete activity log with user's name and email (Gmail ID)
  try {
    const { userName, userEmail } = await getVerifiedClerkUserInfo(req.clerkUserId);
    const { title } = cleanSongName(existing?.OriginalName || cleanId);
    await MusicActivityLog.create({
      action: 'delete',
      clerkUserId: req.clerkUserId,
      userName,
      userEmail,
      trackId: 'c_' + cleanId,
      publicId: existing?.public_id || idd,
      songTitle: title,
      originalName: existing?.OriginalName || '',
      category: existing?.category || ''
    });
  } catch (logErr) {
    console.warn('Delete activity log error:', logErr.message);
  }

  return res.json({ success: true, message: 'Track deleted from Cloudinary and MongoDB' });
}

app.delete('/api/tracks/:id', requireClerkAuth, deleteTrack);
app.post(['/api/delete/:id', '/api/tracks/:id/delete'], requireClerkAuth, deleteTrack);

// Global JSON error handler (catches Multer / Cloudinary / async errors cleanly)
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  const status = err.status || err.statusCode || 500;
  return res.status(status).json({
    success: false,
    message: err.message || 'Internal server error',
  });
});

app.listen(PORT, () => {
  console.log(`Music Player Backend API running at http://localhost:${PORT}`);
});
