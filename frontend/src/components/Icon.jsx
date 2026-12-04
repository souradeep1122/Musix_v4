import React from 'react';
import { SVG_PATHS } from '../constants';

export default function Icon({ name, size = 22, className = '' }) {
  const path = SVG_PATHS[name] || '';
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: path }}
    />
  );
}

