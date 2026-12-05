import React, { useState, useEffect } from 'react';
import TrackRow from './TrackRow';

export default function TrackList({
  tracks,
  currentTrackId,
  isAvailable,
  onPlayTrack,
  onOpenOptions,
  showRanks = true,
  allowExpand = true,
  pageSize = 25,
  resetKey = '',
  hasMore = false,
  isLoadingMore = false,
  onViewMore
}) {
  const [visibleCount, setVisibleCount] = useState(pageSize);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [resetKey, pageSize]);

  if (!tracks || tracks.length === 0) {
    return <p className="empty">No songs to show in this view.</p>;
  }

  const trackIds = tracks.map((t) => t.id);
  const displayTracks = allowExpand ? tracks.slice(0, visibleCount) : tracks;
  const canShowMore = allowExpand && (visibleCount < tracks.length || hasMore);
  const canShowLess = allowExpand && visibleCount > pageSize && tracks.length > pageSize;

  const handleViewMore = () => {
    const nextCount = visibleCount + pageSize;
    setVisibleCount(nextCount);
    if (nextCount > tracks.length && hasMore && onViewMore && !isLoadingMore) {
      onViewMore();
    }
  };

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

      {(canShowMore || canShowLess) && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '10px',
            marginTop: '16px',
            flexWrap: 'wrap'
          }}
        >
          {canShowMore && (
            <button
              type="button"
              className="pl-btn-secondary"
              disabled={isLoadingMore}
              onClick={handleViewMore}
            >
              {isLoadingMore ? 'Loading more...' : 'View more'}
            </button>
          )}
          {canShowLess && (
            <button
              type="button"
              className="pl-btn-secondary"
              onClick={() => setVisibleCount(pageSize)}
            >
              Show less
            </button>
          )}
        </div>
      )}
    </>
  );
}

