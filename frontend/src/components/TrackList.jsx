import React, { useState } from 'react';
import TrackRow from './TrackRow';

export default function TrackList({
  tracks,
  currentTrackId,
  isAvailable,
  onPlayTrack,
  onOpenOptions,
  showRanks = true,
  allowExpand = true
}) {
  const [showAll, setShowAll] = useState(false);

  if (!tracks || tracks.length === 0) {
    return <p className="empty">No songs to show in this view.</p>;
  }

  const trackIds = tracks.map((t) => t.id);
  const displayTracks = (allowExpand && !showAll) ? tracks.slice(0, 20) : tracks;

  return (
    <>
      <div className="list">
        {displayTracks.map((track, idx) => (
          <TrackRow
            key={track.id}
            track={track}
            rank={showRanks ? idx + 1 : null}
            isCurrent={track.id === currentTrackId}
            isOfflineAvailable={isAvailable(track)}
            onPlay={() => onPlayTrack(track.id, trackIds)}
            onOpenOptions={onOpenOptions}
          />
        ))}
      </div>

      {allowExpand && tracks.length > 20 && (
        <button
          type="button"
          className="pl-btn-secondary"
          onClick={() => setShowAll(!showAll)}
          style={{
            margin: '16px auto 0',
            display: 'flex'
          }}
        >
          {showAll ? 'Show less' : `View all ${tracks.length} songs`}
        </button>
      )}
    </>
  );
}

