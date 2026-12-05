import React, { useState } from 'react';
import Icon from './Icon';
import { formatTime } from '../utils/cleaner';

const ACCENT_OPTIONS = [
  { id: 'pink', label: 'Pink', hex: '#FF8FC7' },
  { id: 'green', label: 'Green', hex: '#7CE8B5' },
  { id: 'blue', label: 'Blue', hex: '#7CC4FF' },
  { id: 'orange', label: 'Orange', hex: '#FFA96B' },
  { id: 'navy', label: 'Navy', hex: '#8FA8FF' }
];

export default function SettingsView({
  offline,
  theme,
  accentColor = 'pink',
  randomAccent = false,
  totalSaved,
  totalTracks,
  historyCount = 0,
  sleepTimerMode = 'off',
  sleepTimerRemaining = 0,
  eqPresetLabel = 'Flat',
  crossfadeSeconds = 0,
  playbackSpeed = 1,
  keepPlaybackSpeed = false,
  hideExplicit = false,
  isOnline = true,
  canInstall = false,
  isInstalled = false,
  clerkConfigured = false,
  isSignedIn = false,
  user = null,
  isSyncing = false,
  hasPendingSync = false,
  onToggleOffline,
  onToggleTheme,
  onToggleHideExplicit,
  onChangeAccentColor,
  onToggleRandomAccent,
  onOpenUpload,
  onClearOffline,
  onClearHistory,
  onOpenSleepTimer,
  onOpenEq,
  onChangeCrossfade,
  onOpenSpeed,
  onInstallApp,
  onOpenSignIn,
  onOpenSignUp,
  onOpenProfile,
  onSignOut,
  onSyncNow,
  onDeleteAccount,
  onOpenTour
}) {
  const isLight = theme === 'light';
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

  return (
    <div className="settings-wrap">
      <div className="section-header" style={{ marginTop: 'var(--space-md)' }}>
        <div className="section-header-left">
          <span className="eyebrow">01  Settings</span>
          <h2>Preferences &amp; Account</h2>
          <p className="section-desc">Manage your profile, playback tuning, offline storage, and theme.</p>
        </div>
      </div>

      <span className="eyebrow" style={{ display: 'block', marginBottom: '10px' }}>Account</span>
      {/* Account & Sync Section (Clerk) */}
      <div className="pl-form" style={{ marginBottom: 'var(--space-lg)' }}>
        {isSignedIn && user ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
              <div className="av" style={{ overflow: 'hidden', padding: 0 }}>
                {user.imageUrl ? (
                  <img
                    src={user.imageUrl}
                    alt={user.fullName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  '👤'
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: 'block', fontFamily: 'var(--font-display)', fontSize: '1.375rem', fontWeight: 700, lineHeight: 1.2 }}>
                  {user.fullName ? user.fullName.trim().split(/\s+/)[0] : 'Listener'}
                </b>
                <span style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', wordBreak: 'break-all' }}>
                  {user.email}
                </span>
              </div>
              <span
                className="cat-pill"
                style={{ marginLeft: 0 }}
              >
                {isSyncing ? 'Syncing...' : hasPendingSync ? 'Sync pending' : 'Synced'}
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button type="button" className="btn btn-primary" onClick={onOpenProfile}>
                Manage profile
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={isSyncing || !isOnline}
                onClick={onSyncNow}
              >
                {isSyncing ? 'Syncing...' : 'Sync now'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={onSignOut}>
                Sign out
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setConfirmDeleteAccount(true)}
              >
                Delete account
              </button>
            </div>

            {confirmDeleteAccount && (
              <div className="pl-confirm" style={{ marginTop: '12px', marginBottom: 0 }} role="alert">
                <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>
                  Delete your account and all likes, playlists, history, and uploads? This cannot be undone.
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      setConfirmDeleteAccount(false);
                      onDeleteAccount();
                    }}
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setConfirmDeleteAccount(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div>
            <b style={{ display: 'block', fontSize: '1rem', marginBottom: '4px' }}>
              Guest mode
            </b>
            <span style={{ display: 'block', fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginBottom: '12px' }}>
              {clerkConfigured
                ? 'Sign in to save likes, create playlists, download offline, upload music, and sync across devices.'
                : 'Add VITE_CLERK_PUBLISHABLE_KEY in frontend/.env and CLERK_SECRET_KEY in backend/.env to enable Clerk sign-in.'}
            </span>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={onOpenSignIn}>
                Sign in
              </button>
              <button type="button" className="btn btn-secondary" onClick={onOpenSignUp}>
                Create account
              </button>
            </div>
          </div>
        )}
      </div>

      <span className="eyebrow" style={{ display: 'block', margin: 'var(--space-lg) 0 10px' }}>App</span>

      {/* Install App (PWA) */}
      {(canInstall || !isInstalled) && (
        <button
          type="button"
          className="set"
          onClick={onInstallApp}
        >
          <img
            src="/icon.png"
            alt=""
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              objectFit: 'contain',
              background: '#FCFAF6',
              border: '1px solid var(--color-border-strong)',
              padding: '2px',
              flexShrink: 0
            }}
          />
          <div>
            <b>{isInstalled ? 'App installed' : 'Install notspotify app'}</b>
            <span>
              {canInstall
                ? 'Install on your phone or computer for instant offline access.'
                : 'Use your browser menu (Share → Add to Home Screen or Install) to install as an app.'}
            </span>
          </div>
          <Icon name="dl" />
        </button>
      )}

      {/* Network Status */}
      <div className="set">
        <div>
          <b>Connection status</b>
          <span>
            {isOnline
              ? 'Online — streaming & cloud uploads available.'
              : 'Offline — saved songs still play without internet.'}
          </span>
        </div>
        <span
          style={{
            fontWeight: 700,
            fontSize: '12.5px',
            color: isOnline ? 'var(--ac)' : 'var(--red)'
          }}
        >
          {isOnline ? 'Online' : 'Offline'}
        </span>
      </div>

      {/* Offline Mode Switch */}
      <div className="set">
        <div>
          <b>Offline mode</b>
          <span>Only show and play songs saved on this device.</span>
        </div>
        <button
          type="button"
          className={`sw ${offline ? 'on' : ''}`}
          role="switch"
          aria-checked={offline}
          onClick={onToggleOffline}
          aria-label="Offline mode"
        />
      </div>

      {/* Theme Switch */}
      <div className="set">
        <div>
          <b>Light theme</b>
          <span>Switch between dark and light themes.</span>
        </div>
        <button
          type="button"
          className={`sw ${isLight ? 'on' : ''}`}
          role="switch"
          aria-checked={isLight}
          onClick={onToggleTheme}
          aria-label="Light theme"
        />
      </div>

      {/* Hide Explicit Songs */}
      {onToggleHideExplicit && (
        <div className="set">
          <div>
            <b>Hide explicit songs</b>
            <span>Filter out tracks marked explicit (E) from search and discovery.</span>
          </div>
          <button
            type="button"
            className={`sw ${hideExplicit ? 'on' : ''}`}
            role="switch"
            aria-checked={hideExplicit}
            onClick={onToggleHideExplicit}
            aria-label="Hide explicit songs"
          />
        </div>
      )}

      {/* Secondary Accent Color */}
      <div className="set" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '12px' }}>
        <div>
          <b>Accent color</b>
          <span>
            {randomAccent
              ? 'Random mode active — smoothly fading to a new accent every 20 seconds.'
              : 'Customize the secondary highlight shade across buttons, pills, and active states.'}
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {ACCENT_OPTIONS.map((opt) => {
            const isSelected = !randomAccent && accentColor === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className="chip"
                aria-pressed={isSelected}
                onClick={() => onChangeAccentColor && onChangeAccentColor(opt.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: isSelected ? 'var(--color-secondary-soft)' : 'transparent',
                  color: 'var(--color-text-primary)',
                  borderColor: isSelected ? 'var(--color-primary)' : 'var(--color-border-strong)',
                  fontWeight: isSelected ? 600 : 500
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '14px',
                    height: '14px',
                    borderRadius: '50%',
                    background: opt.hex,
                    border: '1px solid rgb(28 25 23 / 0.25)',
                    flexShrink: 0
                  }}
                />
                {opt.label}
              </button>
            );
          })}
          <button
            type="button"
            className="chip"
            aria-pressed={randomAccent}
            onClick={() => onToggleRandomAccent && onToggleRandomAccent()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: randomAccent ? 'var(--color-secondary-soft)' : 'transparent',
              color: 'var(--color-text-primary)',
              borderColor: randomAccent ? 'var(--color-primary)' : 'var(--color-border-strong)',
              fontWeight: randomAccent ? 600 : 500
            }}
          >
            <span aria-hidden="true">🎲</span>
            Random (20s)
          </button>
        </div>
      </div>

      <span className="eyebrow" style={{ display: 'block', margin: 'var(--space-lg) 0 10px' }}>Playback</span>
      {/* Crossfade & Gapless Playback */}
      <div className="set" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <b>Crossfade &amp; gapless playback</b>
            <span>
              {crossfadeSeconds === 0
                ? 'Off (Gapless playback active — no silence between songs).'
                : `${crossfadeSeconds} second${crossfadeSeconds === 1 ? '' : 's'} — blends the end of one song into the next.`}
            </span>
          </div>
          <span style={{ fontWeight: 800, color: 'var(--ac)', fontSize: '14px', minWidth: '36px', textAlign: 'right' }}>
            {crossfadeSeconds === 0 ? 'Gapless' : `${crossfadeSeconds}s`}
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="12"
          step="1"
          value={crossfadeSeconds}
          onChange={(e) => onChangeCrossfade(Number(e.target.value))}
          style={{ width: '100%', accentColor: 'var(--ac)', cursor: 'pointer' }}
          aria-label="Crossfade duration in seconds"
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--mu)' }}>
          <span>0s (Gapless)</span>
          <span>6s</span>
          <span>12s</span>
        </div>
      </div>

      {/* Playback Speed */}
      <button
        type="button"
        className="set"
        onClick={onOpenSpeed}
      >
        <div>
          <b>Playback speed</b>
          <span>
            Current: {playbackSpeed}x • {keepPlaybackSpeed ? 'Kept across songs' : 'Resets to 1x on song change'}
          </span>
        </div>
        <span style={{ fontWeight: 800, color: 'var(--ac)', fontSize: '14px' }}>
          {playbackSpeed}x
        </span>
      </button>

      {/* Equalizer */}
      <button
        type="button"
        className="set"
        onClick={onOpenEq}
      >
        <div>
          <b>Equalizer</b>
          <span>
            5-band EQ active preset: {eqPresetLabel}
          </span>
        </div>
        <Icon name="eq" />
      </button>

      {/* Sleep Timer */}
      <button
        type="button"
        className="set"
        onClick={onOpenSleepTimer}
      >
        <div>
          <b>Sleep timer</b>
          <span>
            {sleepTimerMode === 'minutes'
              ? `Active: ${formatTime(sleepTimerRemaining)} remaining`
              : sleepTimerMode === 'end_of_song'
                ? 'Active: Stops at end of current song'
                : 'Off — automatically pause playback after a set time.'}
          </span>
        </div>
        <Icon name="moon" />
      </button>

      {/* Upload Shortcut (prompts sign-in for guests) */}
      <button
        type="button"
        className="set"
        onClick={onOpenUpload}
      >
        <div>
          <b>Upload music</b>
          <span>Upload tracks with category &amp; album artwork.</span>
        </div>
        <Icon name="up" />
      </button>

      <span className="eyebrow" style={{ display: 'block', margin: 'var(--space-lg) 0 10px' }}>Storage</span>
      {/* Clear Offline Downloads */}
      <button
        type="button"
        className="set"
        onClick={onClearOffline}
      >
        <div>
          <b>Remove all offline downloads</b>
          <span>
            {totalSaved} saved offline song{totalSaved === 1 ? '' : 's'} and{' '}
            {totalTracks} total track{totalTracks === 1 ? '' : 's'} in library.
          </span>
        </div>
        <Icon name="trash" />
      </button>

      {/* Clear Listening History */}
      <button
        type="button"
        className="set"
        onClick={onClearHistory}
      >
        <div>
          <b>Clear listening history</b>
          <span>
            {historyCount} recently played song{historyCount === 1 ? '' : 's'} and saved resume position.
          </span>
        </div>
        <Icon name="trash" />
      </button>

      {/* Replay Website Tour */}
      {onOpenTour && (
        <button
          type="button"
          className="set"
          onClick={onOpenTour}
        >
          <div>
            <b>Website tour</b>
            <span>Step-by-step walkthrough of Home, Search, Library, and Settings.</span>
          </div>
          <span aria-hidden="true" style={{ fontSize: '1.125rem' }}>🧭</span>
        </button>
      )}

      <p className="empty">
        Stream online or save your favorite songs for offline listening.
      </p>
    </div>
  );
}

