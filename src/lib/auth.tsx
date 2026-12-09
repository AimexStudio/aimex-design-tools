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
import { loadOwnMember, type Member } from './members';

type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out'; error?: string }
  | { status: 'signed-in'; user: User; member: Member };

interface AuthApi {
  state: AuthState;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthApi | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) return setState((s) => (s.status === 'signed-out' ? s : { status: 'signed-out' }));
        const member: Member | null = user.emailVerified ? await loadOwnMember(user).catch(() => null) : null;
        if (!member) {
          await fbSignOut(auth);
          return setState({
            status: 'signed-out',
            error: `${user.email ?? 'That account'} isn't on the Aimex Design Tools team. Ask an admin to add you, then sign in again.`,
          });
        }
        setState({ status: 'signed-in', user, member });
      }),
    [],
  );

  const api = useMemo<AuthApi>(
    () => ({
      state,
      async signIn() {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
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

export function useMember(): Member {
  const { state } = useAuth();
  if (state.status !== 'signed-in') throw new Error('useMember needs a signed-in user');
  return state.member;
}

export function useIsAdmin(): boolean {
  return useMember().role === 'admin';
}
