import React, { useEffect } from 'react';
import Icon from './Icon';
import { CATEGORIES } from '../constants';
import { formatCount } from '../utils/cleaner';

export default function Sidebar({
  activeView,
  activeCategory = 'All',
  onSelectCategory,
  mobileOpen,
  onCloseMobile,
  onSelectView,
  categoryCounts = {},
  isOnline = true
}) {
  const navItems = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'search', label: 'Search', icon: 'search' },
    { id: 'library', label: 'Library', icon: 'lib' }
  ];

  const handleNav = (id) => {
    onSelectView(id);
    if (onCloseMobile) onCloseMobile();
  };

  const handleCat = (cat) => {
    if (onSelectCategory) onSelectCategory(cat);
    onSelectView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (onCloseMobile) onCloseMobile();
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && onCloseMobile) onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`dash-sidebar ${mobileOpen ? 'mobile-open' : ''}`}
        aria-label="Sidebar navigation"
      >
        <div className="sidebar-section-label">Browse</div>
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`sidebar-item ${activeView === item.id ? 'active' : ''}`}
            onClick={() => handleNav(item.id)}
          >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
          </button>
        ))}

        <div className="sidebar-section-label">Library</div>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`sidebar-item ${activeView === 'home' && activeCategory === cat ? 'active' : ''}`}
            onClick={() => handleCat(cat)}
          >
            <span>{cat}</span>
            <span className="sidebar-count">
              {typeof categoryCounts[cat] === 'string'
                ? categoryCounts[cat]
                : formatCount(categoryCounts[cat] ?? 0)}
            </span>
          </button>
        ))}

        <div className="sidebar-footer">
          <button
            type="button"
            className={`sidebar-item ${activeView === 'settings' ? 'active' : ''}`}
            onClick={() => handleNav('settings')}
          >
            <Icon name="gear" size={18} />
            <span>Settings</span>
          </button>
          <div
            style={{
              padding: '6px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              font: '500 0.75rem var(--font-mono)',
              color: isOnline ? 'var(--color-success)' : 'var(--color-error)'
            }}
          >
            <span>Status</span>
            <span>{isOnline ? 'Online' : 'Offline'}</span>
          </div>
        </div>
      </aside>
    </>
  );
}
