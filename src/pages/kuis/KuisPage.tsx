import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import { getCurrentTahunAjaran, getTahunAjaranOptions } from '../../lib/tahunAjaran'
import Modal from '../../components/Modal'
import type { Kuis, Mode } from './types'

interface Kelas {
  id: string
  nama: string
  tahunAjaran: string
}

const TAHUN_OPTIONS = getTahunAjaranOptions()
const MODE_TABS: { key: '' | Mode; label: string }[] = [
  { key: '', label: 'Semua' },
  { key: 'latihan', label: 'Latihan' },
  { key: 'ujian', label: 'Ujian' },
]

export default function KuisPage() {
  const { data: kuisList, loading } = useCollection<Kuis>('kuis')
  const { data: allKelas } = useCollection<Kelas>('kelas')
  const [filterTahun, setFilterTahun] = useState(getCurrentTahunAjaran())
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [judul, setJudul] = useState('')
  const [kelasId, setKelasId] = useState('')
  const [kelasList, setKelasList] = useState<string[]>([])
  const [deskripsi, setDeskripsi] = useState('')
  const [mode, setMode] = useState<Mode>('latihan')
  const [modeFilter, setModeFilter] = useState<'' | Mode>('')

  // Kuis dibatasi ke tahun ajaran yang difilter (lihat catatan tahunAjaran.ts)
  const kelasListData = allKelas.filter((k) => k.tahunAjaran === filterTahun)
  const kelasIdsInYear = new Set(kelasListData.map((k) => k.id))

  function getKuisInYear() {
    return kuisList.filter((k) => {
      if (k.kelasList && k.kelasList.length > 0) {
        return k.kelasList.some((id) => kelasIdsInYear.has(id))
      }
      return kelasIdsInYear.has(k.kelasId)
    })
  }

  const kuisInYear = getKuisInYear()
  const filteredKuis = kuisInYear.filter((k) => !modeFilter || k.mode === modeFilter)

  function getKelasNamaList(k: Kuis): string {
    if (k.kelasList && k.kelasList.length > 0) {
      return k.kelasList.map((id) => kelasListData.find((kl) => kl.id === id)?.nama ?? id).join(', ')
    }
    return k.kelasNama
  }

  function openAdd() {
    setEditingId(null)
    setJudul('')
    setKelasId(kelasListData[0]?.id ?? '')
    setKelasList([])
    setDeskripsi('')
    setModalOpen(true)
  }

  function openEdit(row: Kuis) {
    setEditingId(row.id)
    setJudul(row.judul)
    setKelasId(row.kelasId)
    setKelasList(row.kelasList || [])
    setDeskripsi(row.deskripsi)
    setMode(row.mode || 'latihan')
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const kelasNama = (() => {
      if (mode === 'ujian' && kelasList.length > 0) {
        return kelasList.map((id) => kelasListData.find((k) => k.id === id)?.nama ?? '').join(', ')
      }
      return kelasListData.find((k) => k.id === kelasId)?.nama ?? ''
    })()
    const payload: Record<string, any> = { judul, kelasId, kelasNama, deskripsi, mode }
    if (mode === 'ujian' && kelasList.length > 0) {
      payload.kelasList = kelasList
    }
    if (editingId) {
      await updateDoc(doc(db, 'kuis', editingId), payload)
    } else {
      await addDoc(collection(db, 'kuis'), payload)
    }
    setModalOpen(false)
  }

  async function handleDelete(row: Kuis) {
    if (confirm(`Hapus kuis "${row.judul}"? Soal & hasil pengerjaan di dalamnya juga akan tetap ada di database (tidak otomatis terhapus).`)) {
      await deleteDoc(doc(db, 'kuis', row.id))
    }
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-display font-bold">CBT / Ujian</h1>
        <button onClick={openAdd} disabled={kelasListData.length === 0} className="bg-brand-600 text-white text-sm px-3 py-1.5 rounded-lg disabled:opacity-50">
          + Tambah
        </button>
      </div>

      {kelasListData.length === 0 && !loading && (
        <p className="text-sm text-accent-600 mb-3">Tambahkan data Kelas terlebih dahulu.</p>
      )}

      {/* Mode Filter Tabs */}
      <div className="flex gap-1 mb-4">
        {MODE_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setModeFilter(tab.key)}
            className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${
              modeFilter === tab.key
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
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

      {loading && <p className="text-sm text-slate-400">Memuat...</p>}
      {!loading && filteredKuis.length === 0 && <p className="text-sm text-slate-400">Belum ada data — buat ujian atau latihan baru.</p>}

      <div className="space-y-2">
        {filteredKuis.map((k) => (
          <div key={k.id} className="bg-white dark:bg-zinc-800 rounded-lg p-3 border border-slate-200 dark:border-zinc-700">
            <div className="flex justify-between items-start">
              <div className="flex-1 min-w-0">
                <Link to={`/kuis/${k.id}`} className="font-medium text-brand-700 dark:text-brand-500">
                  {k.judul}
                </Link>
                <p className="text-sm text-slate-500 dark:text-zinc-400">{k.kelasNama}</p>
                {k.deskripsi && <p className="text-sm mt-1">{k.deskripsi}</p>}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    k.mode === 'ujian'
                      ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                      : 'bg-slate-100 text-slate-600 dark:bg-zinc-700 dark:text-zinc-300'
                  }`}>
                    {k.mode === 'ujian' ? 'Ujian' : 'Latihan'}
                  </span>
                  {k.mode === 'ujian' && k.durasiMenit && (
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                      ⏱ {k.durasiMenit} menit
                    </span>
                  )}
                  {k.mode === 'ujian' && k.passingSkor && (
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                      ✓ Lulus {k.passingSkor}%
                    </span>
                  )}
                </div>
              </div>
              <div className="flex gap-2 shrink-0 ml-3">
                <button onClick={() => openEdit(k)} className="text-brand-600 text-sm">Edit</button>
                <button onClick={() => handleDelete(k)} className="text-danger-500 text-sm">Hapus</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} title={editingId ? 'Edit CBT / Ujian' : 'Tambah CBT / Ujian'} onClose={() => setModalOpen(false)}>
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
            <label className="text-sm text-slate-600 dark:text-zinc-300">Kelas</label>
            {mode === 'ujian' ? (
              <div className="mt-1 space-y-1 max-h-40 overflow-y-auto border border-line dark:border-zinc-600 rounded-lg p-2">
                {kelasListData.map((k) => (
                  <label key={k.id} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={kelasList.includes(k.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setKelasList([...kelasList, k.id])
                        } else {
                          setKelasList(kelasList.filter((id) => id !== k.id))
                        }
                      }}
                      className="rounded border-line"
                    />
                    {k.nama}
                  </label>
                ))}
              </div>
            ) : (
              <select
                required
                value={kelasId}
                onChange={(e) => setKelasId(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
              >
                {kelasListData.map((k) => (
                  <option key={k.id} value={k.id}>{k.nama}</option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Deskripsi (opsional)</label>
            <textarea
              rows={2}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            >
              <option value="latihan">Latihan (ulangan harian)</option>
              <option value="ujian">Ujian / CBT (timer, passing grade)</option>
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
