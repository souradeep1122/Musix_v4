import React, { useRef, useEffect, useState } from 'react';
import CoverImage from './CoverImage';
import Icon from './Icon';
import { LYRICS } from '../constants';
import { formatTime, getCoverImg } from '../utils/cleaner';

export default function NowPlaying({
  isOpen,
  track,
  tracksMap,
  queue,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeat,
  isLiked,
  volume,
  audioBuffer,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onOpenOptions,
  onPlayTrack,
  onChangeVolume,
  sleepTimerMode = 'off',
  sleepTimerRemaining = 0,
  onOpenSleepTimer,
  eqPresetLabel = 'Flat',
  onOpenEq,
  playbackSpeed = 1,
  onOpenSpeed
}) {
  const [activeTab, setActiveTab] = useState('');
  const canvasRef = useRef(null);
  const isDraggingRef = useRef(false);
  const lyricsContainerRef = useRef(null);

  // Generate waveform peaks
  const peaksRef = useRef({});
  const getPeaks = (id, buffer, numBars = 70) => {
    if (peaksRef.current[id]) return peaksRef.current[id];
    const out = new Float32Array(numBars);
    if (!buffer) {
      for (let i = 0; i < numBars; i++) {
        out[i] = 0.2 + Math.pow(Math.sin(i * 0.25), 2) * 0.6;
      }
      return (peaksRef.current[id] = out);
    }
    const channelData = buffer.getChannelData(0);
    const step = Math.floor(channelData.length / numBars);
    for (let i = 0; i < numBars; i++) {
      let max = 0;
      for (let j = 0; j < step; j += 4) {
        const val = Math.abs(channelData[i * step + j] || 0);
        if (val > max) max = val;
      }
      out[i] = Math.min(1, max * 1.4);
    }
    return (peaksRef.current[id] = out);
  };

  // Render waveform on canvas
  useEffect(() => {
    if (!isOpen || !track || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.offsetWidth;
    const height = canvas.offsetHeight;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const peaks = getPeaks(track.id, audioBuffer);
    const n = peaks.length;
    const gap = 2.5;
    const barWidth = (width - (n - 1) * gap) / n;
    const progress = duration > 0 ? currentTime / duration : 0;

    ctx.clearRect(0, 0, width, height);

    const styles = getComputedStyle(document.documentElement);
    const playedColor = styles.getPropertyValue('--color-primary').trim() || '#1C1917';
    const remainingColor = styles.getPropertyValue('--color-border-strong').trim() || '#857C6F';
    const playheadColor = styles.getPropertyValue('--color-secondary').trim() || '#FF8FC7';

    for (let i = 0; i < n; i++) {
      const barHeight = Math.max(4, peaks[i] * (height - 8));
      const x = i * (barWidth + gap);
      const y = (height - barHeight) / 2;
      ctx.fillStyle = i / n <= progress ? playedColor : remainingColor;

      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, barWidth, barHeight, 2);
      } else {
        ctx.rect(x, y, barWidth, barHeight);
      }
      ctx.fill();
    }

    if (duration > 0) {
      const playheadX = Math.max(1, Math.min(width - 1, progress * width));
      ctx.fillStyle = playheadColor;
      ctx.fillRect(playheadX - 1, 2, 2, height - 4);
    }
  }, [isOpen, track, currentTime, duration, audioBuffer]);

  // Handle waveform scrubbing
  const handlePointerDown = (e) => {
    isDraggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) { }
    seekFromPointer(e);
  };

  const handlePointerMove = (e) => {
    if (isDraggingRef.current) {
      seekFromPointer(e);
    }
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  const seekFromPointer = (e) => {
    if (!canvasRef.current || duration <= 0) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  if (!track) return null;

  const bgCoverUrl = getCoverImg(track);
  const lyricsList = LYRICS[track.category || track.tag] || LYRICS['Bollywood'];
  const activeLyricIndex = lyricsList && duration > 0
    ? Math.min(lyricsList.length - 1, Math.floor((currentTime / duration) * lyricsList.length))
    : -1;

  return (
    <section className={`np ${isOpen ? 'open' : ''}`} aria-label="Now playing">
      <div
        className="npbg"
        style={{ backgroundImage: `url('${bgCoverUrl}')` }}
      />

      <div className="npin">
        {/* Header */}
        <div className="nph">
          <button
            type="button"
            className="ib"
            onClick={onClose}
            aria-label="Close"
          >
            <Icon name="back" />
          </button>
          <span>Now Playing</span>
          <button
            type="button"
            className="ib"
            onClick={() => onOpenOptions(track.id)}
            aria-label="More"
          >
            <Icon name="dots" />
          </button>
        </div>

        {/* Big Album Art */}
        <CoverImage track={track} className="npc" />

        {/* Title, Artist, and Like Button */}
        <div className="nt">
          <div>
            <h3>{track.t || track.title}</h3>
            <small>
              {track.a || track.artist || 'Uploaded'} • {track.category || track.tag || 'Bollywood'}
            </small>
          </div>
          <button
            type="button"
            className={`hb ${isLiked ? 'on' : ''}`}
            onClick={() => onToggleLike(track.id)}
            aria-label={isLiked ? 'Unlike' : 'Like'}
          >
            <Icon name="heart" size={28} />
          </button>
        </div>

        {/* Waveform Scrubber */}
        <div className="wv">
          <span id="npCur">{formatTime(currentTime)}</span>
          <canvas
            id="wave"
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          />
          <span>{formatTime(duration)}</span>
        </div>

        {/* Controls */}
        <div className="ct">
          <button
            type="button"
            className={shuffle ? 'on' : ''}
            onClick={onToggleShuffle}
            aria-label="Shuffle"
          >
            <Icon name="shuf" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous"
          >
            <Icon name="prev" size={24} />
          </button>

          <button
            type="button"
            className="big"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            <Icon name={isPlaying ? 'pause' : 'play'} size={28} />
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next"
          >
            <Icon name="next" size={24} />
          </button>

          <button
            type="button"
            className={repeat > 0 ? 'on' : ''}
            onClick={onCycleRepeat}
            style={{ position: 'relative' }}
            aria-label="Repeat"
          >
            <Icon name="rep" />
            {repeat === 2 && (
              <small
                style={{
                  position: 'absolute',
                  fontSize: '10px',
                  fontWeight: 800,
                  top: '12px',
                  right: '12px'
                }}
              >
                1
              </small>
            )}
          </button>
        </div>

        {/* Tabs: Lyrics & Up Next */}
        <div className="tabs">
          <button
            type="button"
            className={activeTab === 'ly' ? 'on' : ''}
            onClick={() => setActiveTab(activeTab === 'ly' ? '' : 'ly')}
          >
            Lyrics ↓
          </button>
          <button
            type="button"
            className={activeTab === 'q' ? 'on' : ''}
            onClick={() => setActiveTab(activeTab === 'q' ? '' : 'q')}
          >
            Up next ({queue.length})
          </button>
        </div>

        {/* Panel Content */}
        {activeTab === 'ly' && (
          <div className="panel" ref={lyricsContainerRef}>
            {lyricsList && lyricsList.length > 0 ? (
              lyricsList.map((line, idx) => (
                <div
                  key={idx}
                  className={`ly ${idx === activeLyricIndex ? 'on' : ''}`}
                >
                  {line}
                </div>
              ))
            ) : (
              <p className="empty">No lyrics available for this song.</p>
            )}
          </div>
        )}

        {activeTab === 'q' && (
          <div className="panel">
            {queue.map((trackId) => {
              const qTrack = tracksMap[trackId];
              if (!qTrack) return null;
              const isQCurrent = qTrack.id === track.id;
              return (
                <div
                  key={qTrack.id}
                  className={`row ${isQCurrent ? 'cur' : ''}`}
                  onClick={() => onPlayTrack(qTrack.id)}
                  style={{ padding: '6px 8px' }}
                >
                  <CoverImage track={qTrack} />
                  <div className="tx">
                    <div className="tt">{qTrack.t || qTrack.title}</div>
                    <div className="sub">
                      {qTrack.a || qTrack.artist || 'Uploaded'} •{' '}
                      {qTrack.category || qTrack.tag || 'Bollywood'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Volume Slider */}
        <div className="vol">
          <span>🔈</span>
          <input
            type="range"
            id="vol"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
            aria-label="Volume"
          />
        </div>
      </div>
    </section>
  );
}

