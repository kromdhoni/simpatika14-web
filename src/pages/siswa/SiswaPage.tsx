import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import { usePagedQuery } from '../../lib/usePagedQuery'
import { getCurrentTahunAjaran, getTahunAjaranOptions } from '../../lib/tahunAjaran'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'
import { ChevronDown } from 'lucide-react'

interface Kelas {
  id: string
  nama: string
  tahunAjaran: string
}

interface Siswa {
  id: string
  nama: string
  kelasId: string
  kelasNama: string
}

const TAHUN_OPTIONS = getTahunAjaranOptions()
const TINGKAT_ORDER: Record<string, number> = { X: 0, XI: 1, XII: 2 }
const JURUSAN_ORDER: Record<string, number> = { TJKT: 0, TKRO: 1 }

function kelasSortKey(nama: string): string {
  const parts = nama.split(' ')
  const tingkat = TINGKAT_ORDER[parts[0]] ?? 99
  const jurusan = parts[1] ? (JURUSAN_ORDER[parts[1]] ?? 99) : 99
  const nomor = parseInt(parts[2], 10) || 0
  return `${String(tingkat).padStart(2, '0')}-${String(jurusan).padStart(2, '0')}-${String(nomor).padStart(3, '0')}`
}

type SortField = 'nama' | 'kelasNama'
type SortDir = 'asc' | 'desc'

export default function SiswaPage() {
  const { data: siswaList, loading, hasMore, loadMore } = usePagedQuery<Siswa>('siswa', {
    orderBy: { fieldPath: 'nama', direction: 'asc' },
    pageSize: 200,
  })
  const { data: allKelas } = useCollection<Kelas>('kelas')
  const [filterTahun, setFilterTahun] = useState(getCurrentTahunAjaran())
  const [filterKelasId, setFilterKelasId] = useState('')
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<SortField>('nama')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [nama, setNama] = useState('')
  const [kelasId, setKelasId] = useState('')

  // Kelas untuk tahun yang difilter, di-sort
  const kelasOptions = allKelas
    .filter((k) => k.tahunAjaran === filterTahun)
    .sort((a, b) => kelasSortKey(a.nama).localeCompare(kelasSortKey(b.nama)))

  const kelasIdsInYear = new Set(kelasOptions.map((k) => k.id))

  // Filter + search + sort
  const processed = siswaList
    .filter((s) => {
      if (!kelasIdsInYear.has(s.kelasId)) return false
      if (filterKelasId && s.kelasId !== filterKelasId) return false
      if (search && !s.nama.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
    .sort((a, b) => {
      const aVal = a[sortField].toLowerCase()
      const bVal = b[sortField].toLowerCase()
      const cmp = aVal.localeCompare(bVal, 'id')
      return sortDir === 'asc' ? cmp : -cmp
    })

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  function openAdd() {
    setEditingId(null)
    setNama('')
    setKelasId(kelasOptions[0]?.id ?? '')
    setModalOpen(true)
  }

  function openEdit(row: Siswa) {
    setEditingId(row.id)
    setNama(row.nama)
    setKelasId(row.kelasId)
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const kelasNama = allKelas.find((k) => k.id === kelasId)?.nama ?? ''
    const payload = { nama, kelasId, kelasNama }
    if (editingId) {
      await updateDoc(doc(db, 'siswa', editingId), payload)
    } else {
      await addDoc(collection(db, 'siswa'), payload)
    }
    setModalOpen(false)
  }

  async function handleDelete(row: Siswa) {
    if (confirm(`Hapus data siswa "${row.nama}"?`)) {
      await deleteDoc(doc(db, 'siswa', row.id))
    }
  }

  return (
    <div className="page-enter">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-display font-bold">Data Siswa</h1>
        <button
          onClick={openAdd}
          disabled={kelasOptions.length === 0}
          className="bg-brand-600 text-white text-sm px-3 py-1.5 rounded-lg disabled:opacity-50"
        >
          + Tambah
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-4">
        <div>
          <label className="text-sm text-slate-600 dark:text-zinc-300">Tahun Ajaran</label>
          <select
            value={filterTahun}
            onChange={(e) => { setFilterTahun(e.target.value); setFilterKelasId('') }}
            className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
          >
            {TAHUN_OPTIONS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-sm text-slate-600 dark:text-zinc-300">Filter Kelas</label>
          <select
            value={filterKelasId}
            onChange={(e) => setFilterKelasId(e.target.value)}
            className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
          >
            <option value="">Semua Kelas</option>
            {kelasOptions.map((k) => (
              <option key={k.id} value={k.id}>{k.nama}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-sm text-slate-600 dark:text-zinc-300">Cari Nama</label>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ketik nama..."
            className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
          />
        </div>
      </div>

      {kelasOptions.length === 0 && !loading && (
        <p className="text-sm text-accent-600 mb-3">
          Belum ada Kelas untuk tahun ajaran {filterTahun}. Tambahkan di menu Kelas dulu.
        </p>
      )}

      <p className="text-xs text-slate-400 mb-2">{processed.length} siswa ditemukan</p>

      <DataTable
        columns={[
          { key: 'nama', label: 'Nama' },
          { key: 'kelasNama', label: 'Kelas' },
        ]}
        rows={processed}
        loading={loading}
        onEdit={openEdit}
        onDelete={handleDelete}
        sortKey={sortField}
        sortDir={sortDir}
        onSort={(key) => toggleSort(key as SortField)}
      />

      {hasMore && (
        <div className="flex justify-center mt-4">
          <button
            onClick={loadMore}
            disabled={loading}
            className="flex items-center gap-1.5 text-sm text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 font-medium transition-colors duration-150 disabled:opacity-50"
          >
            <ChevronDown size={16} /> Load More
          </button>
        </div>
      )}

      <Modal open={modalOpen} title={editingId ? 'Edit Siswa' : 'Tambah Siswa'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Nama</label>
            <input
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Kelas ({filterTahun})</label>
            <select
              required
              value={kelasId}
              onChange={(e) => setKelasId(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            >
              {kelasOptions.map((k) => (
                <option key={k.id} value={k.id}>{k.nama}</option>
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
