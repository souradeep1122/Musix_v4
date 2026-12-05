import React from 'react';
import CoverImage from './CoverImage';
import Icon from './Icon';

export default function TrackRow({
  track,
  rank,
  isCurrent,
  isOfflineAvailable,
  onPlay,
  onOpenOptions
}) {
  const categoryText = track.category || track.tag || 'Bollywood';
  const paddedRank = rank ? String(rank).padStart(2, '0') : null;

  return (
    <div
      className={`track ${!paddedRank && !isCurrent ? 'no-rank' : ''} ${isCurrent ? 'is-playing' : ''}`}
      onClick={onPlay}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPlay();
        }
      }}
    >
      {(paddedRank || isCurrent) && (
        <span className="track-rank" aria-label={isCurrent ? 'Now playing' : `Track ${paddedRank}`}>
          {isCurrent ? <Icon name="eq" size={16} /> : paddedRank}
        </span>
      )}

      <CoverImage track={track} className="track-cover" />

      <div className="tx">
        <div className="tt">
          {track.t || track.title}
          {track.explicit && (
            <span
              className="kbd"
              title="Explicit"
              style={{ marginLeft: '6px', fontSize: '0.65rem', padding: '1px 5px', verticalAlign: 'middle' }}
            >
              E
            </span>
          )}
        </div>
        <div className="sub">
          {track.a || track.artist || 'Uploaded'}
          <span className="cat-pill">{categoryText}</span>
        </div>
      </div>

      <div>
        {isOfflineAvailable && (
          <span className="badge" title="Available offline">
            <Icon name="check" size={18} />
          </span>
        )}
      </div>

      <button
        type="button"
        className="dots"
        onClick={(e) => {
          e.stopPropagation();
          onOpenOptions(track.id);
        }}
        aria-label="More options"
      >
        <Icon name="dots" />
      </button>
    </div>
  );
}
