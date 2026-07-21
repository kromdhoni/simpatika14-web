import { collection, addDoc, Timestamp } from 'firebase/firestore'
import { db } from './firebase'

export interface ActivityEntry {
  action: string
  detail: string
  uid: string
  nama: string
  role: string
  timestamp: Timestamp
}

/** Catat aktivitas ke Firestore collection `activityLog` */
export async function logActivity(action: string, detail: string) {
  try {
    const { useAuthStore } = await import('../store/authStore')
    const user = useAuthStore.getState().user
    await addDoc(collection(db, 'activityLog'), {
      action,
      detail,
      uid: user?.uid || 'unknown',
      nama: user?.nama || 'Sistem',
      role: user?.role || 'SISTEM',
      timestamp: Timestamp.now(),
      createdAt: Timestamp.now(),
    })
  } catch {
    // Silent — log activity tidak boleh nge-break fitur utama
  }
}
