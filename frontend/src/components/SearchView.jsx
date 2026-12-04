import React, { useState, useMemo } from 'react';
import { SEARCH_CATEGORIES } from '../constants';
import TrackRow from './TrackRow';

export default function SearchView({
  tracks,
  currentTrackId,
  isAvailable,
  offline,
  queryOverride = '',
  onQueryChange,
  onPlayTrack,
  onOpenOptions
}) {
  const [localQuery, setLocalQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('All');
  const query = onQueryChange ? queryOverride : localQuery;
  const setQuery = onQueryChange || setLocalQuery;

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tracks.filter((t) => {
      if (offline && !isAvailable(t)) return false;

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
  }, [tracks, query, selectedTag, offline, isAvailable]);

  const trackIds = filteredTracks.map((t) => t.id);

  return (
    <div>
      <div className="section-header" style={{ marginTop: 'var(--space-md)' }}>
        <div className="section-header-left">
          <span className="eyebrow">01  Search</span>
          <h2>Find any track</h2>
          <p className="section-desc">Filter by title, artist, filename, or category.</p>
        </div>
        <span className="eyebrow">
          {filteredTracks.length} {filteredTracks.length === 1 ? 'result' : 'results'}
        </span>
      </div>

      <input
        type="text"
        className="input"
        style={{ width: '100%' }}
        placeholder="Search songs by title, artist, or category..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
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

      <div className="list">
        {filteredTracks.length > 0 ? (
          filteredTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              isCurrent={track.id === currentTrackId}
              isOfflineAvailable={isAvailable(track)}
              onPlay={() => onPlayTrack(track.id, trackIds)}
              onOpenOptions={onOpenOptions}
            />
          ))
        ) : (
          <p className="empty">
            No songs match your search. Try another term or select a different category.
          </p>
        )}
      </div>
    </div>
  );
}

