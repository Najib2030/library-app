// ==========================================================
// FIREBASE CONFIG — single source for app, auth, firestore
// Re-exports the modular SDK so the rest of the app imports
// everything Firebase-related from here.
// ==========================================================

import {
  initializeApp,
  getApps,
  getApp,
} from "firebase/app";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  onAuthStateChanged,
} from "firebase/auth";

import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  runTransaction,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";

// ---------- Config from .env ----------
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// ---------- App (reuse across HMR) ----------
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// ---------- Auth ----------
const auth = getAuth(app);

// ---------- Firestore with persistent offline cache ----------
// `initializeFirestore` throws if called twice (e.g. Vite HMR).
// On second call we reuse the existing instance via `getFirestore`.
let db;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
} catch {
  db = getFirestore(app);
}

// ---------- Secondary auth for admin "create user" flows ----------
// Creating a new Firebase Auth user from a logged-in admin must NOT
// replace the admin's own session. We do it on a secondary app instance.
const SECONDARY_APP_NAME = "creator";

export function getSecondaryAuth() {
  const existing = getApps().find((a) => a.name === SECONDARY_APP_NAME);
  const secondaryApp = existing ?? initializeApp(firebaseConfig, SECONDARY_APP_NAME);
  return getAuth(secondaryApp);
}

// ---------- Re-exports ----------
export {
  app,
  auth,
  db,
  firebaseConfig,

  // Auth
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  onAuthStateChanged,

  // Firestore
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  runTransaction,
  writeBatch,
  serverTimestamp,

  // App factory (rarely needed elsewhere, but exposed)
  initializeApp,
};