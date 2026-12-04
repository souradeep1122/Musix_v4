import React from 'react';
import ReactDOM from 'react-dom/client';
import { ClerkProvider } from '@clerk/clerk-react';
import App from './App';
import ClerkBridge from './components/ClerkBridge';
import './styles/index.css';

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

const GUEST_AUTH_FALLBACK = {
  isLoaded: true,
  isSignedIn: false,
  user: null,
  getToken: async () => null,
  signOut: async () => {},
  openSignIn: null,
  openSignUp: null,
  openProfile: null
};

function getOfflineAuthFallback() {
  try {
    const raw = localStorage.getItem('last_signed_in_profile');
    const cachedUser = raw ? JSON.parse(raw) : null;
    if (cachedUser && cachedUser.id) {
      return {
        ...GUEST_AUTH_FALLBACK,
        isSignedIn: true,
        user: cachedUser
      };
    }
  } catch (e) { }
  return GUEST_AUTH_FALLBACK;
}

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error('App render error:', error, info);
  }
  render() {
    if (this.state.error) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return <App clerkConfigured={false} clerkAuth={getOfflineAuthFallback()} />;
      }
      return (
        <div style={{ padding: '32px', maxWidth: '520px', margin: '40px auto', fontFamily: 'sans-serif', color: '#1C1917' }}>
          <h2 style={{ marginBottom: '10px' }}>Something went wrong</h2>
          <p style={{ color: '#57514A', marginBottom: '16px', fontSize: '14px' }}>
            {this.state.error?.message || 'Unexpected application error'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ padding: '10px 18px', borderRadius: '999px', background: '#FF8FC7', color: '#1C1917', fontWeight: 700, border: 0, cursor: 'pointer' }}
          >
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppErrorBoundary>
      {CLERK_PUBLISHABLE_KEY ? (
        <ClerkProvider
          publishableKey={CLERK_PUBLISHABLE_KEY}
          afterSignOutUrl="/"
          appearance={{
            variables: {
              colorPrimary: '#1C1917',
              colorBackground: '#FCFAF6',
              colorText: '#1C1917',
              colorTextSecondary: '#57514A',
              borderRadius: '14px'
            }
          }}
        >
          <ClerkBridge />
        </ClerkProvider>
      ) : (
        <App clerkConfigured={false} clerkAuth={GUEST_AUTH_FALLBACK} />
      )}
    </AppErrorBoundary>
  </React.StrictMode>
);

if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('Service worker registration skipped:', err);
      });
    });
  } else {
    // In development, unregister any cached service worker so HMR & auth updates never serve stale files
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((r) => r.unregister());
    }).catch(() => {});
    if (window.caches) {
      caches.keys().then((keys) => {
        keys.filter((k) => k.startsWith('music-player-')).forEach((k) => caches.delete(k));
      }).catch(() => {});
    }
  }
}
