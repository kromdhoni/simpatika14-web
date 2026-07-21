import { useEffect, useState } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'

export interface SiswaProfile {
  nis: string
  nama: string
  kelasId: string
  kelasNama?: string
  authUid?: string
  [key: string]: unknown
}

/**
 * Hook untuk mengambil data profil siswa.
 * NIS di-parse dari auth email `{nis}@ypm14.com`.
 * Data lengkap dari Firestore `siswa/{nis}`.
 */
export function useSiswaProfile() {
  const user = useAuthStore((s) => s.user)
  const [profile, setProfile] = useState<SiswaProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user || user.role !== 'SISWA') {
      setLoading(false)
      return
    }

    // Parse NIS dari email: {nis}@ypm14.com
    const email = user.email ?? ''
    const nis = email.split('@')[0]
    if (!nis) {
      setError('Email tidak valid')
      setLoading(false)
      return
    }

    getDoc(doc(db, 'siswa', nis))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data()
          setProfile({
            nis,
            nama: data.nama || user.nama || 'Siswa',
            kelasId: data.kelasId || '',
            kelasNama: data.kelasNama || data.namaKelas || '',
            authUid: data.authUid || '',
            ...data,
          } as SiswaProfile)
        } else {
          // Fallback: data dari auth saja
          setProfile({
            nis,
            nama: user.nama || 'Siswa',
            kelasId: '',
            authUid: user.uid,
          })
        }
        setLoading(false)
      })
      .catch((err) => {
        setError(err.message || 'Gagal memuat data siswa')
        setLoading(false)
      })
  }, [user])

  return { profile, loading, error }
}
