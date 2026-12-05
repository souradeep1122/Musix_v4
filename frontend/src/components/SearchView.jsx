import React, { useState, useMemo, useEffect } from 'react';
import { SEARCH_CATEGORIES } from '../constants';
import TrackRow from './TrackRow';
import { searchAudiusApi, fetchAudiusArtistTracksApi } from '../utils/api';
import { formatCount } from '../utils/cleaner';

export default function SearchView({
  tracks,
  currentTrackId,
  isAvailable,
  offline,
  isOnline = true,
  hideExplicit = false,
  queryOverride = '',
  onQueryChange,
  onPlayTrack,
  onOpenOptions,
  onRegisterExternalTracks
}) {
  const [localQuery, setLocalQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('All');
  const query = onQueryChange ? queryOverride : localQuery;
  const setQuery = onQueryChange || setLocalQuery;

  // Audius live search state (300ms debounce + AbortController cancellation)
  const [audiusSongs, setAudiusSongs] = useState([]);
  const [audiusArtists, setAudiusArtists] = useState([]);
  const [audiusLoading, setAudiusLoading] = useState(false);
  const [audiusError, setAudiusError] = useState('');
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [artistTracks, setArtistTracks] = useState([]);

  useEffect(() => {
    const q = query.trim();
    if (!q || offline || !isOnline) {
      setAudiusSongs([]);
      setAudiusArtists([]);
      setAudiusLoading(false);
      setAudiusError('');
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setAudiusLoading(true);
      setAudiusError('');
      try {
        const [songsRes, artistsRes] = await Promise.all([
          searchAudiusApi({ q, type: 'track', limit: 20, signal: controller.signal }),
          searchAudiusApi({ q, type: 'user', limit: 6, signal: controller.signal })
        ]);
        let songs = Array.isArray(songsRes?.results) ? songsRes.results : [];
        if (hideExplicit) songs = songs.filter((t) => !t.explicit);
        if (onRegisterExternalTracks && songs.length > 0) {
          onRegisterExternalTracks(songs);
        }
        setAudiusSongs(songs);
        setAudiusArtists(Array.isArray(artistsRes?.results) ? artistsRes.results : []);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setAudiusError(err.message || 'Could not search Audius catalog');
      } finally {
        if (!controller.signal.aborted) {
          setAudiusLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, offline, isOnline, hideExplicit, onRegisterExternalTracks]);

  const handleSelectArtist = async (artist) => {
    setSelectedArtist(artist);
    setArtistTracks([]);
    try {
      const res = await fetchAudiusArtistTracksApi(artist.id, { limit: 20 });
      let list = Array.isArray(res?.tracks) ? res.tracks : [];
      if (hideExplicit) list = list.filter((t) => !t.explicit);
      if (onRegisterExternalTracks && list.length > 0) onRegisterExternalTracks(list);
      setArtistTracks(list);
    } catch (err) {
      setAudiusError(err.message || 'Could not load artist tracks');
    }
  };

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tracks.filter((t) => {
      if (offline && !isAvailable(t)) return false;
      if (hideExplicit && t.explicit) return false;

      if (selectedTag && selectedTag !== 'All') {
        const cat = ((t.category || t.tag) || '').toLowerCase();
        if (cat !== selectedTag.toLowerCase()) return false;
      }

      if (!q) return true;
      const combined = (
        (t.t || t.title || '') +
        ' ' +
        (t.a || t.artist || '') +
        ' ' +
        (t.category || t.tag || '') +
        ' ' +
        (t.originalname || '')
      ).toLowerCase();

      return combined.includes(q);
    });
  }, [tracks, query, selectedTag, offline, isAvailable, hideExplicit]);

  const trackIds = filteredTracks.map((t) => t.id);
  const audiusTrackIds = audiusSongs.map((t) => t.id);

  return (
    <div>
      <div className="section-header" style={{ marginTop: 'var(--space-md)' }}>
        <div className="section-header-left">
          <span className="eyebrow">01  Search</span>
          <h2>Find any track</h2>
          <p className="section-desc">Search across your library and streaming catalog.</p>
        </div>
        <span className="eyebrow">
          {formatCount(filteredTracks.length + audiusSongs.length)} results
        </span>
      </div>

      <input
        type="text"
        className="input"
        style={{ width: '100%' }}
        placeholder="Search songs, artists, or categories..."
        value={query}
        onChange={(e) => {
          setSelectedArtist(null);
          setQuery(e.target.value);
        }}
        aria-label="Search"
      />

      <div className="chips" style={{ margin: '14px 0 20px' }}>
        {SEARCH_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`chip ${cat === selectedTag ? 'on' : ''}`}
            aria-pressed={cat === selectedTag}
            onClick={() => setSelectedTag(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {selectedArtist && (
        <div className="card" style={{ marginBottom: 'var(--space-lg)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {selectedArtist.avatarUrl && (
                <img
                  src={selectedArtist.avatarUrl}
                  alt={selectedArtist.name}
                  style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }}
                />
              )}
              <div>
                <span className="eyebrow">Artist</span>
                <h3 style={{ margin: 0 }}>{selectedArtist.name}</h3>
              </div>
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => setSelectedArtist(null)}>
              Back
            </button>
          </div>
          <div className="list">
            {artistTracks.length > 0 ? (
              artistTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  rank={idx + 1}
                  isCurrent={track.id === currentTrackId}
                  isOfflineAvailable={false}
                  onPlay={() => onPlayTrack(track.id, artistTracks.map((t) => t.id))}
                  onOpenOptions={onOpenOptions}
                />
              ))
            ) : (
              <p className="empty">Loading artist tracks...</p>
            )}
          </div>
        </div>
      )}

      {!selectedArtist && query.trim() && (
        <>
          {audiusArtists.length > 0 && (
            <div style={{ marginBottom: 'var(--space-lg)' }}>
              <span className="eyebrow" style={{ display: 'block', marginBottom: '8px' }}>Artists</span>
              <div className="chips">
                {audiusArtists.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    className="chip"
                    onClick={() => handleSelectArtist(art)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                  >
                    {art.avatarUrl && (
                      <img
                        src={art.avatarUrl}
                        alt=""
                        style={{ width: '20px', height: '20px', borderRadius: '50%', objectFit: 'cover' }}
                      />
                    )}
                    {art.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="section-header" style={{ marginTop: 'var(--space-sm)' }}>
            <div className="section-header-left">
              <span className="eyebrow">Catalog</span>
              <h3>Streaming results ({formatCount(audiusSongs.length)})</h3>
            </div>
          </div>
          {audiusLoading ? (
            <div style={{ marginBottom: 'var(--space-lg)' }}>
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton skeleton-row" />
              ))}
            </div>
          ) : audiusError ? (
            <p className="empty" style={{ marginBottom: 'var(--space-lg)' }}>{audiusError}</p>
          ) : audiusSongs.length > 0 ? (
            <div className="list" style={{ marginBottom: 'var(--space-lg)' }}>
              {audiusSongs.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  rank={idx + 1}
                  isCurrent={track.id === currentTrackId}
                  isOfflineAvailable={false}
                  onPlay={() => onPlayTrack(track.id, audiusTrackIds)}
                  onOpenOptions={onOpenOptions}
                />
              ))}
            </div>
          ) : (
            <p className="empty" style={{ marginBottom: 'var(--space-lg)' }}>
              No tracks matched "{query.trim()}".
            </p>
          )}
        </>
      )}

      <div className="section-header" style={{ marginTop: 'var(--space-sm)' }}>
        <div className="section-header-left">
          <span className="eyebrow">Your Library</span>
          <h3>Library matches ({filteredTracks.length})</h3>
        </div>
      </div>
      <div className="list">
        {filteredTracks.length > 0 ? (
          filteredTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              rank={idx + 1}
              isCurrent={track.id === currentTrackId}
              isOfflineAvailable={isAvailable(track)}
              onPlay={() => onPlayTrack(track.id, trackIds)}
              onOpenOptions={onOpenOptions}
            />
          ))
        ) : (
          <p className="empty">
            No library songs match your search. Try another term or select a different category.
          </p>
        )}
      </div>
    </div>
  );
}

