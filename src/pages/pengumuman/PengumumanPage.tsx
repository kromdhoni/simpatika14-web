import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'

interface Pengumuman {
  id: string
  judul: string
  isi: string
  tanggal: string
}

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

export default function PengumumanPage() {
  const { data: list, loading } = useCollection<Pengumuman>('pengumuman')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [judul, setJudul] = useState('')
  const [isi, setIsi] = useState('')

  function openAdd() {
    setEditingId(null)
    setJudul('')
    setIsi('')
    setModalOpen(true)
  }

  function openEdit(row: Pengumuman) {
    setEditingId(row.id)
    setJudul(row.judul)
    setIsi(row.isi)
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (editingId) {
      await updateDoc(doc(db, 'pengumuman', editingId), { judul, isi })
    } else {
      await addDoc(collection(db, 'pengumuman'), { judul, isi, tanggal: todayStr() })
    }
    setModalOpen(false)
  }

  async function handleDelete(row: Pengumuman) {
    if (confirm(`Hapus pengumuman "${row.judul}"?`)) {
      await deleteDoc(doc(db, 'pengumuman', row.id))
    }
  }

  const sorted = [...list].sort((a, b) => b.tanggal.localeCompare(a.tanggal))

  return (
    <div className="page-enter">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-display font-bold">Pengumuman</h1>
        <button onClick={openAdd} className="bg-brand-600 hover:bg-brand-700 active:scale-[0.97] text-white text-sm px-3 py-1.5 rounded-lg transition-all duration-150">
          + Tambah
        </button>
      </div>

      <DataTable
        columns={[
          { key: 'tanggal', label: 'Tanggal' },
          { key: 'judul', label: 'Judul' },
        ]}
        rows={sorted}
        loading={loading}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <Modal open={modalOpen} title={editingId ? 'Edit Pengumuman' : 'Tambah Pengumuman'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Judul</label>
            <input
              required
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Isi</label>
            <textarea
              required
              rows={4}
              value={isi}
              onChange={(e) => setIsi(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <button type="submit" className="w-full bg-brand-600 text-white py-2 rounded-lg font-medium">
            Simpan
          </button>
        </form>
      </Modal>
    </div>
  )
}
