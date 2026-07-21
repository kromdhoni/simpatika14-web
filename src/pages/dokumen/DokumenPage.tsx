import { useState, type ChangeEvent } from 'react'
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore'
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage'
import { db, storage } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'

interface Dokumen {
  id: string
  nama: string
  url: string
  storagePath: string
  tanggal: string
  ukuranKb: number
}

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

export default function DokumenPage() {
  const { data: list, loading } = useCollection<Dokumen>('dokumen')
  const [uploading, setUploading] = useState(false)
  const [progressLabel, setProgressLabel] = useState('')

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    setProgressLabel(`Mengunggah "${file.name}"...`)
    try {
      // Path unik agar tidak bentrok nama file yang sama
      const storagePath = `dokumen/${Date.now()}_${file.name}`
      const storageRef = ref(storage, storagePath)
      await uploadBytes(storageRef, file)
      const url = await getDownloadURL(storageRef)

      await addDoc(collection(db, 'dokumen'), {
        nama: file.name,
        url,
        storagePath,
        tanggal: todayStr(),
        ukuranKb: Math.round(file.size / 1024),
      })
    } catch (err) {
      alert('Gagal mengunggah dokumen. Coba lagi.')
      console.error(err)
    } finally {
      setUploading(false)
      setProgressLabel('')
      e.target.value = '' // reset input agar file sama bisa dipilih ulang
    }
  }

  async function handleDelete(row: Dokumen) {
    if (!confirm(`Hapus dokumen "${row.nama}"?`)) return
    try {
      await deleteObject(ref(storage, row.storagePath))
    } catch (err) {
      // Lanjutkan hapus record meski file storage sudah tidak ada (mis. terhapus manual)
      console.warn('File storage tidak ditemukan, lanjut hapus record:', err)
    }
    await deleteDoc(doc(db, 'dokumen', row.id))
  }

  const sorted = [...list].sort((a, b) => b.tanggal.localeCompare(a.tanggal))

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-display font-bold">Dokumen</h1>
        <label className="bg-brand-600 text-white text-sm px-3 py-1.5 rounded-lg cursor-pointer">
          {uploading ? 'Mengunggah...' : '+ Unggah'}
          <input type="file" className="hidden" onChange={handleFileChange} disabled={uploading} />
        </label>
      </div>

      {progressLabel && <p className="text-sm text-slate-500 mb-3">{progressLabel}</p>}
      {loading && <p className="text-sm text-slate-400">Memuat...</p>}
      {!loading && sorted.length === 0 && <p className="text-sm text-slate-400">Belum ada dokumen — unggah yang pertama.</p>}

      <div className="space-y-2">
        {sorted.map((d) => (
          <div key={d.id} className="flex justify-between items-center bg-white dark:bg-zinc-800 rounded-lg p-3 border border-slate-200 dark:border-zinc-700">
            <div className="min-w-0">
              <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-brand-700 dark:text-brand-500 font-medium truncate block">
                {d.nama}
              </a>
              <p className="text-xs text-slate-400">{d.tanggal} · {d.ukuranKb} KB</p>
            </div>
            <button onClick={() => handleDelete(d)} className="text-danger-500 text-sm shrink-0 ml-2">
              Hapus
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
