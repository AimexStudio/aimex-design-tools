import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  listAll,
  ref,
  uploadBytes,
  uploadString,
  type StorageReference,
} from 'firebase/storage';
import type { User } from 'firebase/auth';
import { db, storage } from '@/lib/firebase';
import { env } from '@/lib/env';
import type { ConvertResult } from './convert';
import { DEFAULTS, LIMITS, type Flipbook, type FlipbookPage, type PublicManifest } from './types';

const COL = 'flipbooks';
const IMMUTABLE = 'public, max-age=31536000, immutable';
const SHORT = 'public, max-age=60';

export const flipbooksCol = collection(db, COL);

export function watchFlipbooks(
  onData: (books: Flipbook[]) => void,
  onError: (e: Error) => void,
  max = 200,
): Unsubscribe {
  const q = query(flipbooksCol, orderBy('updatedAt', 'desc'), limit(max));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as Omit<Flipbook, 'id'>), id: d.id }))),
    onError,
  );
}

export function watchFlipbook(
  id: string,
  onData: (b: Flipbook | null) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, COL, id),
    (snap) => onData(snap.exists() ? { ...(snap.data() as Omit<Flipbook, 'id'>), id: snap.id } : null),
    onError,
  );
}

/** Public URL of the embed page for a flipbook. */
export const embedUrl = (id: string) => `${env.embedOrigin}/f/${id}`;

/** Path the viewer fetches. Public read is allowed for flipbooks/** in storage.rules. */
export const manifestPath = (id: string) => `${COL}/${id}/book.json`;

async function pool<T>(items: T[], size: number, fn: (item: T, i: number) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      await fn(items[i] as T, i);
    }
  });
  await Promise.all(workers);
}

export type CreateStage =
  | { step: 'rendering'; done: number; total: number }
  | { step: 'uploading'; done: number; total: number }
  | { step: 'publishing' };

export async function createFlipbook(
  input: { file: File; title: string; client: string; uploadPdf: boolean },
  user: User,
  onStage: (s: CreateStage) => void,
): Promise<string> {
  // PDF.js is large: load it only when someone actually converts a PDF.
  const { convertPdf } = await import('./convert');
  const converted: ConvertResult = await convertPdf(input.file, (done, total) =>
    onStage({ step: 'rendering', done, total }),
  );
  const id = doc(flipbooksCol).id;
  const rev = Date.now().toString(36);
  const base = `${COL}/${id}/${rev}`;
  const n = converted.pages.length;
  const pages: FlipbookPage[] = new Array(n);
  const total = n + (input.uploadPdf ? 1 : 0);
  let done = 0;
  onStage({ step: 'uploading', done, total });

  await pool(converted.pages, 4, async (p, i) => {
    const num = String(i + 1).padStart(3, '0');
    const path = `${base}/pages/p${num}.${converted.ext}`;
    const thumbPath = `${base}/thumbs/p${num}.${converted.ext}`;
    const [src, thumb] = await Promise.all([
      upload(ref(storage, path), p.image),
      upload(ref(storage, thumbPath), p.thumb),
    ]);
    pages[i] = { src, thumb, path, thumbPath, text: p.text, hotspots: [] };
    onStage({ step: 'uploading', done: ++done, total });
  });

  let pdfPath = '';
  let pdfUrl = '';
  if (input.uploadPdf) {
    pdfPath = `${base}/source.pdf`;
    pdfUrl = await upload(ref(storage, pdfPath), input.file, 'application/pdf');
    onStage({ step: 'uploading', done: ++done, total });
  }

  onStage({ step: 'publishing' });
  const book: Omit<Flipbook, 'id' | 'createdAt' | 'updatedAt'> = {
    title: input.title.trim(),
    client: input.client.trim(),
    status: 'live',
    pageCount: n,
    pageWidth: converted.pageWidth,
    pageHeight: converted.pageHeight,
    accent: DEFAULTS.accent,
    stage: DEFAULTS.stage,
    allowDownload: input.uploadPdf,
    popupUrl: '',
    pdfName: input.file.name,
    pdfBytes: input.file.size,
    pdfPath,
    pdfUrl,
    pages,
    createdBy: { uid: user.uid, name: user.displayName ?? '', email: user.email ?? '' },
  };
  await setDoc(doc(db, COL, id), { ...book, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await writeManifest({ ...book, id, createdAt: null, updatedAt: null });
  return id;
}

async function upload(r: StorageReference, blob: Blob, contentType = blob.type): Promise<string> {
  await uploadBytes(r, blob, { contentType, cacheControl: IMMUTABLE });
  return getDownloadURL(r);
}

export function toManifest(b: Flipbook): PublicManifest {
  if (b.status !== 'live') return { v: 1, id: b.id, status: b.status };
  return {
    v: 1,
    id: b.id,
    status: 'live',
    title: b.title,
    pageWidth: b.pageWidth,
    pageHeight: b.pageHeight,
    accent: b.accent,
    stage: b.stage,
    download: b.allowDownload && b.pdfUrl ? b.pdfUrl : undefined,
    popupUrl: b.popupUrl || undefined,
    pages: b.pages.map((p) => ({
      src: p.src,
      thumb: p.thumb,
      text: p.text,
      hotspots: p.hotspots.map(({ id, ...h }) => h),
    })),
  };
}

async function writeManifest(b: Flipbook) {
  await uploadString(ref(storage, manifestPath(b.id)), JSON.stringify(toManifest(b)), 'raw', {
    contentType: 'application/json',
    cacheControl: SHORT,
  });
}

export type FlipbookPatch = Partial<
  Pick<Flipbook, 'title' | 'client' | 'status' | 'accent' | 'stage' | 'allowDownload' | 'popupUrl' | 'pages'>
>;

/** Saves changes and republishes the public manifest. Embeds pick it up within about a minute. */
export async function saveFlipbook(current: Flipbook, patch: FlipbookPatch): Promise<void> {
  const next: Flipbook = { ...current, ...patch };
  await updateDoc(doc(db, COL, current.id), { ...patch, updatedAt: serverTimestamp() });
  await writeManifest(next);
}

/** Deletes every stored file for the flipbook, then its record. Live embeds show "not available". */
export async function deleteFlipbook(id: string): Promise<void> {
  const snap = await getDoc(doc(db, COL, id));
  if (!snap.exists()) return;
  await deleteFolder(ref(storage, `${COL}/${id}`));
  await deleteDoc(doc(db, COL, id));
}

async function deleteFolder(folder: StorageReference): Promise<void> {
  const res = await listAll(folder);
  await pool(res.items, 8, async (item) => {
    await deleteObject(item);
  });
  for (const p of res.prefixes) await deleteFolder(p);
}

export function validatePdf(file: File): string | null {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf'))
    return 'Choose a PDF file.';
  if (file.size > LIMITS.maxPdfBytes)
    return `This PDF is ${(file.size / 1048576).toFixed(0)} MB. The limit is 100 MB: compress it first.`;
  return null;
}
