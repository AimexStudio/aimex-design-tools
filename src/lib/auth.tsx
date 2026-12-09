import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { FirebaseError } from 'firebase/app';
import { auth } from './firebase';
import { env } from './env';

type AuthState =
  { status: 'loading' } | { status: 'signed-out'; error?: string } | { status: 'signed-in'; user: User };

interface AuthApi {
  state: AuthState;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthApi | null>(null);

export function isTeamEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith('@' + env.allowedDomain.toLowerCase());
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) return setState((s) => (s.status === 'signed-out' ? s : { status: 'signed-out' }));
        if (!isTeamEmail(user.email) || !user.emailVerified) {
          await fbSignOut(auth);
          return setState({
            status: 'signed-out',
            error: `${user.email ?? 'That account'} isn't an AIMEX Studio account. Sign in with your @${env.allowedDomain} Google account.`,
          });
        }
        setState({ status: 'signed-in', user });
      }),
    [],
  );

  const api = useMemo<AuthApi>(
    () => ({
      state,
      async signIn() {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ hd: env.allowedDomain, prompt: 'select_account' });
        try {
          await signInWithPopup(auth, provider);
        } catch (e) {
          const code = e instanceof FirebaseError ? e.code : '';
          if (code === 'auth/popup-blocked') return signInWithRedirect(auth, provider);
          if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
          setState({ status: 'signed-out', error: 'Sign-in failed. Check your connection and try again.' });
        }
      },
      async signOut() {
        await fbSignOut(auth);
      },
    }),
    [state],
  );

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function useUser(): User {
  const { state } = useAuth();
  if (state.status !== 'signed-in') throw new Error('useUser needs a signed-in user');
  return state.user;
}
