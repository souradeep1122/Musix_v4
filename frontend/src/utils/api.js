const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

function authHeaders(token, extra = {}) {
  const headers = { Accept: 'application/json', ...extra };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function handleJsonResponse(response, fallbackMsg) {
  if (!response.ok) {
    let msg = fallbackMsg;
    let code = null;
    try {
      const data = await response.json();
      if (data && data.message) msg = data.message;
      if (data && data.code) code = data.code;
    } catch (e) {
      try {
        const txt = await response.text();
        if (txt) msg = txt;
      } catch (e2) { }
    }
    const err = new Error(msg);
    err.status = response.status;
    err.code = code;
    throw err;
  }
  return await response.json();
}

export async function fetchTracksApi() {
  const url = `${API_BASE}/api/tracks`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json' }
  });
  const data = await handleJsonResponse(response, `Failed to fetch tracks: ${response.statusText}`);
  return data.tracks || [];
}

export async function uploadTrackApi(formData, token) {
  const url = `${API_BASE}/api/upload`;
  const response = await fetch(url, {
    method: 'POST',
    headers: authHeaders(token),
    body: formData
  });
  return await handleJsonResponse(response, 'Upload failed');
}

export async function deleteTrackApi(id, token) {
  const url = `${API_BASE}/api/tracks/${encodeURIComponent(id)}`;
  const response = await fetch(url, {
    method: 'DELETE',
    headers: authHeaders(token)
  });
  return await handleJsonResponse(response, 'Delete failed');
}

export async function fetchUserDataApi(token) {
  const url = `${API_BASE}/api/user/data`;
  const response = await fetch(url, {
    headers: authHeaders(token)
  });
  return await handleJsonResponse(response, 'Failed to fetch user data');
}

export async function syncUserDataApi(payload, token) {
  const url = `${API_BASE}/api/user/sync`;
  const response = await fetch(url, {
    method: 'PUT',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload)
  });
  return await handleJsonResponse(response, 'Failed to sync user data');
}

export async function deleteUserAccountApi(token) {
  const url = `${API_BASE}/api/user/account`;
  const response = await fetch(url, {
    method: 'DELETE',
    headers: authHeaders(token)
  });
  return await handleJsonResponse(response, 'Delete failed');
}

function resolveAudiusStreamUrls(track) {
  if (!track) return track;
  const fixUrl = (u) => (u && u.startsWith('/') && API_BASE ? `${API_BASE}${u}` : u);
  return {
    ...track,
    url: fixUrl(track.url),
    previewUrl: fixUrl(track.previewUrl)
  };
}

export async function searchAudiusApi({ q, type = 'track', limit = 20, offset = 0, signal } = {}) {
  const params = new URLSearchParams({
    q: String(q || ''),
    type,
    limit: String(limit),
    offset: String(offset)
  });
  const response = await fetch(`${API_BASE}/api/audius/search?${params.toString()}`, { signal });
  const data = await handleJsonResponse(response, 'Audius search failed');
  if (type === 'track' && Array.isArray(data.results)) {
    data.results = data.results.map(resolveAudiusStreamUrls);
  }
  return data;
}

export async function fetchAudiusTrendingApi({ genre = '', limit = 20, offset = 0, time = 'week', signal } = {}) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
    time
  });
  if (genre && genre !== 'All') params.set('genre', genre);
  const response = await fetch(`${API_BASE}/api/audius/trending?${params.toString()}`, { signal });
  const data = await handleJsonResponse(response, 'Failed to fetch Audius trending');
  if (Array.isArray(data.tracks)) {
    data.tracks = data.tracks.map(resolveAudiusStreamUrls);
  }
  return data;
}

export async function fetchAudiusArtistTracksApi(artistId, { limit = 20, offset = 0, signal } = {}) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  const response = await fetch(`${API_BASE}/api/audius/artists/${encodeURIComponent(artistId)}/tracks?${params.toString()}`, { signal });
  const data = await handleJsonResponse(response, 'Failed to fetch artist tracks');
  if (Array.isArray(data.tracks)) {
    data.tracks = data.tracks.map(resolveAudiusStreamUrls);
  }
  return data;
}
