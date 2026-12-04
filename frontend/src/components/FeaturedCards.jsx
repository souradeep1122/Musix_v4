import React from 'react';
import { FEATURED_CARDS } from '../constants';
import Icon from './Icon';

export default function FeaturedCards({
  tracks,
  offline,
  isAvailable,
  onPlayPlaylist,
  onLikeAll,
  onDownloadAll,
  onOpenUpload
}) {
  const getTagTracks = (tags) => {
    return tracks.filter((t) => {
      const match = tags.some((tag) =>
        tag.toLowerCase() === ((t.category || t.tag) || '').toLowerCase()
      );
      return match && (!offline || isAvailable(t));
    });
  };

  return (
    <div className="car">
      {FEATURED_CARDS.map((card, idx) => {
        const matchingTracks = getTagTracks(card.tags);
        const ids = matchingTracks.map((t) => t.id);
        const hasTracks = ids.length > 0;

        return (
          <div key={idx} className="fc">
            <div>
              <div className="fc-head">
                <span className="fc-tag">Featured</span>
                <span className="eyebrow">{matchingTracks.length} tracks</span>
              </div>
              <h3>{card.name}</h3>
              <p>{card.desc}</p>
              <div className="fa">
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={() => {
                    if (hasTracks) {
                      onPlayPlaylist(ids);
                    } else {
                      onOpenUpload();
                    }
                  }}
                  aria-label={hasTracks ? `Play ${card.name}` : `Upload to ${card.name}`}
                >
                  <Icon name={hasTracks ? 'play' : 'up'} size={18} />
                  {hasTracks ? 'Play' : 'Upload'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onLikeAll(ids)}
                  aria-label="Like all"
                  title="Like all"
                >
                  <Icon name="heart" size={18} />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onDownloadAll(ids)}
                  aria-label="Save all for offline"
                  title="Save offline"
                >
                  <Icon name="dl" size={18} />
                </button>
              </div>
            </div>
            <div className="art" aria-hidden="true">{card.emoji}</div>
          </div>
        );
      })}
    </div>
  );
}

