import React from 'react';
import { getCoverImg } from '../utils/cleaner';

export default function CoverImage({ track, className = '' }) {
  const url = getCoverImg(track);
  const title = (track && (track.t || track.title)) || 'Track';

  return (
    <div className={`cov ${className}`}>
      <img
        src={url}
        alt={title}
        loading="lazy"
        onError={(e) => {
          e.currentTarget.onerror = null;
          e.currentTarget.src = 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=500&q=80';
        }}
      />
    </div>
  );
}

