import React from 'react';
import Icon from './Icon';
import { EQ_BANDS, EQ_PRESETS } from '../constants';

export default function EqualizerSheet({
  isOpen,
  preset,
  bands,
  onClose,
  onSelectPreset,
  onChangeBand
}) {
  if (!isOpen) return null;

  const activePresetObj = EQ_PRESETS.find((p) => p.id === preset) || EQ_PRESETS[0];

  return (
    <div
      className="sheet open"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Equalizer"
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
            marginBottom: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ color: 'var(--ac)' }}>
              <Icon name="eq" size={22} />
            </span>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
                Equalizer
              </h3>
              <div style={{ fontSize: '12.5px', color: 'var(--ac)', fontWeight: 600 }}>
                Preset: {activePresetObj.label}
              </div>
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

        {/* Presets */}
        <div
          className="chips"
          style={{
            flexWrap: 'wrap',
            margin: '0 0 6px 0',
            padding: 0,
            gap: '6px'
          }}
        >
          {EQ_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`chip ${preset === p.id ? 'on' : ''}`}
              style={{ padding: '7px 14px', fontSize: '13px' }}
              onClick={() => onSelectPreset(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* 5-Band Sliders (-12 dB to +12 dB) */}
        <div className="eq-grid">
          {EQ_BANDS.map((band, idx) => {
            const val = bands[idx] ?? 0;
            const formatted = val > 0 ? `+${val} dB` : `${val} dB`;
            return (
              <div key={band.freq} className="eq-col">
                <span className="eq-db">{formatted}</span>
                <div className="eq-slider-wrap">
                  <input
                    type="range"
                    className="eq-slider"
                    min="-12"
                    max="12"
                    step="1"
                    value={val}
                    onChange={(e) => onChangeBand(idx, Number(e.target.value))}
                    aria-label={`${band.name} (${band.label})`}
                  />
                </div>
                <span className="eq-freq">{band.label}</span>
                <span className="eq-name">{band.name}</span>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px' }}>
          <span style={{ fontSize: '12px', color: 'var(--mu)' }}>
            Range: -12 dB to +12 dB • Saved automatically
          </span>
          <button
            type="button"
            className="pl-btn-secondary"
            style={{ padding: '8px 14px', fontSize: '12.5px' }}
            onClick={() => onSelectPreset('flat')}
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
