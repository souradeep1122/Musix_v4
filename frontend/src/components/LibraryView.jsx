import React, { useState, useEffect, useMemo } from 'react';
import Icon from './Icon';
import TrackRow from './TrackRow';
import CoverImage from './CoverImage';
import { SEARCH_CATEGORIES } from '../constants';
import { formatTime, formatDurationSummary, getCoverImg } from '../utils/cleaner';

export default function LibraryView({
  tracks,
  tracksMap,
  likedSet,
  playlists = [],
  currentTrackId,
  isSignedIn = false,
  isAvailable,
  onOpenUpload,
  onPlayTrack,
  onOpenOptions,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onPlayPlaylist,
  onRemoveTrackFromPlaylist,
  onReorderPlaylistTrack,
  onToggleTrackInPlaylist,
  onSavePlaylistOffline
}) {
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createError, setCreateError] = useState('');

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  // Direct Song Picker state for adding songs to a playlist
  const [pickerPlaylistId, setPickerPlaylistId] = useState(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerCategory, setPickerCategory] = useState('All');

  const selectedPlaylist = playlists.find((p) => p.id === selectedPlaylistId) || null;
  const pickerPlaylist = playlists.find((p) => p.id === pickerPlaylistId) || null;

  useEffect(() => {
    if (!pickerPlaylistId) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPickerPlaylistId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pickerPlaylistId]);

  const pickerFilteredTracks = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return tracks.filter((t) => {
      if (pickerCategory && pickerCategory !== 'All') {
        const cat = ((t.category || t.tag) || '').toLowerCase();
        if (cat !== pickerCategory.toLowerCase()) return false;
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
  }, [tracks, pickerQuery, pickerCategory]);

  const openSongPicker = (plId) => {
    setPickerPlaylistId(plId);
    setPickerQuery('');
    setPickerCategory('All');
  };

  useEffect(() => {
    if (selectedPlaylistId && !selectedPlaylist) {
      setSelectedPlaylistId(null);
      setIsRenaming(false);
      setConfirmDeleteId(null);
    }
  }, [selectedPlaylistId, selectedPlaylist]);

  const allKnownTracks = useMemo(
    () => (tracksMap ? Object.values(tracksMap) : tracks),
    [tracksMap, tracks]
  );
  const offlineTracks = allKnownTracks.filter((t) => isAvailable(t));
  const likedTracks = allKnownTracks.filter((t) => likedSet.has(t.id));

  const offlineIds = offlineTracks.map((t) => t.id);
  const likedIds = likedTracks.map((t) => t.id);

  const getPlaylistMetrics = (pl) => {
    const validTracks = (pl.trackIds || [])
      .map((id) => tracksMap[id])
      .filter(Boolean);
    const totalSec = validTracks.reduce(
      (sum, t) => sum + (t.dur || t.duration || 180),
      0
    );
    return {
      validTracks,
      count: validTracks.length,
      durationFormatted: formatDurationSummary(totalSec)
    };
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    const res = onCreatePlaylist(createName);
    if (res && !res.ok) {
      setCreateError(res.error || 'Could not create playlist');
    } else {
      setCreateName('');
      setCreateError('');
      setShowCreateForm(false);
    }
  };

  const handleRenameSubmit = (e) => {
    e.preventDefault();
    if (!selectedPlaylist) return;
    const res = onRenamePlaylist(selectedPlaylist.id, renameValue);
    if (res && !res.ok) {
      setRenameError(res.error || 'Could not rename playlist');
    } else {
      setIsRenaming(false);
      setRenameError('');
    }
  };

  // PLAYLIST DETAIL VIEW
  if (selectedPlaylist) {
    const { validTracks, count, durationFormatted } = getPlaylistMetrics(selectedPlaylist);
    const validIds = validTracks.map((t) => t.id);

    return (
      <div>
        <div style={{ marginTop: 'var(--space-md)', marginBottom: 'var(--space-md)' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setSelectedPlaylistId(null);
              setIsRenaming(false);
              setConfirmDeleteId(null);
              setRenameError('');
            }}
          >
            <Icon name="back" size={18} /> Back to Library
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-lg)',
            marginBottom: 'var(--space-md)',
            flexWrap: 'wrap'
          }}
        >
          <div className="pl-thumb" style={{ width: '120px', height: '120px', borderRadius: 'var(--radius-md)' }}>
            {validTracks[0] ? (
              <img src={getCoverImg(validTracks[0])} alt={selectedPlaylist.name} />
            ) : (
              <Icon name="playlist" size={40} />
            )}
          </div>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <span className="eyebrow">Playlist</span>
            <h1 style={{ margin: '4px 0 6px', fontSize: 'clamp(1.75rem, 4vw, 2.5rem)', wordBreak: 'break-word' }}>
              {selectedPlaylist.name}
            </h1>
            <div className="eyebrow">
              {count} song{count === 1 ? '' : 's'} • {durationFormatted}
            </div>
          </div>
        </div>

        {/* Rename Form */}
        {isRenaming && (
          <form onSubmit={handleRenameSubmit} className="pl-form">
            <div className="pl-input-row">
              <input
                type="text"
                className="input"
                style={{ flex: 1 }}
                maxLength={40}
                value={renameValue}
                onChange={(e) => {
                  setRenameValue(e.target.value);
                  if (renameError) setRenameError('');
                }}
                placeholder="Playlist name..."
                autoFocus
                aria-label="Rename playlist"
              />
              <button type="submit" className="btn btn-primary">
                Save
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setIsRenaming(false);
                  setRenameError('');
                }}
              >
                Cancel
              </button>
            </div>
            <div className="pl-meta">
              <span>{renameValue.trim().length}/40 characters</span>
            </div>
            {renameError && <div className="pl-error">{renameError}</div>}
          </form>
        )}

        {/* Delete Confirmation */}
        {confirmDeleteId === selectedPlaylist.id && (
          <div className="pl-confirm" role="alert">
            <div style={{ fontSize: '0.9375rem', fontWeight: 600 }}>
              Delete "{selectedPlaylist.name}"? This cannot be undone.
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  onDeletePlaylist(selectedPlaylist.id);
                  setConfirmDeleteId(null);
                  setSelectedPlaylistId(null);
                }}
              >
                Confirm Delete
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmDeleteId(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Playlist Action Buttons */}
        <div className="pl-actions">
          <button
            type="button"
            className="btn btn-accent"
            disabled={count === 0}
            onClick={() => onPlayPlaylist(selectedPlaylist.id, false)}
          >
            <Icon name="play" size={18} /> Play
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={count === 0}
            onClick={() => onPlayPlaylist(selectedPlaylist.id, true)}
          >
            <Icon name="shuf" size={18} /> Shuffle
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => openSongPicker(selectedPlaylist.id)}
          >
            <Icon name="plus" size={16} /> Add songs
          </button>
          <button
            type="button"
            className={`btn ${validTracks.length > 0 && validTracks.every((t) => isAvailable(t)) ? 'btn-accent' : 'btn-secondary'}`}
            disabled={count === 0}
            onClick={() => onSavePlaylistOffline && onSavePlaylistOffline(selectedPlaylist.id)}
          >
            <Icon name={validTracks.length > 0 && validTracks.every((t) => isAvailable(t)) ? 'check' : 'dl'} size={16} />
            {validTracks.length > 0 && validTracks.every((t) => isAvailable(t)) ? 'Saved offline' : 'Save offline'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setIsRenaming(true);
              setRenameValue(selectedPlaylist.name);
              setRenameError('');
              setConfirmDeleteId(null);
            }}
          >
            <Icon name="edit" size={16} /> Rename
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              setConfirmDeleteId(selectedPlaylist.id);
              setIsRenaming(false);
            }}
          >
            <Icon name="trash" size={16} /> Delete
          </button>
        </div>

        {/* Playlist Songs */}
        {validTracks.length === 0 ? (
          <p className="empty">
            This playlist is empty. Open the ⋯ menu on any song and choose "Add to playlist".
          </p>
        ) : (
          <div className="list" style={{ gridTemplateColumns: '1fr' }}>
            {validTracks.map((track, idx) => {
              const isCurrent = track.id === currentTrackId;
              return (
                <div
                  key={`${track.id}_${idx}`}
                  className={`row ${isCurrent ? 'cur' : ''}`}
                  onClick={() => onPlayTrack(track.id, validIds)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onPlayTrack(track.id, validIds);
                    }
                  }}
                >
                  <CoverImage track={track} />
                  <div className="tx">
                    <span className={`rk r${idx + 1 <= 3 ? idx + 1 : 'other'}`}>
                      #{idx + 1}
                    </span>
                    <div className="tt">{track.t || track.title}</div>
                    <div className="sub">
                      {track.a || track.artist || 'Uploaded'}
                      <span className="cat-pill">
                        {track.category || track.tag || 'Bollywood'}
                      </span>
                    </div>
                  </div>

                  <div
                    className="pl-track-controls"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="pl-icon-btn"
                      disabled={idx === 0}
                      onClick={() => onReorderPlaylistTrack(selectedPlaylist.id, idx, idx - 1)}
                      aria-label="Move song up"
                      title="Move up"
                    >
                      <Icon name="arrowUp" size={16} />
                    </button>
                    <button
                      type="button"
                      className="pl-icon-btn"
                      disabled={idx === validTracks.length - 1}
                      onClick={() => onReorderPlaylistTrack(selectedPlaylist.id, idx, idx + 1)}
                      aria-label="Move song down"
                      title="Move down"
                    >
                      <Icon name="arrowDown" size={16} />
                    </button>
                    <button
                      type="button"
                      className="pl-icon-btn danger"
                      onClick={() => onRemoveTrackFromPlaylist(selectedPlaylist.id, track.id)}
                      aria-label="Remove from playlist"
                      title="Remove from playlist"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // MAIN LIBRARY VIEW
  return (
    <div>
      <div className="section-header" style={{ marginTop: 'var(--space-md)' }}>
        <div className="section-header-left">
          <span className="eyebrow">01  Upload</span>
          <h2>Add to your library</h2>
          <p className="section-desc">Upload MP3, WAV, M4A or other audio files to your library.</p>
        </div>
      </div>
      <button
        type="button"
        className="drop-card"
        style={{ width: '100%', textAlign: 'left', cursor: 'pointer', marginBottom: 'var(--space-lg)' }}
        onClick={onOpenUpload}
      >
        <div className="drop-card-title">Drop a song or choose a file</div>
        <div className="format-chips">
          <span className="chip">MP3</span>
          <span className="chip">WAV</span>
          <span className="chip">M4A</span>
          <span className="chip">OGG</span>
          <span className="chip">FLAC</span>
        </div>
        <span className="btn btn-accent">
          <Icon name="up" size={18} /> Choose file
        </span>
      </button>

      {/* USER-CREATED PLAYLISTS */}
      <div className="section-header" style={{ marginTop: 'var(--space-lg)' }}>
        <div className="section-header-left">
          <span className="eyebrow">02  Playlists</span>
          <h2>Your playlists ({playlists.length})</h2>
          <p className="section-desc">Organize tracks into custom collections.</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setShowCreateForm(!showCreateForm);
            setCreateError('');
            setCreateName('');
          }}
        >
          <Icon name="plus" size={16} /> New playlist
        </button>
      </div>

      {showCreateForm && (
        <form onSubmit={handleCreateSubmit} className="pl-form">
          <div className="pl-input-row">
            <input
              type="text"
              className="input"
              style={{ flex: 1 }}
              maxLength={40}
              value={createName}
              onChange={(e) => {
                setCreateName(e.target.value);
                if (createError) setCreateError('');
              }}
              placeholder="Enter playlist name (max 40 chars)..."
              autoFocus
              aria-label="Playlist name"
            />
            <button type="submit" className="btn btn-primary">
              Create
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setShowCreateForm(false);
                setCreateError('');
              }}
            >
              Cancel
            </button>
          </div>
          <div className="pl-meta">
            <span>{createName.trim().length}/40 characters</span>
          </div>
          {createError && <div className="pl-error">{createError}</div>}
        </form>
      )}

      {playlists.length === 0 ? (
        <p className="empty">
          No playlists yet. Tap "New playlist" to create one, or use the ⋯ menu on any song.
        </p>
      ) : (
        <div className="pl-grid">
          {playlists.map((pl) => {
            const { validTracks, count, durationFormatted } = getPlaylistMetrics(pl);
            return (
              <div
                key={pl.id}
                className="pl-card"
                onClick={() => setSelectedPlaylistId(pl.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedPlaylistId(pl.id);
                  }
                }}
              >
                <div className="pl-thumb">
                  {validTracks[0] ? (
                    <img src={getCoverImg(validTracks[0])} alt={pl.name} loading="lazy" />
                  ) : (
                    <Icon name="playlist" size={28} />
                  )}
                </div>

                <div style={{ minWidth: 0 }}>
                  <div className="tt" style={{ fontWeight: 600, fontSize: '1.0625rem' }}>{pl.name}</div>
                  <div className="eyebrow" style={{ marginTop: '4px' }}>
                    {count} song{count === 1 ? '' : 's'} • {durationFormatted}
                  </div>
                </div>

                <div
                  style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="btn btn-accent"
                    style={{ minHeight: '38px', padding: '0 14px', fontSize: '0.875rem' }}
                    onClick={() => onPlayPlaylist(pl.id, false)}
                    aria-label={`Play ${pl.name}`}
                  >
                    <Icon name="play" size={16} /> Play
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minHeight: '38px', padding: '0 12px', fontSize: '0.875rem' }}
                    onClick={() => onPlayPlaylist(pl.id, true)}
                    aria-label={`Shuffle play ${pl.name}`}
                    title="Shuffle play"
                  >
                    <Icon name="shuf" size={16} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minHeight: '38px', padding: '0 12px', fontSize: '0.875rem' }}
                    onClick={() => openSongPicker(pl.id)}
                    aria-label={`Add songs to ${pl.name}`}
                    title="Add songs"
                  >
                    <Icon name="plus" size={16} />
                  </button>
                  <button
                    type="button"
                    className={`btn ${validTracks.length > 0 && validTracks.every((t) => isAvailable(t)) ? 'btn-accent' : 'btn-secondary'}`}
                    style={{ minHeight: '38px', padding: '0 12px', fontSize: '0.875rem' }}
                    disabled={count === 0}
                    onClick={() => onSavePlaylistOffline && onSavePlaylistOffline(pl.id)}
                    aria-label={`Save ${pl.name} offline`}
                    title={validTracks.length > 0 && validTracks.every((t) => isAvailable(t)) ? 'Saved offline' : 'Save playlist offline'}
                  >
                    <Icon name={validTracks.length > 0 && validTracks.every((t) => isAvailable(t)) ? 'check' : 'dl'} size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AVAILABLE OFFLINE */}
      <div className="section-header">
        <div className="section-header-left">
          <span className="eyebrow">03  Offline</span>
          <h2>Available offline ({offlineTracks.length})</h2>
          <p className="section-desc">Saved on this device for playback without internet.</p>
        </div>
      </div>
      <div className="list">
        {offlineTracks.length > 0 ? (
          offlineTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              isCurrent={track.id === currentTrackId}
              isOfflineAvailable={true}
              onPlay={() => onPlayTrack(track.id, offlineIds)}
              onOpenOptions={onOpenOptions}
            />
          ))
        ) : (
          <p className="empty">
            Open the ⋯ menu on any song and choose Save for offline.
          </p>
        )}
      </div>

      {/* LIKED SONGS */}
      <div className="section-header">
        <div className="section-header-left">
          <span className="eyebrow">04  Liked</span>
          <h2>Liked songs ({likedTracks.length})</h2>
          <p className="section-desc">Tracks you marked with a heart.</p>
        </div>
      </div>
      <div className="list">
        {likedTracks.length > 0 ? (
          likedTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              isCurrent={track.id === currentTrackId}
              isOfflineAvailable={isAvailable(track)}
              onPlay={() => onPlayTrack(track.id, likedIds)}
              onOpenOptions={onOpenOptions}
            />
          ))
        ) : (
          <p className="empty">
            Songs you like with the heart appear here.
          </p>
        )}
      </div>

      {/* Direct Song Picker Sheet for Playlists */}
      {pickerPlaylist && (
        <div
          className="sheet open"
          onClick={() => setPickerPlaylistId(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Add songs to ${pickerPlaylist.name}`}
        >
          <div
            className="box"
            style={{ maxWidth: '640px', maxHeight: '84vh', display: 'flex', flexDirection: 'column' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-handle" />
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                marginBottom: '12px'
              }}
            >
              <div style={{ minWidth: 0 }}>
                <span className="eyebrow">Add songs</span>
                <h3 style={{ margin: '2px 0 0', fontSize: '1.125rem' }}>{pickerPlaylist.name}</h3>
              </div>
              <button
                type="button"
                className="ib"
                onClick={() => setPickerPlaylistId(null)}
                aria-label="Close song picker"
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              className="input"
              style={{ width: '100%', marginBottom: '10px', flexShrink: 0 }}
              placeholder="Search songs by title, artist, or category..."
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              aria-label="Search songs to add"
              autoFocus
            />

            <div className="chips" style={{ marginBottom: '10px', flexShrink: 0 }}>
              {SEARCH_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip ${cat === pickerCategory ? 'on' : ''}`}
                  aria-pressed={cat === pickerCategory}
                  onClick={() => setPickerCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="list" style={{ overflowY: 'auto', flex: 1 }}>
              {pickerFilteredTracks.length > 0 ? (
                pickerFilteredTracks.map((track) => {
                  const inPlaylist = (pickerPlaylist.trackIds || []).includes(track.id);
                  return (
                    <div
                      key={track.id}
                      className={`row ${inPlaylist ? 'cur' : ''}`}
                      onClick={() => onToggleTrackInPlaylist && onToggleTrackInPlaylist(pickerPlaylist.id, track.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onToggleTrackInPlaylist && onToggleTrackInPlaylist(pickerPlaylist.id, track.id);
                        }
                      }}
                    >
                      <CoverImage track={track} />
                      <div className="tx">
                        <div className="tt">{track.t || track.title}</div>
                        <div className="sub">
                          {track.a || track.artist || 'Uploaded'} •{' '}
                          {track.category || track.tag || 'Bollywood'}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`btn ${inPlaylist ? 'btn-accent' : 'btn-secondary'}`}
                        style={{ minHeight: '38px', padding: '0 14px', fontSize: '0.8125rem', flexShrink: 0 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTrackInPlaylist && onToggleTrackInPlaylist(pickerPlaylist.id, track.id);
                        }}
                      >
                        {inPlaylist ? '✓ Added' : '+ Add'}
                      </button>
                    </div>
                  );
                })
              ) : (
                <p className="empty">No songs match your filter.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
