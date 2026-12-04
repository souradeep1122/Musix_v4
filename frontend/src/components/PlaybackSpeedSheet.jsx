import React from 'react';

const SPEED_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export default function PlaybackSpeedSheet({
  isOpen,
  speed,
  keepSpeed,
  onClose,
  onChangeSpeed,
  onToggleKeepSpeed
}) {
  if (!isOpen) return null;

  return (
    <div
      className="sheet open"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Playback speed"
    >
      <div
        className="box"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '14px'
          }}
        >
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
              Playback speed
            </h3>
            <div style={{ fontSize: '12.5px', color: 'var(--ac)', fontWeight: 600 }}>
              Current: {speed}x
            </div>
          </div>

          <button
            type="button"
            className="ib"
            onClick={onClose}
            aria-label="Close"
            style={{ width: '36px', height: '36px' }}
          >
            ✕
          </button>
        </div>

        {/* Speed Preset Chips */}
        <div
          className="chips"
          style={{
            flexWrap: 'wrap',
            margin: '0 0 14px 0',
            padding: 0,
            gap: '8px'
          }}
        >
          {SPEED_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`chip ${Math.abs(speed - preset) < 0.01 ? 'on' : ''}`}
              style={{ padding: '8px 14px', fontSize: '13.5px' }}
              onClick={() => onChangeSpeed(preset)}
            >
              {preset}x
            </button>
          ))}
        </div>

        {/* Fine Slider (0.5x to 2x) */}
        <div style={{ marginBottom: '16px' }}>
          <input
            type="range"
            min="0.5"
            max="2"
            step="0.05"
            value={speed}
            onChange={(e) => onChangeSpeed(parseFloat(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--ac)', cursor: 'pointer' }}
            aria-label="Playback speed slider"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--mu)', marginTop: '4px' }}>
            <span>0.5x</span>
            <span>1x (Normal)</span>
            <span>2x</span>
          </div>
        </div>

        {/* Keep Speed Toggle */}
        <div className="set" style={{ marginBottom: 0 }}>
          <div>
            <b>Keep speed when changing songs</b>
            <span>
              {keepSpeed
                ? 'Speed stays active across songs.'
                : 'Resets to 1x when switching to another song.'}
            </span>
          </div>
          <button
            type="button"
            className={`sw ${keepSpeed ? 'on' : ''}`}
            role="switch"
            aria-checked={keepSpeed}
            onClick={onToggleKeepSpeed}
            aria-label="Keep speed when changing songs"
          />
        </div>
      </div>
    </div>
  );
}
