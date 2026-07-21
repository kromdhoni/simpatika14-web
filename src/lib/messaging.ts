import { getMessaging, getToken } from 'firebase/messaging'
import { doc, setDoc } from 'firebase/firestore'
import { app, db } from './firebase'

// >>> PERLU DIISI: VAPID key dari Firebase Console > Project Settings > <<<
// >>> Cloud Messaging > Web Push certificates > Generate key pair          <<<
const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined

export async function enablePushNotifications(uid: string): Promise<'granted' | 'denied' | 'unsupported' | 'no-vapid-key'> {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    return 'unsupported'
  }
  if (!VAPID_KEY) {
    console.warn('VITE_FIREBASE_VAPID_KEY belum diisi di .env — lihat lib/messaging.ts')
    return 'no-vapid-key'
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return 'denied'

  const messaging = getMessaging(app)
  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js')
  const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration })

  // Simpan token agar Cloud Function (sendPengumumanPush) tahu ke mana push dikirim.
  // Pakai token sebagai doc ID agar device yang sama tidak dobel tersimpan.
  await setDoc(doc(db, 'fcmTokens', token), { uid, token, updatedAt: new Date().toISOString() })

  return 'granted'
}
