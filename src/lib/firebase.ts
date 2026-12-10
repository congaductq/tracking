import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId);

/** Local development against `npm run emulators` (never set this in Vercel). */
export const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "1";

let _app: FirebaseApp | undefined;
let _auth: Auth | undefined;
let _db: Firestore | undefined;

function app(): FirebaseApp {
  if (!_app) _app = getApps().length ? getApp() : initializeApp(config);
  return _app;
}

/** Lazily created so that server-side prerendering never touches Firebase. */
export function auth(): Auth {
  if (!_auth) {
    _auth = getAuth(app());
    if (useEmulators) connectAuthEmulator(_auth, "http://127.0.0.1:9099", { disableWarnings: true });
  }
  return _auth;
}

export function db(): Firestore {
  if (!_db && useEmulators) {
    // The emulator speaks HTTP/1.1; streaming channels from a previous page can exhaust the
    // browser's 6-connections-per-host limit after full reloads. Long polling avoids that.
    _db = initializeFirestore(app(), { experimentalForceLongPolling: true });
    connectFirestoreEmulator(_db, "127.0.0.1", 8080);
  }
  if (!_db) {
    try {
      // Offline cache: the installed PWA keeps showing data and queues writes without a connection.
      _db = initializeFirestore(app(), {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });
    } catch {
      _db = getFirestore(app());
    }
  }
  return _db;
}

export function googleProvider() {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  return p;
}
