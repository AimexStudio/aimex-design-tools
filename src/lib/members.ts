import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';
import { env } from './env';

/**
 * The team list. A person can use the platform only while members/{their email} exists with active: true.
 * firestore.rules and storage.rules check this on every request, so removing someone takes effect at once.
 */
export type Role = 'admin' | 'member';

export interface Member {
  email: string;
  role: Role;
  active: boolean;
  name: string;
  photoURL: string;
  addedBy: { email: string; name: string };
  addedAt: Timestamp | null;
  lastSignInAt: Timestamp | null;
}

const col = collection(db, 'members');
const key = (email: string) => email.trim().toLowerCase();

export const isOwnerEmail = (email: string | null | undefined) =>
  !!email && env.ownerEmails.includes(key(email));

/** Called at sign-in. Returns the member, creating the owner's own record the first time. */
export async function loadOwnMember(user: User): Promise<Member | null> {
  if (!user.email) return null;
  const ref = doc(col, key(user.email));
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const m = { ...(snap.data() as Omit<Member, 'email'>), email: snap.id };
    if (!m.active && !isOwnerEmail(user.email)) return null;
    // Keep name, photo and last sign-in fresh for the Team access page. Failure here must not block sign-in.
    updateDoc(ref, {
      name: user.displayName ?? '',
      photoURL: user.photoURL ?? '',
      lastSignInAt: serverTimestamp(),
    }).catch(() => {});
    return isOwnerEmail(user.email) ? { ...m, role: 'admin', active: true } : m;
  }
  if (!isOwnerEmail(user.email)) return null;
  const owner = {
    role: 'admin' as const,
    active: true,
    name: user.displayName ?? '',
    photoURL: user.photoURL ?? '',
    addedBy: { email: key(user.email), name: user.displayName ?? '' },
    addedAt: serverTimestamp(),
    lastSignInAt: serverTimestamp(),
  };
  await setDoc(ref, owner);
  return { ...owner, email: key(user.email), addedAt: null, lastSignInAt: null };
}

export function watchMembers(onData: (m: Member[]) => void, onError: (e: Error) => void): Unsubscribe {
  return onSnapshot(
    query(col, orderBy('addedAt', 'asc')),
    (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as Omit<Member, 'email'>), email: d.id }))),
    onError,
  );
}

export async function memberExists(email: string): Promise<boolean> {
  return (await getDoc(doc(col, key(email)))).exists();
}

export async function addMember(email: string, role: Role, by: User): Promise<void> {
  await setDoc(doc(col, key(email)), {
    role,
    active: true,
    name: '',
    photoURL: '',
    addedBy: { email: key(by.email ?? ''), name: by.displayName ?? '' },
    addedAt: serverTimestamp(),
    lastSignInAt: null,
  });
}

export async function setRole(email: string, role: Role): Promise<void> {
  await updateDoc(doc(col, key(email)), { role });
}

export async function removeMember(email: string): Promise<void> {
  await deleteDoc(doc(col, key(email)));
}

export function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
}
