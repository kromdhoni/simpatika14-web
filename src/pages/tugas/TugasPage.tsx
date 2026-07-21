import { useState } from 'react'
import { useCollection } from '../../lib/useCollection'
import { collection, addDoc, deleteDoc, doc, Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'
import { ClipboardList, Plus, Trash2, Clock } from 'lucide-react'
import Modal from '../../components/Modal'

interface Tugas {
  id: string
  judul: string
  deskripsi?: string
  kelasId: string
  mapel?: string
  deadline?: string
  status: string
  createdAt: Timestamp
}

interface Kelas { id: string; nama: string; jurusan: string; tingkat: string }

export default function TugasPage() {
  const user = useAuthStore((s) => s.user)
  const { data: tugasList, loading } = useCollection<Tugas>('tugas')
  const { data: kelasList } = useCollection<Kelas>('kelas')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ judul: '', deskripsi: '', kelasId: '', mapel: '', deadline: '' })

  const sortedKelas = [...kelasList].sort((a, b) => {
    const tOrder: Record<string, number> = { X: 0, XI: 1, XII: 2 }
    const tDiff = (tOrder[a.tingkat] ?? 99) - (tOrder[b.tingkat] ?? 99)
    if (tDiff !== 0) return tDiff
    return (a.jurusan === 'TJKT' ? 0 : 1) - (b.jurusan === 'TJKT' ? 0 : 1)
  })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.judul.trim()) return
    await addDoc(collection(db, 'tugas'), {
      ...form,
      status: 'aktif',
      createdByUid: user?.uid || '',
      createdAt: Timestamp.now(),
    })
    setForm({ judul: '', deskripsi: '', kelasId: '', mapel: '', deadline: '' })
    setOpen(false)
  }

  async function handleDelete(id: string) {
    if (confirm('Hapus tugas ini?')) await deleteDoc(doc(db, 'tugas', id))
  }

  const aktifTugas = tugasList.filter((t) => t.status === 'aktif')

  return (
    <div className="page-enter">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Tugas</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Kelola tugas siswa</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 bg-brand-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-600"
        >
          <Plus size={16} /> Tambah Tugas
        </button>
      </div>

      <Modal open={open} title="Tambah Tugas" onClose={() => setOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input placeholder="Judul Tugas" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500" value={form.judul} onChange={(e) => setForm({...form, judul: e.target.value})} required />
          <textarea placeholder="Deskripsi (opsional)" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500" rows={2} value={form.deskripsi} onChange={(e) => setForm({...form, deskripsi: e.target.value})} />
          <select className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500" value={form.kelasId} onChange={(e) => setForm({...form, kelasId: e.target.value})}>
            <option value="">Pilih Kelas</option>
            {sortedKelas.map((k) => <option key={k.id} value={k.id}>{k.tingkat} {k.jurusan} {k.nama}</option>)}
          </select>
          <input placeholder="Mata Pelajaran" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500" value={form.mapel} onChange={(e) => setForm({...form, mapel: e.target.value})} />
          <input type="date" className="w-full border border-line rounded-lg px-3 py-2 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500" value={form.deadline} onChange={(e) => setForm({...form, deadline: e.target.value})} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 text-sm text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-700 rounded-lg">Batal</button>
            <button type="submit" className="px-4 py-2 text-sm bg-brand-500 text-white rounded-lg hover:bg-brand-600">Tambah</button>
          </div>
        </form>
      </Modal>

      <div className="space-y-3">
        {loading ? (
          [1,2,3].map(i => <div key={i} className="h-20 bg-slate-100 dark:bg-zinc-700 rounded-xl animate-pulse" />)
        ) : aktifTugas.length === 0 ? (
          <div className="card text-center py-10">
            <ClipboardList size={40} className="mx-auto text-slate-300 dark:text-zinc-600 mb-2" />
            <p className="text-sm text-slate-400 dark:text-zinc-500">Belum ada tugas.</p>
          </div>
        ) : (
          aktifTugas.map((t) => (
            <div key={t.id} className="card flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-slate-800 dark:text-zinc-100">{t.judul}</h3>
                  <span className="badge-blue">{t.mapel || '-'}</span>
                </div>
                {t.deskripsi && <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1 line-clamp-2">{t.deskripsi}</p>}
                <div className="flex items-center gap-3 mt-2 text-xs text-slate-400 dark:text-zinc-500">
                  <span>{sortedKelas.find(k => k.id === t.kelasId)?.nama || '-'}</span>
                  {t.deadline && <span className="flex items-center gap-1"><Clock size={12} /> {t.deadline}</span>}
                </div>
              </div>
              <button onClick={() => handleDelete(t.id)} className="p-1.5 text-slate-300 dark:text-zinc-600 hover:text-red-500 rounded shrink-0"><Trash2 size={16} /></button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
