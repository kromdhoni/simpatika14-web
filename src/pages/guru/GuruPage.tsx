import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'

// Skema disederhanakan mengikuti data nyata yang tersedia: nama + email opsional.
// Field "email" dipakai untuk mencocokkan akun login dengan identitas guru saat presensi
// (lihat PresensiPage) — tanpa perlu Cloud Function/custom claim tambahan.
interface Guru {
  id: string
  nama: string
  email?: string
}

export default function GuruPage() {
  const { data: guruList, loading } = useCollection<Guru>('guru')
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')

  const filteredGuru = guruList.filter((g) => g.nama.toLowerCase().includes(search.toLowerCase()))

  function openAdd() {
    setEditingId(null)
    setNama('')
    setEmail('')
    setModalOpen(true)
  }

  function openEdit(row: Guru) {
    setEditingId(row.id)
    setNama(row.nama)
    setEmail(row.email ?? '')
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const payload = { nama, email: email || null }
    if (editingId) {
      await updateDoc(doc(db, 'guru', editingId), payload)
    } else {
      await addDoc(collection(db, 'guru'), payload)
    }
    setModalOpen(false)
  }

  async function handleDelete(row: Guru) {
    if (confirm(`Hapus data guru "${row.nama}"?`)) {
      await deleteDoc(doc(db, 'guru', row.id))
    }
  }

  return (
    <div className="page-enter">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-display font-bold">Data Guru</h1>
        <button onClick={openAdd} className="bg-brand-600 text-white text-sm px-3 py-1.5 rounded-lg">
          + Tambah
        </button>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Cari nama guru..."
        className="w-full mb-4 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
      />

      <DataTable
        columns={[
          { key: 'nama', label: 'Nama' },
          { key: 'email', label: 'Email' },
        ]}
        rows={filteredGuru}
        loading={loading}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <Modal open={modalOpen} title={editingId ? 'Edit Guru' : 'Tambah Guru'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Nama (dengan gelar)</label>
            <input
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">
              Email akun login (opsional — untuk linking presensi otomatis)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
