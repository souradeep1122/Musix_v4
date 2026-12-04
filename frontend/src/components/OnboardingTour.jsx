import React, { useEffect, useState, useRef, useCallback } from 'react';

const TOUR_STEPS = [
  {
    step: '01 / 06',
    title: 'Welcome to notspotify.',
    view: 'home',
    selectors: [],
    description:
      'Let us take a quick 1-minute tour of the app so you know where everything lives. You can skip or close anytime.'
  },
  {
    step: '02 / 06',
    title: 'Filter by Genre',
    view: 'home',
    selectors: ['.dash-sidebar .sidebar-section-label:nth-of-type(2)', '.chips'],
    description:
      'Select any genre here (Bollywood, Chill, Pop, Workout, Downloads) to filter and listen to only the songs in that genre.'
  },
  {
    step: '03 / 06',
    title: 'Instant Search (⌘K / Ctrl+K)',
    view: 'search',
    selectors: ['#global-search', 'main .input'],
    description:
      'Press Ctrl+K (or ⌘K on Mac) or type here anytime to search songs by title, artist, category, or filename.'
  },
  {
    step: '04 / 06',
    title: 'Upload Your Music',
    view: 'home',
    selectors: ['.dash-upload-btn', '.drop-card'],
    description:
      'Click Upload to add your own MP3, WAV, M4A, or FLAC files to your cloud library.'
  },
  {
    step: '05 / 06',
    title: 'Playlists & Offline Library',
    view: 'library',
    selectors: ['.section-header .btn-secondary', '.pl-grid'],
    description:
      'Create custom playlists, tap + to pick songs from your library, and view your saved offline & liked songs here.'
  },
  {
    step: '06 / 06',
    title: 'Theme, Colors & Audio Tools',
    view: 'settings',
    selectors: ['.dash-actions .dash-icon-btn', '.settings-wrap'],
    description:
      'Toggle Light/Dark theme instantly from the top bar, customize 5 accent colors (or 20s Random mode), and tune EQ, Speed & Sleep Timer.'
  }
];

function findVisibleElement(selectors = []) {
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return { el, rect };
    }
  }
  return null;
}

export default function OnboardingTour({
  isOpen,
  stepIndex = 0,
  userFirstName = '',
  onNext,
  onPrev,
  onSkip,
  onClose,
  onNavigate
}) {
  const current = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];
  const isLast = stepIndex >= TOUR_STEPS.length - 1;
  const [targetRect, setTargetRect] = useState(null);
  const onNavigateRef = useRef(onNavigate);
  onNavigateRef.current = onNavigate;

  const measureTarget = useCallback(() => {
    if (!isOpen || !current?.selectors?.length) {
      setTargetRect(null);
      return;
    }
    const found = findVisibleElement(current.selectors);
    if (!found) {
      setTargetRect(null);
      return;
    }
    setTargetRect({
      top: found.rect.top,
      left: found.rect.left,
      width: found.rect.width,
      height: found.rect.height,
      bottom: found.rect.bottom,
      right: found.rect.right
    });
  }, [isOpen, current]);

  // Navigate to step's view only when isOpen or stepIndex changes
  useEffect(() => {
    if (!isOpen) return;
    if (current?.view && onNavigateRef.current) {
      onNavigateRef.current(current.view);
    }
    const timer = setTimeout(() => {
      const found = findVisibleElement(current?.selectors || []);
      if (found?.el) {
        found.el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
      setTimeout(measureTarget, 180);
    }, 80);
    return () => clearTimeout(timer);
  }, [isOpen, stepIndex, current?.view, current?.selectors, measureTarget]);

  // Keep spotlight aligned on resize / scroll
  useEffect(() => {
    if (!isOpen) return;
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [isOpen, measureTarget]);

  // Escape key closes tour
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const displayTitle =
    stepIndex === 0 && userFirstName
      ? `Welcome, ${userFirstName}!`
      : current.title;

  // Compute popover position near the spotlighted element (or centered for Welcome step)
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const cardWidth = Math.min(420, vw - 24);
  let cardStyle = {
    position: 'fixed',
    width: `${cardWidth}px`,
    zIndex: 121,
    borderRadius: 'var(--radius-lg)',
    padding: '22px',
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border-strong)',
    boxShadow: 'var(--shadow-float)'
  };

  if (targetRect) {
    const spaceBelow = vh - targetRect.bottom;
    const placeBelow = spaceBelow >= 240 || targetRect.top < 220;
    const rawTop = placeBelow ? targetRect.bottom + 14 : Math.max(12, targetRect.top - 250);
    const clampedTop = Math.max(12, Math.min(vh - 260, rawTop));
    const rawLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    const clampedLeft = Math.max(12, Math.min(vw - cardWidth - 12, rawLeft));
    cardStyle = { ...cardStyle, top: `${clampedTop}px`, left: `${clampedLeft}px` };
  } else {
    cardStyle = {
      ...cardStyle,
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)'
    };
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Website navigation tour"
    >
      {/* Backdrop (with spotlight cutout when pointing to an element) */}
      {targetRect ? (
        <>
          <div
            onClick={onClose}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 119,
              background: 'transparent'
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'fixed',
              top: `${Math.max(0, targetRect.top - 6)}px`,
              left: `${Math.max(0, targetRect.left - 6)}px`,
              width: `${targetRect.width + 12}px`,
              height: `${targetRect.height + 12}px`,
              borderRadius: '14px',
              border: '3px solid var(--color-secondary)',
              boxShadow: '0 0 0 9999px rgba(20, 18, 16, 0.62)',
              zIndex: 120,
              pointerEvents: 'none',
              transition: 'all 220ms var(--ease)'
            }}
          />
        </>
      ) : (
        <div
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(20, 18, 16, 0.62)',
            zIndex: 120
          }}
        />
      )}

      {/* Tour Card */}
      <div style={cardStyle} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '10px'
          }}
        >
          <span
            className="eyebrow"
            style={{
              background: 'var(--color-secondary-soft)',
              color: 'var(--color-text-primary)',
              padding: '4px 10px',
              borderRadius: 'var(--radius-pill)'
            }}
          >
            Tour • {current.step}
          </span>
          <button
            type="button"
            className="ib"
            onClick={onClose}
            aria-label="Close tour"
            style={{ width: '40px', height: '40px' }}
          >
            ✕
          </button>
        </div>

        <h3
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '1.375rem',
            fontWeight: 700,
            margin: '0 0 8px'
          }}
        >
          {displayTitle}
        </h3>
        <p
          style={{
            fontSize: '0.9375rem',
            color: 'var(--color-text-secondary)',
            lineHeight: 1.5,
            margin: '0 0 16px'
          }}
        >
          {current.description}
        </p>

        {/* Progress Bars */}
        <div style={{ display: 'flex', gap: '6px', marginBottom: '18px' }}>
          {TOUR_STEPS.map((_, idx) => (
            <span
              key={idx}
              style={{
                flex: 1,
                height: '4px',
                borderRadius: 'var(--radius-pill)',
                background:
                  idx <= stepIndex
                    ? 'var(--color-secondary)'
                    : 'var(--color-border)'
              }}
            />
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap'
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onSkip}
          >
            Skip
          </button>

          <div style={{ display: 'flex', gap: '8px' }}>
            {stepIndex > 0 && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onPrev}
              >
                Back
              </button>
            )}
            <button
              type="button"
              className="btn btn-accent"
              onClick={isLast ? onClose : onNext}
            >
              {isLast ? 'Finish' : 'Next →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
