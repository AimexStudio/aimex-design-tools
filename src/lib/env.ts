/** Typed access to build-time config. Values are public (bundled into the app). */
function read(name: string, fallback = ''): string {
  const v = (import.meta.env as Record<string, string | undefined>)[name];
  return v && v.length ? v : fallback;
}

export const env = {
  firebase: {
    apiKey: read('VITE_FIREBASE_API_KEY', 'demo-api-key'),
    authDomain: read('VITE_FIREBASE_AUTH_DOMAIN', 'localhost'),
    projectId: read('VITE_FIREBASE_PROJECT_ID', 'demo-aimex-design-tools'),
    storageBucket: read('VITE_FIREBASE_STORAGE_BUCKET', 'demo-aimex-design-tools.appspot.com'),
    messagingSenderId: read('VITE_FIREBASE_MESSAGING_SENDER_ID'),
    appId: read('VITE_FIREBASE_APP_ID'),
  },
  embedOrigin: read('VITE_EMBED_ORIGIN', 'http://localhost:5174').replace(/\/$/, ''),
  allowedDomain: read('VITE_ALLOWED_EMAIL_DOMAIN', 'aimexstudio.co.za'),
  useEmulators: read('VITE_USE_EMULATORS') === 'true',
  /** Permanent admins who can never be locked out. Must match isOwner() in firestore.rules and storage.rules. */
  ownerEmails: read('VITE_OWNER_EMAILS', 'gerald@aimexstudio.co.za')
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean),
} as const;
