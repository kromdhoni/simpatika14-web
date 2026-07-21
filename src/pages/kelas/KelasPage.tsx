import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import { getCurrentTahunAjaran, getTahunAjaranOptions } from '../../lib/tahunAjaran'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'

interface Kelas {
  id: string
  nama: string // contoh: "XI TJKT", "XII TKRO 1"
  tahunAjaran: string // contoh: "2025/2026" — lihat catatan di lib/tahunAjaran.ts
}

const TAHUN_OPTIONS = getTahunAjaranOptions()
const TINGKAT_ORDER: Record<string, number> = { X: 0, XI: 1, XII: 2 }
const JURUSAN_ORDER: Record<string, number> = { TJKT: 0, TKRO: 1 }

/** Parse "X TJKT" → {tingkat:"X", jurusan:"TJKT", nomor:0}. "X TKRO 2" → {tingkat:"X", jurusan:"TKRO", nomor:2} */
function sortKey(nama: string): string {
  const parts = nama.split(' ')
  const tingkat = TINGKAT_ORDER[parts[0]] ?? 99
  const jurusan = parts[1] ? (JURUSAN_ORDER[parts[1]] ?? 99) : 99
  const nomor = parseInt(parts[2], 10) || 0
  return `${String(tingkat).padStart(2, '0')}-${String(jurusan).padStart(2, '0')}-${String(nomor).padStart(3, '0')}`
}

export default function KelasPage() {
  const { data: allKelas, loading } = useCollection<Kelas>('kelas')
  const [filterTahun, setFilterTahun] = useState(getCurrentTahunAjaran())
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [nama, setNama] = useState('')
  const [tahunAjaran, setTahunAjaran] = useState(getCurrentTahunAjaran())

  // Filter by tahun + sort by tingkat→jurusan→nomor
  const kelasList = allKelas
    .filter((k) => k.tahunAjaran === filterTahun)
    .sort((a, b) => sortKey(a.nama).localeCompare(sortKey(b.nama)))

  function openAdd() {
    setEditingId(null)
    setNama('')
    setTahunAjaran(filterTahun)
    setModalOpen(true)
  }

  function openEdit(row: Kelas) {
    setEditingId(row.id)
    setNama(row.nama)
    setTahunAjaran(row.tahunAjaran)
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const payload = { nama, tahunAjaran }
    if (editingId) {
      await updateDoc(doc(db, 'kelas', editingId), payload)
    } else {
      await addDoc(collection(db, 'kelas'), payload)
    }
    setModalOpen(false)
  }

  async function handleDelete(row: Kelas) {
    if (confirm(`Hapus kelas "${row.nama}" (${row.tahunAjaran})? Siswa di kelas ini tidak otomatis terhapus.`)) {
      await deleteDoc(doc(db, 'kelas', row.id))
    }
  }

  return (
    <div className="page-enter">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-display font-bold">Data Kelas</h1>
        <button onClick={openAdd} className="bg-brand-600 text-white text-sm px-3 py-1.5 rounded-lg">
          + Tambah
        </button>
      </div>

      <div className="mb-4">
        <label className="text-sm text-slate-600 dark:text-zinc-300">Tahun Ajaran</label>
        <select
          value={filterTahun}
          onChange={(e) => setFilterTahun(e.target.value)}
          className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
        >
          {TAHUN_OPTIONS.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      <DataTable
        columns={[{ key: 'nama', label: 'Nama Kelas' }]}
        rows={kelasList}
        loading={loading}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <Modal open={modalOpen} title={editingId ? 'Edit Kelas' : 'Tambah Kelas'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Nama Kelas</label>
            <input
              required
              placeholder="XI TJKT"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Tahun Ajaran</label>
            <select
              value={tahunAjaran}
              onChange={(e) => setTahunAjaran(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            >
              {TAHUN_OPTIONS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="w-full bg-brand-600 text-white py-2 rounded-lg font-medium">
            Simpan
          </button>
        </form>
      </Modal>
    </div>
  )
}
