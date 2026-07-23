import { useState, useEffect } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import { db } from './firebase'
import { useAuthStore } from '../store/authStore'
import type { Role } from './types'

/** Default permission per role — fallback jika belum ada di Firestore */
const DEFAULT_PERMS: Record<Role, string[]> = {
  KEPSEK: [
    'dashboard', 'data_guru', 'data_siswa', 'data_kelas', 'mapel',
    'jadwal', 'absensi', 'nilai', 'tugas', 'pengumuman', 'jurnal',
    'kuis', 'dokumen', 'laporan', 'export_data', 'pengaturan',
    'manage_users', 'manage_roles', 'backup', 'log_aktivitas',
    'inventaris',
  ],
  TU: [
    'dashboard', 'data_guru', 'data_siswa', 'data_kelas', 'mapel',
    'jadwal', 'kalender_akademik', 'absensi', 'pengumuman', 'laporan', 'export_data',
    'pengaturan', 'manage_users', 'backup', 'log_aktivitas', 'import_data',
    'inventaris',
  ],
  WALIKELAS: [
    'dashboard', 'data_siswa', 'absensi', 'nilai', 'tugas',
    'pengumuman', 'jurnal', 'laporan',
  ],
  GURU: [
    'dashboard', 'absensi', 'nilai', 'tugas', 'jurnal', 'kuis', 'laporan',
    'inventaris',
  ],
  SISWA: [
    'dashboard_siswa', 'absensi_siswa', 'nilai_siswa', 'jadwal_siswa', 'profil_siswa',
  ],
  BK: [
    'bk_dashboard', 'bk_pelanggaran', 'bk_konseling', 'bk_karir',
    'bk_angket', 'bk_homevisit',
  ],
}

// Cache — init sekali, reuse untuk semua komponen dalam satu sesi
let cachedPerms: Record<Role, string[]> | null = null

export async function loadPermissions(): Promise<Record<Role, string[]>> {
  if (cachedPerms) return cachedPerms

  try {
    const snap = await getDocs(collection(db, 'rolePermissions'))
    const data: Record<string, string[]> = { ...DEFAULT_PERMS }

    if (!snap.empty) {
      snap.forEach((d) => {
        const perms = d.data().permissions
        if (perms && Array.isArray(perms)) {
          data[d.id] = perms
        }
      })
    }

    // Pastikan semua role terisi
    for (const role of Object.keys(DEFAULT_PERMS)) {
      if (!data[role]) data[role] = DEFAULT_PERMS[role as Role]
    }

    cachedPerms = data as Record<Role, string[]>
    return cachedPerms
  } catch {
    return { ...DEFAULT_PERMS }
  }
}

/** Hook: cek apakah user punya permission tertentu */
export function usePermission() {
  const user = useAuthStore((s) => s.user)
  const [perms, setPerms] = useState<Record<Role, string[]> | null>(cachedPerms)

  useEffect(() => {
    if (cachedPerms) return // sudah di-cache
    loadPermissions().then(setPerms)
  }, [])

  function hasPermission(permKey: string): boolean {
    if (!user) return false
    if (user.role === 'KEPSEK') return true // KEPSEK punya akses semua
    if (!perms || !perms[user.role]) return false
    return perms[user.role].includes(permKey)
  }

  function hasAnyPermission(permKeys: string[]): boolean {
    return permKeys.some((k) => hasPermission(k))
  }

  // Reset cache (dipanggil setelah update role permissions)
  function resetCache() {
    cachedPerms = null
    loadPermissions().then(setPerms)
  }

  return { hasPermission, hasAnyPermission, resetCache, perms }
}

/** Helper sync (untuk non-hook context) */
export function checkPermissionSync(user: { role: Role }, permKey: string): boolean {
  if (user.role === 'KEPSEK') return true
  if (!cachedPerms || !cachedPerms[user.role]) return DEFAULT_PERMS[user.role]?.includes(permKey) ?? false
  return cachedPerms[user.role].includes(permKey)
}

// Ekspos untuk refresh cache dari luar (misal setelah simpan role di RolePermissionPage)
export function clearPermissionCache() {
  cachedPerms = null
}
