import React from 'react';
import CoverImage from './CoverImage';
import Icon from './Icon';

export default function MiniPlayer({
  track,
  isPlaying,
  progressPercent,
  onTogglePlay,
  onOpenNowPlaying
}) {
  if (!track) return null;

  return (
    <div
      className="mini"
      onClick={onOpenNowPlaying}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenNowPlaying();
        }
      }}
    >
      <CoverImage track={track} />

      <div className="tx">
        <div className="tt">{track.t || track.title}</div>
        <div className="sub">
          {track.a || track.artist || 'Uploaded'} •{' '}
          <span style={{ color: 'var(--ac)' }}>
            {track.category || track.tag || 'Bollywood'}
          </span>
        </div>
      </div>

      <button
        type="button"
        className="pb"
        onClick={(e) => {
          e.stopPropagation();
          onTogglePlay();
        }}
        aria-label={isPlaying ? 'Pause' : 'Play'}
      >
        <Icon name={isPlaying ? 'pause' : 'play'} size={20} />
      </button>

      <div
        className="mf"
        style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
      />
    </div>
  );
}

