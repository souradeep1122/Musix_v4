import React from 'react';
import CoverImage from './CoverImage';

export default function AlbumCarousel({ tracks, onPlayTrack }) {
  if (!tracks || tracks.length === 0) {
    return (
      <p className="empty">
        No songs found in this category. Click the upload button to add your songs.
      </p>
    );
  }

  const trackIds = tracks.map((t) => t.id);

  return (
    <div className="car">
      {tracks.map((track) => (
        <button
          key={track.id}
          type="button"
          className="alb"
          onClick={() => onPlayTrack(track.id, trackIds)}
        >
          <CoverImage track={track} />
          <b>{track.t || track.title}</b>
          <small>{track.a || track.artist || 'Uploaded'}</small>
        </button>
      ))}
    </div>
  );
}

