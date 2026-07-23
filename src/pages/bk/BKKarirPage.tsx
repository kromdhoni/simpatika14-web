import { useState, useMemo } from 'react'
import { collection, addDoc, deleteDoc, doc, Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { logActivity } from '../../lib/activityLog'
import { usePagedQuery } from '../../lib/usePagedQuery'
import { useCollection } from '../../lib/useCollection'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'
import ModalBimbinganKarir, {
  type BimbinganKarirData,
} from '../../components/bk/ModalBimbinganKarir'
import { Plus, Search } from 'lucide-react'

// ─── Types ───────────────────────────────────────────────

interface Siswa {
  id: string
  nama: string
  kelasId: string
  nis?: string
}

interface Kelas {
  id: string
  nama: string
  jurusan: string
  tingkat: string
}

interface BimbinganKarirRow {
  id: string
  siswaId: string
  siswaNama: string
  kelasId: string
  tanggal: Timestamp
  topik: string
  rekomendasi?: string
  tindakLanjut?: string
  dicatatOleh?: string
  createdAt?: Timestamp
}

interface Alumni {
  id: string
  siswaId: string
  siswaNama: string
  nis: string
  tahunLulus: number
  jenisKelanjutan: 'PTN' | 'PTS' | 'Kerja' | 'Wirausaha'
  namaInstitusi: string
  createdAt: Timestamp
}

interface AlumniForm {
  siswaId: string
  siswaNama: string
  nis: string
  tahunLulus: number
  jenisKelanjutan: Alumni['jenisKelanjutan']
  namaInstitusi: string
}

const JENIS_KELANJUTAN_OPTIONS: Alumni['jenisKelanjutan'][] = [
  'PTN',
  'PTS',
  'Kerja',
  'Wirausaha',
]

const TOPIK_LABEL: Record<string, string> = {
  Karir: 'Karir',
  Kuliah: 'Kuliah',
  Pekerjaan: 'Pekerjaan',
  'Minat Bakat': 'Minat Bakat',
  Lainnya: 'Lainnya',
}

// ─── Helpers ─────────────────────────────────────────────

function formatDate(ts: Timestamp | undefined): string {
  if (!ts?.toDate) return '-'
  return ts.toDate().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// ─── Page ────────────────────────────────────────────────

export default function BKKarirPage() {
  // ── Tab state ──────────────────────────────────────
  const [tab, setTab] = useState<'karir' | 'alumni'>('karir')

  // ── Shared data ────────────────────────────────────
  const { data: siswaList } = useCollection<Siswa>('siswa')
  const { data: kelasList } = useCollection<Kelas>('kelas')

  // ── Tab 1: Bimbingan Karir ─────────────────────────
  const [kelasFilter, setKelasFilter] = useState('')
  const [dateStart, setDateStart] = useState('')
  const [dateEnd, setDateEnd] = useState('')

  const karirFilters = useMemo(() => {
    const f: { fieldPath: string; op: any; value: any }[] = []
    if (kelasFilter) f.push({ fieldPath: 'kelasId', op: '==', value: kelasFilter })
    if (dateStart) f.push({ fieldPath: 'tanggal', op: '>=', value: Timestamp.fromDate(new Date(dateStart)) })
    if (dateEnd) f.push({ fieldPath: 'tanggal', op: '<=', value: Timestamp.fromDate(new Date(dateEnd + 'T23:59:59')) })
    return f
  }, [kelasFilter, dateStart, dateEnd])

  const {
    data: karirList,
    loading: loadingKarir,
    hasMore: moreKarir,
    loadMore: loadMoreKarir,
    refresh: refreshKarir,
  } = usePagedQuery<BimbinganKarirRow>('bkBimbinganKarir', {
    collection: 'bkBimbinganKarir',
    filters: karirFilters,
    orderBy: { fieldPath: 'createdAt', direction: 'desc' },
    pageSize: 20,
  })

  const [modalKarirOpen, setModalKarirOpen] = useState(false)
  const [editKarir, setEditKarir] = useState<BimbinganKarirData | null>(null)
  const [detailKarir, setDetailKarir] = useState<BimbinganKarirRow | null>(null)

  function openCreateKarir() {
    setEditKarir(null)
    setModalKarirOpen(true)
  }

  function openEditKarir(row: BimbinganKarirRow) {
    setEditKarir(row as BimbinganKarirData)
    setModalKarirOpen(true)
  }

  async function handleDeleteKarir(row: BimbinganKarirRow) {
    if (!confirm(`Hapus sesi bimbingan untuk ${row.siswaNama}?`)) return
    try {
      await deleteDoc(doc(db, 'bkBimbinganKarir', row.id))
      await logActivity('delete_bimbingan_karir', `Hapus sesi bimbingan karir: ${row.siswaNama}`)
      refreshKarir()
    } catch (err: any) {
      alert('Gagal menghapus: ' + (err?.message || 'error'))
    }
  }

  // ── Tab 2: Data Alumni ───────────────────────────
  const [tahunFilter, setTahunFilter] = useState('')
  const [alumniSearch, setAlumniSearch] = useState('')

  const alumniFilters = useMemo(() => {
    const f: { fieldPath: string; op: any; value: any }[] = []
    if (tahunFilter) f.push({ fieldPath: 'tahunLulus', op: '==', value: parseInt(tahunFilter) })
    return f
  }, [tahunFilter])

  const {
    data: alumniList,
    loading: loadingAlumni,
    hasMore: moreAlumni,
    loadMore: loadMoreAlumni,
    refresh: refreshAlumni,
  } = usePagedQuery<Alumni>('bkAlumni', {
    collection: 'bkAlumni',
    filters: alumniFilters,
    orderBy: { fieldPath: 'tahunLulus', direction: 'desc' },
    pageSize: 20,
  })

  const filteredAlumni = useMemo(() => {
    if (!alumniSearch) return alumniList
    const q = alumniSearch.toLowerCase()
    return alumniList.filter(
      (a) =>
        a.siswaNama?.toLowerCase().includes(q) ||
        a.nis?.toLowerCase().includes(q) ||
        a.namaInstitusi?.toLowerCase().includes(q),
    )
  }, [alumniList, alumniSearch])

  // Alumni modal
  const [modalAlumniOpen, setModalAlumniOpen] = useState(false)
  const [alumniForm, setAlumniForm] = useState<AlumniForm>({
    siswaId: '',
    siswaNama: '',
    nis: '',
    tahunLulus: new Date().getFullYear(),
    jenisKelanjutan: 'PTN',
    namaInstitusi: '',
  })
  const [savingAlumni, setSavingAlumni] = useState(false)
  const [alumniError, setAlumniError] = useState<string | null>(null)

  function openCreateAlumni() {
    setAlumniForm({
      siswaId: '',
      siswaNama: '',
      nis: '',
      tahunLulus: new Date().getFullYear(),
      jenisKelanjutan: 'PTN',
      namaInstitusi: '',
    })
    setAlumniError(null)
    setModalAlumniOpen(true)
  }

  function handleAlumniSiswaChange(siswaId: string) {
    const siswa = siswaList.find((s) => s.id === siswaId)
    setAlumniForm({
      ...alumniForm,
      siswaId,
      siswaNama: siswa?.nama || '',
      nis: '',
    })
  }

  async function handleAlumniSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!alumniForm.siswaId || !alumniForm.namaInstitusi.trim()) return
    setSavingAlumni(true)
    setAlumniError(null)

    try {
      await addDoc(collection(db, 'bkAlumni'), {
        siswaId: alumniForm.siswaId,
        siswaNama: alumniForm.siswaNama,
        nis: alumniForm.nis,
        tahunLulus: alumniForm.tahunLulus,
        jenisKelanjutan: alumniForm.jenisKelanjutan,
        namaInstitusi: alumniForm.namaInstitusi,
        createdAt: Timestamp.now(),
      })
      await logActivity(
        'create_alumni',
        `Tambah data alumni: ${alumniForm.siswaNama} — ${alumniForm.namaInstitusi}`,
      )
      setModalAlumniOpen(false)
      refreshAlumni()
    } catch (err: any) {
      setAlumniError(err?.message || 'Gagal menyimpan data alumni')
    } finally {
      setSavingAlumni(false)
    }
  }

  async function handleDeleteAlumni(row: Alumni) {
    if (!confirm(`Hapus data alumni ${row.siswaNama}?`)) return
    try {
      await deleteDoc(doc(db, 'bkAlumni', row.id))
      await logActivity('delete_alumni', `Hapus data alumni: ${row.siswaNama}`)
      refreshAlumni()
    } catch (err: any) {
      alert('Gagal menghapus: ' + (err?.message || 'error'))
    }
  }

  // ── Render helpers ───────────────────────────────

  function kelasLabel(kelasId: string): string {
    const k = kelasList.find((kl) => kl.id === kelasId)
    return k ? `${k.tingkat} ${k.jurusan} ${k.nama}` : '-'
  }

  // ── Render ─────────────────────────────────────────

  return (
    <div className="page-enter space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">
          Bimbingan Karir
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
          Bimbingan karir, minat bakat, dan data alumni
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-line dark:border-zinc-700">
        <button
          onClick={() => setTab('karir')}
          className={`px-5 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
            tab === 'karir'
              ? 'border-brand-600 text-brand-600'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200'
          }`}
        >
          Bimbingan Karir
        </button>
        <button
          onClick={() => setTab('alumni')}
          className={`px-5 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
            tab === 'alumni'
              ? 'border-brand-600 text-brand-600'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200'
          }`}
        >
          Data Alumni
        </button>
      </div>

      {/* ────── TAB 1: Bimbingan Karir ────── */}
      {tab === 'karir' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* Filter Kelas */}
              <select
                value={kelasFilter}
                onChange={(e) => setKelasFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
              >
                <option value="">Semua Kelas</option>
                {kelasList.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.tingkat} {k.jurusan} {k.nama}
                  </option>
                ))}
              </select>

              {/* Filter Tanggal */}
              <input
                type="date"
                value={dateStart}
                onChange={(e) => setDateStart(e.target.value)}
                className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
                title="Tanggal Mulai"
              />
              <span className="text-xs text-slate-400">s/d</span>
              <input
                type="date"
                value={dateEnd}
                onChange={(e) => setDateEnd(e.target.value)}
                className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
                title="Tanggal Akhir"
              />
            </div>

            <button
              onClick={openCreateKarir}
              className="flex items-center gap-2 bg-brand-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors shrink-0"
            >
              <Plus size={16} /> Catat Sesi Baru
            </button>
          </div>

          {/* Data Table */}
          <DataTable<BimbinganKarirRow>
            columns={[
              { key: 'siswaNama' as any, label: 'Siswa' },
              { key: 'kelasId' as any, label: 'Kelas' },
              { key: 'topik' as any, label: 'Topik' },
            ]}
            rows={karirList.map((item) => ({
              ...item,
              tanggalLabel: formatDate(item.tanggal),
              kelasLabel: kelasLabel(item.kelasId),
            })) as any}
            loading={loadingKarir}
            onEdit={(row) => openEditKarir(row)}
            onDelete={(row) => handleDeleteKarir(row)}
          />

          {/* Load More */}
          {moreKarir && (
            <div className="text-center">
              <button
                onClick={loadMoreKarir}
                className="text-sm text-brand-600 hover:text-brand-700 font-medium"
              >
                Muat lebih banyak...
              </button>
            </div>
          )}

          {/* Detail Modal */}
          <Modal
            open={!!detailKarir}
            title="Detail Sesi Bimbingan"
            onClose={() => setDetailKarir(null)}
          >
            {detailKarir && (
              <div className="space-y-3 text-sm">
                <div>
                  <span className="font-medium text-slate-500 dark:text-zinc-400">Siswa:</span>
                  <p className="text-slate-800 dark:text-zinc-100">{detailKarir.siswaNama}</p>
                </div>
                <div>
                  <span className="font-medium text-slate-500 dark:text-zinc-400">Kelas:</span>
                  <p className="text-slate-800 dark:text-zinc-100">
                    {kelasLabel(detailKarir.kelasId)}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-slate-500 dark:text-zinc-400">Tanggal:</span>
                  <p className="text-slate-800 dark:text-zinc-100">
                    {formatDate(detailKarir.tanggal)}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-slate-500 dark:text-zinc-400">Topik:</span>
                  <p className="text-slate-800 dark:text-zinc-100">
                    {TOPIK_LABEL[detailKarir.topik] || detailKarir.topik}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-slate-500 dark:text-zinc-400">Rekomendasi:</span>
                  <p className="text-slate-800 dark:text-zinc-100 whitespace-pre-wrap">
                    {detailKarir.rekomendasi || '-'}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-slate-500 dark:text-zinc-400">Tindak Lanjut:</span>
                  <p className="text-slate-800 dark:text-zinc-100 whitespace-pre-wrap">
                    {detailKarir.tindakLanjut || '-'}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-slate-500 dark:text-zinc-400">Dicatat Oleh:</span>
                  <p className="text-slate-800 dark:text-zinc-100">
                    {detailKarir.dicatatOleh || '-'}
                  </p>
                </div>
              </div>
            )}
          </Modal>

          {/* Create/Edit Modal */}
          <ModalBimbinganKarir
            open={modalKarirOpen}
            onClose={() => setModalKarirOpen(false)}
            onSaved={refreshKarir}
            editData={editKarir}
            siswaList={siswaList}
          />
        </div>
      )}

      {/* ────── TAB 2: Data Alumni ────── */}
      {tab === 'alumni' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* Search */}
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Cari alumni..."
                  value={alumniSearch}
                  onChange={(e) => setAlumniSearch(e.target.value)}
                  className="pl-9 pr-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm w-48"
                />
              </div>

              {/* Filter Tahun Lulus */}
              <select
                value={tahunFilter}
                onChange={(e) => setTahunFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
              >
                <option value="">Semua Tahun</option>
                {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i).map((thn) => (
                  <option key={thn} value={thn}>
                    {thn}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={openCreateAlumni}
              className="flex items-center gap-2 bg-brand-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors shrink-0"
            >
              <Plus size={16} /> Tambah Alumni
            </button>
          </div>

          {/* Data Table */}
          <DataTable<Alumni>
            columns={[
              { key: 'siswaNama' as any, label: 'Nama' },
              { key: 'nis' as any, label: 'NIS' },
              { key: 'tahunLulus' as any, label: 'Tahun Lulus' },
              { key: 'jenisKelanjutan' as any, label: 'Jenis' },
              { key: 'namaInstitusi' as any, label: 'Institusi' },
            ]}
            rows={filteredAlumni as any}
            loading={loadingAlumni}
            onDelete={(row) => handleDeleteAlumni(row)}
          />

          {/* Load More */}
          {moreAlumni && (
            <div className="text-center">
              <button
                onClick={loadMoreAlumni}
                className="text-sm text-brand-600 hover:text-brand-700 font-medium"
              >
                Muat lebih banyak...
              </button>
            </div>
          )}

          {/* Modal Tambah Alumni */}
          <Modal
            open={modalAlumniOpen}
            title="Tambah Data Alumni"
            onClose={() => setModalAlumniOpen(false)}
          >
            <form onSubmit={handleAlumniSubmit} className="space-y-4">
              {/* Pilih Siswa */}
              <div>
                <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">
                  Nama Siswa
                </label>
                <select
                  required
                  value={alumniForm.siswaId}
                  onChange={(e) => handleAlumniSiswaChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
                >
                  <option value="">Pilih Siswa</option>
                  {siswaList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama}
                    </option>
                  ))}
                </select>
              </div>

              {/* NIS */}
              <div>
                <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">
                  NIS
                </label>
                <input
                  type="text"
                  value={alumniForm.nis}
                  onChange={(e) => setAlumniForm({ ...alumniForm, nis: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
                />
              </div>

              {/* Tahun Lulus */}
              <div>
                <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">
                  Tahun Lulus
                </label>
                <input
                  type="number"
                  required
                  min={2000}
                  max={2099}
                  value={alumniForm.tahunLulus}
                  onChange={(e) =>
                    setAlumniForm({ ...alumniForm, tahunLulus: parseInt(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
                />
              </div>

              {/* Jenis Kelanjutan */}
              <div>
                <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">
                  Jenis Kelanjutan
                </label>
                <select
                  value={alumniForm.jenisKelanjutan}
                  onChange={(e) =>
                    setAlumniForm({
                      ...alumniForm,
                      jenisKelanjutan: e.target.value as Alumni['jenisKelanjutan'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
                >
                  {JENIS_KELANJUTAN_OPTIONS.map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </div>

              {/* Nama Institusi */}
              <div>
                <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">
                  Nama Institusi / Perusahaan
                </label>
                <input
                  type="text"
                  required
                  value={alumniForm.namaInstitusi}
                  onChange={(e) =>
                    setAlumniForm({ ...alumniForm, namaInstitusi: e.target.value })
                  }
                  placeholder="Nama PT / Perusahaan / Usaha"
                  className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
                />
              </div>

              {/* Error */}
              {alumniError && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-300 dark:border-red-800 rounded-lg p-3 text-sm text-red-700 dark:text-red-300">
                  {alumniError}
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={savingAlumni}
                className="w-full bg-brand-600 text-white py-2.5 rounded-lg font-medium text-sm hover:bg-brand-700 disabled:opacity-50 transition-colors"
              >
                {savingAlumni ? 'Menyimpan...' : 'Tambah Alumni'}
              </button>
            </form>
          </Modal>
        </div>
      )}
    </div>
  )
}
