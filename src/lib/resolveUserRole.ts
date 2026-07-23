import { doc, getDoc } from 'firebase/firestore'
import { db } from './firebase'
import type { Role } from './types'

/**
 * Resolve user role dari beberapa sumber secara berurutan:
 * 1. Custom claims Firebase Auth (untuk admin/guru/TU/Kepsek yang dibuat via Console/Firebase Admin)
 * 2. Firestore document `users/{uid}` (untuk siswa yang akunnya dibuat dari aplikasi)
 * 3. Email pattern `{nis}@ypm14.com` → SISWA (fallback jika tidak ditemukan)
 */
export async function resolveUserRole(
  uid: string,
  email: string,
  claimsRole: string | undefined,
): Promise<Role> {
  // 1. Custom claims
  const validRoles = ['KEPSEK', 'GURU', 'WALIKELAS', 'TU', 'SISWA', 'BK'] as const

  if (claimsRole && validRoles.includes(claimsRole as any)) {
    return claimsRole as Role
  }

  // 2. Firestore users/{uid}
  try {
    const snap = await getDoc(doc(db, 'users', uid))
    if (snap.exists()) {
      const role = snap.data().role as string
      if (role && validRoles.includes(role as any)) {
        return role as Role
      }
    }
  } catch {
    // fallback
  }

  // 3. Email pattern — NIS@ypm14.com → SISWA
  if (email.endsWith('@ypm14.com')) {
    return 'SISWA'
  }

  // 4. Default
  return 'GURU'
}
