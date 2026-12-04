import React from 'react';
import Icon from './Icon';

export default function Header({
  onNavigate,
  onOpenUpload,
  onToggleMobileMenu,
  searchInputRef,
  globalSearchQuery = '',
  onGlobalSearchChange,
  theme = 'light',
  onToggleTheme,
  canInstall = false,
  onInstallApp,
  isSignedIn = false,
  user = null,
  onOpenSignIn,
  onOpenProfile
}) {
  const firstName = user?.fullName ? user.fullName.split(' ')[0] : 'Listener';

  return (
    <header className="dash-header">
      <button
        type="button"
        className="dash-menu-toggle"
        onClick={onToggleMobileMenu}
        aria-label="Open menu"
      >
        <Icon name="menu" size={20} />
      </button>

      <button
        type="button"
        className="dash-brand"
        onClick={() => onNavigate('home')}
        aria-label="Music Player Home"
      >
        <img src="/icon.png" alt="" className="dash-brand-icon" />
        <span>
          Music Player<span className="dash-brand-dot">.</span>
        </span>
      </button>

      <div className="dash-search-wrap">
        <span className="dash-search-icon">
          <Icon name="search" size={16} />
        </span>
        <input
          id="global-search"
          name="search"
          ref={searchInputRef}
          type="text"
          className="dash-search-input"
          placeholder="Search everything"
          value={globalSearchQuery}
          onChange={(e) => {
            if (onGlobalSearchChange) onGlobalSearchChange(e.target.value);
          }}
          onFocus={() => onNavigate('search')}
          aria-label="Search everything"
        />
        <span className="kbd dash-kbd">⌘K</span>
      </div>

      <div className="dash-actions">
        <button
          type="button"
          className="dash-icon-btn"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          <span aria-hidden="true">{theme === 'dark' ? '☀️' : '🌙'}</span>
          <span className="dash-theme-label">{theme === 'dark' ? 'Light' : 'Dark'}</span>
        </button>

        {canInstall && (
          <button
            type="button"
            className="dash-icon-btn"
            onClick={onInstallApp}
            aria-label="Install app"
            title="Install Music Player app"
          >
            <Icon name="dl" size={16} />
          </button>
        )}

        {isSignedIn && (
          <button
            type="button"
            className="btn btn-accent dash-upload-btn"
            style={{ padding: '0 14px', fontSize: '0.8125rem' }}
            onClick={onOpenUpload}
            aria-label="Upload music"
          >
            <Icon name="up" size={16} />
            <span className="dash-upload-label">Upload</span>
          </button>
        )}

        {isSignedIn ? (
          <button
            type="button"
            className="dash-avatar-btn"
            onClick={() => (onOpenProfile ? onOpenProfile() : onNavigate('settings'))}
            aria-label="Account profile"
            title={`${user?.fullName || 'Account'} — Manage profile`}
          >
            {user?.imageUrl ? (
              <img
                src={user.imageUrl}
                alt={firstName}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              firstName.charAt(0).toUpperCase()
            )}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '0 16px', fontSize: '0.8125rem' }}
            onClick={onOpenSignIn}
            aria-label="Sign in"
          >
            Sign in
          </button>
        )}
      </div>
    </header>
  );
}
