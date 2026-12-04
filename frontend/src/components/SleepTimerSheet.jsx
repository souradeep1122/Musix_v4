import React from 'react';
import Icon from './Icon';
import { formatTime } from '../utils/cleaner';

const SLEEP_OPTIONS = [
  { id: 'off', label: 'Off', minutes: 0 },
  { id: '5', label: '5 minutes', minutes: 5 },
  { id: '15', label: '15 minutes', minutes: 15 },
  { id: '30', label: '30 minutes', minutes: 30 },
  { id: '45', label: '45 minutes', minutes: 45 },
  { id: '60', label: '60 minutes', minutes: 60 },
  { id: 'end_of_song', label: 'End of current song', minutes: null }
];

export default function SleepTimerSheet({
  isOpen,
  mode,
  selectedMinutes,
  remainingSeconds,
  songRemainingSeconds,
  onClose,
  onSelectTimer
}) {
  if (!isOpen) return null;

  const isActive = mode !== 'off';
  const activeText =
    mode === 'minutes'
      ? `${formatTime(remainingSeconds)} remaining`
      : mode === 'end_of_song'
      ? `Stops at end of current song (${formatTime(songRemainingSeconds)} left)`
      : 'Timer is off';

  return (
    <div
      className="sheet open"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Sleep timer"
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
            <span style={{ color: isActive ? 'var(--ac)' : 'var(--mu)' }}>
              <Icon name="moon" size={22} />
            </span>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
                Sleep timer
              </h3>
              <div style={{ fontSize: '12.5px', color: isActive ? 'var(--ac)' : 'var(--mu)', fontWeight: 600 }}>
                {activeText}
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

        <div style={{ display: 'grid', gap: '6px' }}>
          {SLEEP_OPTIONS.map((opt) => {
            const isSelected =
              (opt.id === 'off' && mode === 'off') ||
              (opt.id === 'end_of_song' && mode === 'end_of_song') ||
              (mode === 'minutes' && opt.minutes === selectedMinutes);

            return (
              <button
                key={opt.id}
                type="button"
                className={`pl-picker-item ${isSelected ? 'in-pl' : ''}`}
                onClick={() => {
                  onSelectTimer(opt.id === 'end_of_song' ? 'end_of_song' : opt.minutes);
                  onClose();
                }}
              >
                <span style={{ fontWeight: isSelected ? 700 : 600, fontSize: '14.5px' }}>
                  {opt.label}
                </span>
                {isSelected && (
                  <span style={{ color: 'var(--ac)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12.5px', fontWeight: 700 }}>
                    <Icon name="check" size={18} /> Active
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
