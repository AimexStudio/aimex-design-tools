import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '@/lib/firebase';
import { env } from '@/lib/env';

export type SuggestionStatus = 'suggested' | 'planned' | 'building' | 'shipped' | 'declined';

export const STATUS_LABEL: Record<SuggestionStatus, string> = {
  suggested: 'Suggested',
  planned: 'Planned',
  building: 'Building',
  shipped: 'Shipped',
  declined: 'Not now',
};

export const OPEN_STATUSES: SuggestionStatus[] = ['suggested', 'planned', 'building'];

export interface Suggestion {
  id: string;
  title: string;
  details: string;
  status: SuggestionStatus;
  statusNote: string;
  voters: string[];
  voteCount: number;
  createdBy: { uid: string; name: string; email: string };
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const LIMITS = { title: 120, details: 2000 } as const;

const col = collection(db, 'suggestions');

export function isAdmin(user: User): boolean {
  return !!user.email && env.adminEmails.includes(user.email.toLowerCase());
}

export function watchSuggestions(
  onData: (s: Suggestion[]) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(col, orderBy('createdAt', 'desc')),
    (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as Omit<Suggestion, 'id'>), id: d.id }))),
    onError,
  );
}

/** The author votes for their own suggestion when they make it. */
export async function addSuggestion(user: User, title: string, details: string): Promise<void> {
  await addDoc(col, {
    title: title.trim(),
    details: details.trim(),
    status: 'suggested',
    statusNote: '',
    voters: [user.uid],
    voteCount: 1,
    createdBy: { uid: user.uid, name: user.displayName ?? '', email: user.email ?? '' },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/** One vote per person: firestore.rules only allows adding or removing your own uid. */
export async function toggleVote(s: Suggestion, user: User): Promise<void> {
  const voted = s.voters.includes(user.uid);
  await updateDoc(doc(col, s.id), {
    voters: voted ? arrayRemove(user.uid) : arrayUnion(user.uid),
    voteCount: increment(voted ? -1 : 1),
  });
}

export async function setStatus(id: string, status: SuggestionStatus, statusNote: string): Promise<void> {
  await updateDoc(doc(col, id), { status, statusNote: statusNote.trim(), updatedAt: serverTimestamp() });
}

export async function deleteSuggestion(id: string): Promise<void> {
  await deleteDoc(doc(col, id));
}
