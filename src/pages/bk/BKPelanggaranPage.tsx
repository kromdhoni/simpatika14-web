import { useState, useMemo, type FormEvent } from 'react'
import {
  collection,
  doc,
  writeBatch,
  increment,
  Timestamp,
  type WhereFilterOp,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import { usePagedQuery } from '../../lib/usePagedQuery'
import type { QueryFilter } from '../../lib/usePagedQuery'
import { useAuthStore } from '../../store/authStore'
import { exportToCsv } from '../../lib/exportCsv'
import Modal from '../../components/Modal'
import dayjs from 'dayjs'

// ─── Types ───────────────────────────────────────────────

interface Siswa {
  id: string
  nama: string
  nis?: string
  kelasId: string
  poinPelanggaran?: number
}

interface Kelas {
  id: string
  nama: string
  tingkat: string
  jurusan: string
}

interface Pelanggaran {
  id: string
  siswaId: string
  siswaNama: string
  kelasId: string
  kelasNama: string
  jenisPelanggaran: string
  kategori: string
  poin: number
  deskripsi: string
  tanggal: Timestamp
  dicatatOleh: string
  createdAt: Timestamp
}

// ─── Constants ───────────────────────────────────────────

const KATEGORI_OPTIONS = [
  { label: 'Ringan', value: 'Ringan', poin: 10 },
  { label: 'Sedang', value: 'Sedang', poin: 25 },
  { label: 'Berat', value: 'Berat', poin: 50 },
] as const

const TINGKAT_ORDER: Record<string, number> = { X: 0, XI: 1, XII: 2 }
const JURUSAN_ORDER: Record<string, number> = { TJKT: 0, TKRO: 1 }

// ─── Helpers ─────────────────────────────────────────────

function kategoriBadge(kat: string): string {
  switch (kat) {
    case 'Ringan':
      return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
    case 'Sedang':
      return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
    case 'Berat':
      return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
    default:
      return ''
  }
}

// ─── Page ────────────────────────────────────────────────

export default function BKPelanggaranPage() {
  const user = useAuthStore((s) => s.user)

  // ── Data ────────────────────────────────────────────
  const { data: kelasList } = useCollection<Kelas>('kelas')
  const { data: siswaList } = useCollection<Siswa>('siswa')

  // ── Filters ─────────────────────────────────────────
  const [filterKelas, setFilterKelas] = useState('')
  const [filterKategori, setFilterKategori] = useState('')
  const [filterDateStart, setFilterDateStart] = useState('')
  const [filterDateEnd, setFilterDateEnd] = useState('')

  const filters: QueryFilter[] = useMemo(() => {
    const result: QueryFilter[] = []
    if (filterKelas) {
      result.push({ fieldPath: 'kelasId', op: '==', value: filterKelas })
    }
    if (filterKategori) {
      result.push({ fieldPath: 'kategori', op: '==', value: filterKategori })
    }
    if (filterDateStart) {
      const d = new Date(filterDateStart)
      if (!isNaN(d.getTime())) {
        result.push({
          fieldPath: 'tanggal',
          op: '>=' as WhereFilterOp,
          value: Timestamp.fromDate(d),
        })
      }
    }
    if (filterDateEnd) {
      const d = new Date(filterDateEnd + 'T23:59:59')
      if (!isNaN(d.getTime())) {
        result.push({
          fieldPath: 'tanggal',
          op: '<=' as WhereFilterOp,
          value: Timestamp.fromDate(d),
        })
      }
    }
    return result
  }, [filterKelas, filterKategori, filterDateStart, filterDateEnd])

  const {
    data: pelanggaranList,
    loading: loadingPelanggaran,
    hasMore,
    loadMore,
    refresh,
  } = usePagedQuery<Pelanggaran>('bkPelanggaran', {
    collection: 'bkPelanggaran',
    filters,
    orderBy: { fieldPath: 'tanggal', direction: 'desc' },
    pageSize: 20,
  })

  // ── Modal state ─────────────────────────────────────
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [selectedPelanggaran, setSelectedPelanggaran] =
    useState<Pelanggaran | null>(null)

  // ── Form state ──────────────────────────────────────
  const [siswaSearch, setSiswaSearch] = useState('')
  const [selectedSiswa, setSelectedSiswa] = useState<Siswa | null>(null)
  const [jenisPelanggaran, setJenisPelanggaran] = useState('')
  const [kategori, setKategori] = useState('Ringan')
  const [deskripsi, setDeskripsi] = useState('')
  const [saving, setSaving] = useState(false)

  // ── Computed ────────────────────────────────────────
  const poin = KATEGORI_OPTIONS.find((k) => k.value === kategori)?.poin ?? 10

  const filteredSiswa = siswaList
    .filter(
      (s) =>
        !siswaSearch ||
        s.nama.toLowerCase().includes(siswaSearch.toLowerCase()) ||
        (s.nis && s.nis.includes(siswaSearch)),
    )
    .slice(0, 30)

  const sortedKelas = useMemo(() => {
    return [...kelasList].sort((a, b) => {
      const tDiff =
        (TINGKAT_ORDER[a.tingkat] ?? 99) - (TINGKAT_ORDER[b.tingkat] ?? 99)
      if (tDiff !== 0) return tDiff
      const jDiff =
        (JURUSAN_ORDER[a.jurusan] ?? 99) - (JURUSAN_ORDER[b.jurusan] ?? 99)
      if (jDiff !== 0) return jDiff
      return a.nama.localeCompare(b.nama)
    })
  }, [kelasList])

  const loading = loadingPelanggaran

  // ── Actions ─────────────────────────────────────────
  function resetForm() {
    setSiswaSearch('')
    setSelectedSiswa(null)
    setJenisPelanggaran('')
    setKategori('Ringan')
    setDeskripsi('')
  }

  function openAddModal() {
    resetForm()
    setAddModalOpen(true)
  }

  function openDetailModal(row: Pelanggaran) {
    setSelectedPelanggaran(row)
    setDetailModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!selectedSiswa || !user) return
    setSaving(true)

    try {
      const kelasNama =
        kelasList.find((k) => k.id === selectedSiswa.kelasId)?.nama ?? ''

      const batch = writeBatch(db)
      const docRef = doc(collection(db, 'bkPelanggaran'))

      batch.set(docRef, {
        siswaId: selectedSiswa.id,
        siswaNama: selectedSiswa.nama,
        kelasId: selectedSiswa.kelasId,
        kelasNama,
        jenisPelanggaran,
        kategori,
        poin,
        deskripsi,
        tanggal: Timestamp.now(),
        dicatatOleh: user.nama,
        createdAt: Timestamp.now(),
      })

      batch.update(doc(db, 'siswa', selectedSiswa.id), {
        poinPelanggaran: increment(poin),
      })

      await batch.commit()
      setAddModalOpen(false)
      refresh()
    } catch (err) {
      console.error('Gagal mencatat pelanggaran:', err)
      alert('Gagal mencatat pelanggaran. Silakan coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  function handleExportCsv() {
    const rows = pelanggaranList.map((p, i) => ({
      No: i + 1,
      Siswa: p.siswaNama,
      Kelas: p.kelasNama,
      'Jenis Pelanggaran': p.jenisPelanggaran,
      Kategori: p.kategori,
      Poin: p.poin,
      Tanggal: dayjs(p.tanggal.toDate()).format('DD/MM/YYYY'),
      'Dicatat Oleh': p.dicatatOleh,
    }))
    exportToCsv('pelanggaran_siswa', rows)
  }

  // ── Render ──────────────────────────────────────────
  return (
    <div className="page-enter">
      {/* ── Header ────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">
            Pelanggaran Siswa
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
            Catat dan kelola pelanggaran tata tertib siswa
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExportCsv}
            className="border border-line dark:border-zinc-600 text-sm px-3 py-1.5 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            Export CSV
          </button>
          <button
            onClick={openAddModal}
            className="bg-brand-600 text-white text-sm px-3 py-1.5 rounded-lg hover:bg-brand-700 transition-colors"
          >
            + Catat Pelanggaran
          </button>
        </div>
      </div>

      {/* ── Filter Bar ────────────────────────────── */}
      <div className="card mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1 block">
              Kelas
            </label>
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="w-full border border-line dark:border-zinc-600 rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="">Semua Kelas</option>
              {sortedKelas.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1 block">
              Kategori
            </label>
            <select
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              className="w-full border border-line dark:border-zinc-600 rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="">Semua Kategori</option>
              {KATEGORI_OPTIONS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1 block">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={filterDateStart}
              onChange={(e) => setFilterDateStart(e.target.value)}
              className="w-full border border-line dark:border-zinc-600 rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1 block">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={filterDateEnd}
              onChange={(e) => setFilterDateEnd(e.target.value)}
              className="w-full border border-line dark:border-zinc-600 rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>
      </div>

      {/* ── Data Table ────────────────────────────── */}
      <div className="card">
        {loading ? (
          <div className="space-y-2 p-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-10 bg-slate-100 dark:bg-zinc-700 rounded animate-pulse"
              />
            ))}
          </div>
        ) : pelanggaranList.length === 0 ? (
          <p className="text-sm text-slate-400 dark:text-zinc-500 py-8 text-center">
            {filterKelas || filterKategori || filterDateStart
              ? 'Tidak ada pelanggaran dengan filter yang dipilih.'
              : 'Belum ada catatan pelanggaran.'}
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Siswa</th>
                    <th>Kelas</th>
                    <th>Jenis</th>
                    <th>Kategori</th>
                    <th>Poin</th>
                    <th>Tanggal</th>
                    <th>Dicatat Oleh</th>
                    <th className="w-20">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {pelanggaranList.map((p, idx) => (
                    <tr key={p.id}>
                      <td className="text-slate-400 dark:text-zinc-500">
                        {idx + 1}
                      </td>
                      <td className="font-medium">{p.siswaNama}</td>
                      <td className="text-sm text-slate-500 dark:text-zinc-400">
                        {p.kelasNama}
                      </td>
                      <td className="text-sm">{p.jenisPelanggaran}</td>
                      <td>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${kategoriBadge(p.kategori)}`}
                        >
                          {p.kategori}
                        </span>
                      </td>
                      <td className="font-mono text-sm">{p.poin}</td>
                      <td className="text-sm text-slate-500 dark:text-zinc-400">
                        {dayjs(p.tanggal.toDate()).format('DD/MM/YYYY')}
                      </td>
                      <td className="text-sm text-slate-500 dark:text-zinc-400">
                        {p.dicatatOleh}
                      </td>
                      <td>
                        <button
                          onClick={() => openDetailModal(p)}
                          className="text-xs text-brand-600 border border-brand-300 dark:border-brand-600/40 px-2 py-1 rounded hover:bg-brand-50 dark:hover:bg-brand-900/20 transition-colors"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {hasMore && (
              <div className="flex justify-center py-4 border-t border-line dark:border-zinc-700">
                <button
                  onClick={loadMore}
                  className="text-sm text-brand-600 hover:text-brand-700 font-medium transition-colors"
                >
                  Muat Lebih Banyak
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Modal: Catat Pelanggaran Baru ───────────── */}
      <Modal
        open={addModalOpen}
        title="Catat Pelanggaran Baru"
        onClose={() => setAddModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Pilih Siswa */}
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">
              Cari Siswa
            </label>
            <input
              type="text"
              placeholder="Ketik nama atau NIS..."
              value={siswaSearch}
              onChange={(e) => {
                setSiswaSearch(e.target.value)
                setSelectedSiswa(null)
              }}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            {siswaSearch && !selectedSiswa && (
              <div className="mt-1 max-h-40 overflow-y-auto border border-line dark:border-zinc-600 rounded-lg">
                {filteredSiswa.length === 0 ? (
                  <p className="text-xs text-slate-400 p-2">
                    Siswa tidak ditemukan
                  </p>
                ) : (
                  filteredSiswa.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSelectedSiswa(s)
                        setSiswaSearch(s.nama)
                      }}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
                    >
                      {s.nama}
                      {s.nis ? ` (${s.nis})` : ''}
                    </button>
                  ))
                )}
              </div>
            )}
            {selectedSiswa && (
              <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                ✓ {selectedSiswa.nama} —{' '}
                {sortedKelas.find((k) => k.id === selectedSiswa.kelasId)
                  ?.nama || '-'}
              </p>
            )}
          </div>

          {/* Jenis Pelanggaran */}
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">
              Jenis Pelanggaran
            </label>
            <input
              required
              placeholder="Contoh: Terlambat, Membawa HP, dll"
              value={jenisPelanggaran}
              onChange={(e) => setJenisPelanggaran(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {/* Kategori */}
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">
              Kategori
            </label>
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {KATEGORI_OPTIONS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label} ({k.poin} poin)
                </option>
              ))}
            </select>
          </div>

          {/* Poin (auto-fill, read-only) */}
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">
              Poin
            </label>
            <div className="mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-900 text-sm font-mono">
              {poin}
            </div>
          </div>

          {/* Deskripsi */}
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">
              Deskripsi
            </label>
            <textarea
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              rows={3}
              placeholder="Deskripsi kejadian (opsional)"
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <button
            type="submit"
            disabled={!selectedSiswa || saving}
            className="w-full bg-brand-600 text-white py-2 rounded-lg font-medium hover:bg-brand-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? 'Menyimpan...' : 'Simpan Pelanggaran'}
          </button>
        </form>
      </Modal>

      {/* ── Modal: Detail Pelanggaran ──────────────── */}
      <Modal
        open={detailModalOpen}
        title="Detail Pelanggaran"
        onClose={() => setDetailModalOpen(false)}
      >
        {selectedPelanggaran && (
          <div className="space-y-3 text-sm">
            <div>
              <span className="text-slate-500 dark:text-zinc-400">Siswa</span>
              <p className="font-medium">{selectedPelanggaran.siswaNama}</p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-zinc-400">Kelas</span>
              <p>{selectedPelanggaran.kelasNama}</p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-zinc-400">
                Jenis Pelanggaran
              </span>
              <p className="font-medium">
                {selectedPelanggaran.jenisPelanggaran}
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-zinc-400">
                Kategori
              </span>
              <p>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${kategoriBadge(selectedPelanggaran.kategori)}`}
                >
                  {selectedPelanggaran.kategori}
                </span>
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-zinc-400">Poin</span>
              <p className="font-mono">{selectedPelanggaran.poin}</p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-zinc-400">
                Deskripsi
              </span>
              <p className="text-slate-600 dark:text-zinc-300">
                {selectedPelanggaran.deskripsi || '-'}
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-zinc-400">
                Tanggal
              </span>
              <p>
                {dayjs(selectedPelanggaran.tanggal.toDate()).format(
                  'DD/MM/YYYY',
                )}
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-zinc-400">
                Dicatat Oleh
              </span>
              <p>{selectedPelanggaran.dicatatOleh}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
