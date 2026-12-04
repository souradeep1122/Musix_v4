import React from 'react';
import { CATEGORIES } from '../constants';

export default function CategoryChips({ activeCategory, onSelectCategory }) {
  return (
    <div className="chips">
      {CATEGORIES.map((cat) => (
        <button
          key={cat}
          type="button"
          className={`chip ${cat === activeCategory ? 'on' : ''}`}
          onClick={() => onSelectCategory(cat)}
        >
          {cat}
        </button>
      ))}
    </div>
  );
}

