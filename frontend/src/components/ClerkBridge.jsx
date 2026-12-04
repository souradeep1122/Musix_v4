import React, { useMemo } from 'react';
import { useUser, useAuth, useClerk } from '@clerk/clerk-react';
import App from '../App';

export default function ClerkBridge() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { getToken } = useAuth();
  const { signOut, openSignIn, openSignUp, openUserProfile } = useClerk();

  const clerkAuth = useMemo(
    () => ({
      isLoaded,
      isSignedIn: Boolean(isSignedIn),
      user: user
        ? {
            id: user.id,
            fullName:
              user.fullName ||
              user.firstName ||
              user.primaryEmailAddress?.emailAddress ||
              'Listener',
            email: user.primaryEmailAddress?.emailAddress || '',
            imageUrl: user.imageUrl || ''
          }
        : null,
      getToken,
      signOut: () => signOut({ redirectUrl: window.location.pathname }),
      openSignIn: () => openSignIn(),
      openSignUp: () => openSignUp(),
      openProfile: () => openUserProfile()
    }),
    [isLoaded, isSignedIn, user, getToken, signOut, openSignIn, openSignUp, openUserProfile]
  );

  return <App clerkConfigured={true} clerkAuth={clerkAuth} />;
}
