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
  return await handleJsonResponse(response, 'Failed to delete account');
}
