import React, { useState, useEffect } from 'react';
import CoverImage from './CoverImage';
import Icon from './Icon';

export default function TrackOptionsSheet({
  isOpen,
  track,
  isLiked,
  isSaved,
  isSignedIn = false,
  currentUserId = null,
  playlists = [],
  onClose,
  onPlayNext,
  onToggleLike,
  onSaveOffline,
  onRemoveOffline,
  onDownloadSong,
  onDelete,
  onToggleTrackInPlaylist,
  onCreatePlaylist
}) {
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const [newPlName, setNewPlName] = useState('');
  const [plError, setPlError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setShowPlaylistPicker(false);
      setNewPlName('');
      setPlError('');
    }
  }, [isOpen, track?.id]);

  if (!isOpen || !track) return null;

  const containingCount = playlists.filter((pl) =>
    pl.trackIds.includes(track.id)
  ).length;

  const handleCreateAndAdd = (e) => {
    e.preventDefault();
    if (!onCreatePlaylist) return;
    const res = onCreatePlaylist(newPlName, track.id);
    if (res && !res.ok) {
      setPlError(res.error || 'Could not create playlist');
    } else {
      setNewPlName('');
      setPlError('');
    }
  };

  return (
    <div
      className="sheet open"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="box"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="row" style={{ marginBottom: '10px' }}>
          <CoverImage track={track} />
          <div className="tx">
            <div className="tt">{track.t || track.title}</div>
            <div className="sub">
              {track.a || track.artist || 'Uploaded'} •{' '}
              {track.category || track.tag || 'Bollywood'}
            </div>
          </div>
        </div>

        {!showPlaylistPicker ? (
          <>
            <button
              type="button"
              className="it"
              onClick={() => {
                onPlayNext(track.id);
                onClose();
              }}
            >
              <Icon name="next2" /> Play next
            </button>

            <button
              type="button"
              className="it"
              onClick={() => setShowPlaylistPicker(true)}
            >
              <Icon name="playlist" />
              <span style={{ flex: 1, textAlign: 'left' }}>Add to playlist</span>
              {containingCount > 0 && (
                <span
                  className="cat-pill"
                  style={{ marginLeft: 0, fontSize: '11px' }}
                >
                  In {containingCount} playlist{containingCount === 1 ? '' : 's'}
                </span>
              )}
            </button>

            <button
              type="button"
              className="it"
              onClick={() => onToggleLike(track.id)}
            >
              <Icon name="heart" />{' '}
              {isLiked ? 'Remove from liked songs' : 'Add to liked songs'}
            </button>

            <button
              type="button"
              className="it"
              onClick={() => {
                onDownloadSong && onDownloadSong(track.id);
                onClose();
              }}
            >
              <Icon name="dl" /> Download song ({(track.format || 'mp3').toUpperCase()})
            </button>

            {isSaved ? (
              <button
                type="button"
                className="it"
                onClick={() => {
                  onRemoveOffline(track.id);
                  onClose();
                }}
              >
                <Icon name="trash" /> Remove offline copy
              </button>
            ) : (
              <button
                type="button"
                className="it"
                onClick={() => {
                  onSaveOffline(track.id);
                  onClose();
                }}
              >
                <Icon name="dl" /> Save for offline
              </button>
            )}

            {isSignedIn && track.ownerClerkId && track.ownerClerkId === currentUserId && (
              <button
                type="button"
                className="it"
                style={{ color: 'var(--red)' }}
                onClick={() => {
                  onDelete(track.id);
                  onClose();
                }}
              >
                <Icon name="trash" /> Delete song from Cloudinary &amp; MongoDB
              </button>
            )}
          </>
        ) : (
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                marginBottom: '12px',
                paddingBottom: '10px',
                borderBottom: '1px solid var(--p2)'
              }}
            >
              <button
                type="button"
                className="pl-icon-btn"
                onClick={() => {
                  setShowPlaylistPicker(false);
                  setPlError('');
                }}
                aria-label="Back to song menu"
              >
                <Icon name="back" size={18} />
              </button>
              <b style={{ fontSize: '15px', flex: 1 }}>Add to playlist</b>
              <span style={{ fontSize: '12px', color: 'var(--mu)' }}>
                {playlists.length} playlist{playlists.length === 1 ? '' : 's'}
              </span>
            </div>

            {playlists.length === 0 ? (
              <p className="empty" style={{ padding: '12px 4px' }}>
                No playlists yet. Create one below to add this song.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '6px', marginBottom: '14px' }}>
                {playlists.map((pl) => {
                  const contains = pl.trackIds.includes(track.id);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      className={`pl-picker-item ${contains ? 'in-pl' : ''}`}
                      onClick={() => onToggleTrackInPlaylist(pl.id, track.id)}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="tt" style={{ fontSize: '14.5px' }}>
                          {pl.name}
                        </div>
                        <div className="sub" style={{ fontSize: '12px' }}>
                          {pl.trackIds.length} song{pl.trackIds.length === 1 ? '' : 's'}
                        </div>
                      </div>
                      {contains ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            color: 'var(--ac)',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            flexShrink: 0
                          }}
                        >
                          <Icon name="check" size={18} /> Added
                        </span>
                      ) : (
                        <span
                          style={{
                            color: 'var(--mu)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            flexShrink: 0
                          }}
                        >
                          <Icon name="plus" size={18} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleCreateAndAdd} className="pl-form" style={{ marginBottom: 0 }}>
              <div className="pl-input-row">
                <input
                  type="text"
                  className="pl-input"
                  placeholder="New playlist name..."
                  maxLength={40}
                  value={newPlName}
                  onChange={(e) => {
                    setNewPlName(e.target.value);
                    if (plError) setPlError('');
                  }}
                  aria-label="New playlist name"
                />
                <button type="submit" className="pl-btn-primary">
                  Create &amp; Add
                </button>
              </div>
              {plError && <div className="pl-error">{plError}</div>}
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
