import { CATEGORY_COVERS, ALL_STOCK_COVERS } from '../constants';

export function hashStr(s) {
  if (!s) return 0;
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) & 0xffffffff;
  }
  return Math.abs(h);
}

export function cleanSongName(rawName) {
  if (!rawName) return { title: 'Untitled Track', artist: 'Uploaded' };
  let s = String(rawName);
  try { s = decodeURIComponent(s); } catch (e) {}

  s = s.replace(/&quot;/gi, '"')
       .replace(/&#39;/gi, "'")
       .replace(/&amp;/gi, '&')
       .replace(/&lt;/gi, '<')
       .replace(/&gt;/gi, '>');

  s = s.replace(/(\.(mp3|wav|ogg|m4a|flac|aac|opus|webm))+$/gi, '');
  s = s.replace(/[^\x20-\x7E]+/g, ' ');
  s = s.replace(/_+/g, ' ');

  // Remove bitrate/quality numbers like (320 kbps), (128 kbps), (256k), 320 Kbps, 128k, [256k]
  s = s.replace(/\s*[\(\[]?\s*\d+\s*(?:kbps|kbs|kb|k)\s*[\)\]]?/gi, '');

  // Remove trailing song ID numbers (e.g. - 26224, _26224) and track counters like (1)
  s = s.replace(/\s*-\s*\d{3,}\s*$/g, '');
  s = s.replace(/\s*[\(\[]\s*\d+\s*[\)\]]\s*$/g, '');

  // Remove clutter tags
  s = s.replace(/\s*[\(\[]?\s*(?:official\s*(?:music\s*)?video|music\s*video|official\s*audio|lyric(?:s|al)?\s*(?:video)?|lyrics|full\s*song|video\s*song|8d\s*audio|audio\s*song|total\s*lofi|soundtrack|single)\s*[\)\]]?/gi, '');
  s = s.replace(/\s*[\(\[]?\s*(?:slowed\s*(?:and|&|\+)?\s*reverb(?:ed)?|reverb(?:ed)?)\s*[\)\]]?/gi, '');
  s = s.replace(/\s{2,}/g, ' ').trim();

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

  const normA = artist.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const normT = title.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  if (normA && normT && (normA === normT || normT.startsWith(normA) || normA.startsWith(normT))) {
    title = artist;
    artist = 'Uploaded';
  }

  const fromMatch = title.match(/\s*[\(\[]\s*From\s+["']?([^"'\]\)]+)["']?\s*[\)\]]/i);
  if (fromMatch) {
    if (artist === 'Uploaded') artist = fromMatch[1].trim();
    title = title.replace(fromMatch[0], '').trim();
  }

  const fromMatchA = artist.match(/\s*[\(\[]\s*From\s+["']?([^"'\]\)]+)["']?\s*[\)\]]/i);
  if (fromMatchA) {
    artist = fromMatchA[1].trim();
  }

  // Check repeated duplicated title
  const words = title.split(' ');
  if (words.length >= 4 && words.length % 2 === 0) {
    const half = words.length / 2;
    const firstHalf = words.slice(0, half).join(' ');
    const secondHalf = words.slice(half).join(' ');
    if (firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
      title = firstHalf;
    }
  }

  title = title.replace(/\s*[\(\[]\s*[\)\]]/g, '');
  title = title.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '').trim();
  artist = artist.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '').trim();

  return { title: title || rawName, artist: artist || 'Uploaded' };
}

export function getCoverImg(track) {
  if (track && track.cover) return track.cover;
  const cat = ((track && (track.category || track.tag)) || '').toLowerCase();
  const list = CATEGORY_COVERS[cat] || ALL_STOCK_COVERS;
  const key = (track && (track.id || track.t || track.clean_id)) || 'track';
  const h = hashStr(key);
  return list[h % list.length];
}

export function formatTime(seconds) {
  const s = Math.max(0, seconds || 0);
  return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
}

export function formatDurationSummary(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatCount(value) {
  const n = Number(value) || 0;
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (n >= 1_000) {
    const k = n / 1_000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(n);
}

