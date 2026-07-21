import { useEffect, useState } from 'react'
import { collection, onSnapshot, type DocumentData } from 'firebase/firestore'
import { db } from './firebase'

// Hook generik — dipakai semua modul CRUD (Guru, Siswa, Kelas, dst) agar tidak
// duplikasi logic onSnapshot per modul (PRD §4.14 pola CRUD generik).
export function useCollection<T extends DocumentData>(path: string) {
  const [data, setData] = useState<(T & { id: string })[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, path),
      (snap) => {
        setData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) })))
        setLoading(false)
      },
      () => setLoading(false),
    )
    return unsub
  }, [path])

  return { data, loading }
}
