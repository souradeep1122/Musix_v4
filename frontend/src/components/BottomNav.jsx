import React from 'react';
import Icon from './Icon';

export default function BottomNav({ activeView, onSelectView }) {
  const tabs = [
    { id: 'home', icon: 'home', label: 'Home' },
    { id: 'search', icon: 'search', label: 'Search' },
    { id: 'library', icon: 'lib', label: 'Library' },
    { id: 'settings', icon: 'gear', label: 'Settings' }
  ];

  return (
    <nav className="pill" aria-label="Main">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={activeView === tab.id ? 'on' : ''}
          onClick={() => onSelectView(tab.id)}
          aria-label={tab.label}
        >
          <Icon name={tab.icon} size={20} />
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
