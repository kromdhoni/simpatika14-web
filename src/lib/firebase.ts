// Konfigurasi Firebase — Auth, Firestore (offline persistence), Storage, FCM.
// Nilai konfigurasi diambil dari environment variable (.env), JANGAN di-hardcode.
import { initializeApp } from 'firebase/app'
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'
import { getAuth } from 'firebase/auth'
import { getStorage } from 'firebase/storage'
import { getFunctions } from 'firebase/functions'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const app = initializeApp(firebaseConfig)

// Firestore dengan offline persistence bawaan (PWA offline-first — lihat PRD §4.15)
// WAJIB: project menggunakan database ID "simpatik", BUKAN database default "(default)"
// Parameter ketiga initializeFirestore adalah databaseId
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
}, 'simpatik')

export const auth = getAuth(app)
export const storage = getStorage(app)
export const functions = getFunctions(app)
