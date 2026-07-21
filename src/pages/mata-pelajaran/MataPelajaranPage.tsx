import { useCollection } from '../../lib/useCollection'
import { collection, addDoc, deleteDoc, doc, updateDoc, Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import { Plus, Pencil, Trash2 } from 'lucide-react'

interface Mapel {
  id: string
  nama: string
  kode?: string
  jurusan?: string
  createdAt?: Timestamp
}

export default function MataPelajaranPage() {
  const user = useAuthStore((s) => s.user)
  const { data, loading } = useCollection<Mapel>('mataPelajaran')
  const [form, setForm] = useState({ nama: '', kode: '', jurusan: '' })
  const [editId, setEditId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.nama.trim()) return
    const payload = { ...form, createdAt: Timestamp.now(), createdByUid: user?.uid || '' }
    if (editId) {
      await updateDoc(doc(db, 'mataPelajaran', editId), payload)
    } else {
      await addDoc(collection(db, 'mataPelajaran'), payload)
    }
    setForm({ nama: '', kode: '', jurusan: '' })
    setEditId(null)
    setOpen(false)
  }

  async function handleDelete(id: string) {
    if (confirm('Hapus mata pelajaran ini?')) await deleteDoc(doc(db, 'mataPelajaran', id))
  }

  function handleEdit(item: Mapel) {
    setForm({ nama: item.nama, kode: item.kode || '', jurusan: item.jurusan || '' })
    setEditId(item.id)
    setOpen(true)
  }

  return (
    <div className="page-enter">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Mata Pelajaran</h1>
          <p className="text-sm text-slate-500 mt-0.5">Kelola data mata pelajaran</p>
        </div>
        <button
          onClick={() => { setForm({ nama: '', kode: '', jurusan: '' }); setEditId(null); setOpen(true) }}
          className="flex items-center gap-2 bg-brand-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-600 transition-colors"
        >
          <Plus size={16} /> Tambah Mapel
        </button>
      </div>

      {/* Modal */}
      {open && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{editId ? 'Edit' : 'Tambah'} Mata Pelajaran</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                placeholder="Nama Mata Pelajaran"
                className="w-full border border-line rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                required
              />
              <input
                placeholder="Kode (opsional)"
                className="w-full border border-line rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                value={form.kode}
                onChange={(e) => setForm({ ...form, kode: e.target.value })}
              />
              <select
                className="w-full border border-line rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
                value={form.jurusan}
                onChange={(e) => setForm({ ...form, jurusan: e.target.value })}
              >
                <option value="">Semua Jurusan</option>
                <option value="TJKT">TJKT</option>
                <option value="TKRO">TKRO</option>
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">Batal</button>
                <button type="submit" className="px-4 py-2 text-sm bg-brand-500 text-white rounded-lg hover:bg-brand-600">{editId ? 'Simpan' : 'Tambah'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card">
        {loading ? (
          <div className="space-y-2">
            {[1,2,3].map(i => <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />)}
          </div>
        ) : data.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">Belum ada mata pelajaran.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Kode</th>
                  <th>Jurusan</th>
                  <th className="w-24">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.map((item) => (
                  <tr key={item.id} className="animate-table-row">
                    <td className="font-medium">{item.nama}</td>
                    <td>{item.kode || '-'}</td>
                    <td>{item.jurusan || '-'}</td>
                    <td>
                      <div className="flex gap-1">
                        <button onClick={() => handleEdit(item)} className="p-1.5 text-slate-400 hover:text-brand-600 rounded"><Pencil size={14} /></button>
                        <button onClick={() => handleDelete(item.id)} className="p-1.5 text-slate-400 hover:text-red-600 rounded"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
