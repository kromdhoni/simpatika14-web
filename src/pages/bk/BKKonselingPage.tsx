import { useState, type FormEvent } from 'react'
import {
  addDoc, collection, deleteDoc, doc, updateDoc,
  Timestamp, serverTimestamp,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import { usePagedQuery, type QueryFilter } from '../../lib/usePagedQuery'
import { useAuthStore } from '../../store/authStore'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'

/* ========== Types ========== */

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

interface BKonseling {
  id: string
  siswaId: string
  siswaNama: string
  kelasId: string
  tanggal: Timestamp
  topik: string
  catatan: string
  tindakLanjut: string
  rujukanKe: string
  status: string
  dicatatOleh: string
  createdAt: Timestamp
}

/* ========== Constants ========== */

const STATUS_TABS = ['Terjadwal', 'Selesai', 'Batal'] as const
type StatusTab = typeof STATUS_TABS[number]

const RUJUKAN_OPTIONS = ['Wali Kelas', 'Orang Tua', 'Psikolog', 'Lainnya']

/* ========== Helpers ========== */

function todayDateStr() {
  return new Date().toISOString().slice(0, 10)
}

function formatTimestamp(ts: Timestamp | undefined): string {
  if (!ts) return '-'
  return ts.toDate().toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'Terjadwal':
      return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
    case 'Selesai':
      return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
    case 'Batal':
      return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
    default:
      return 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
  }
}

/* ========== Page Component ========== */

export default function BKKonselingPage() {
  const currentUser = useAuthStore((s) => s.user)

  // ── Data ──
  const { data: kelasList } = useCollection<Kelas>('kelas')
  const { data: siswaList } = useCollection<Siswa>('siswa')

  const [activeTab, setActiveTab] = useState<StatusTab>('Terjadwal')
  const statusFilter: QueryFilter[] = [{ fieldPath: 'status', op: '==', value: activeTab }]

  const {
    data: konselingList,
    loading,
    hasMore,
    loadMore,
  } = usePagedQuery<BKonseling>('bkKonseling', {
    collection: 'bkKonseling',
    filters: statusFilter,
    orderBy: { fieldPath: 'tanggal', direction: 'desc' },
    pageSize: 50,
  })

  // ── Client-side filters ──
  const [filterKelas, setFilterKelas] = useState('')
  const [searchNama, setSearchNama] = useState('')
  const [tanggalMulai, setTanggalMulai] = useState('')
  const [tanggalSampai, setTanggalSampai] = useState('')

  // ── Modal state ──
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [formSiswaId, setFormSiswaId] = useState('')
  const [formTanggal, setFormTanggal] = useState(todayDateStr())
  const [formTopik, setFormTopik] = useState('')
  const [formCatatan, setFormCatatan] = useState('')
  const [formTindakLanjut, setFormTindakLanjut] = useState('')
  const [formRujukan, setFormRujukan] = useState<string>(RUJUKAN_OPTIONS[0])
  const [formStatus, setFormStatus] = useState<StatusTab>('Terjadwal')

  // ── Expanded detail ──
  const [expandedId, setExpandedId] = useState<string | null>(null)

  // ── Filtered data ──
  const filtered = konselingList
    .filter((k) => !filterKelas || k.kelasId === filterKelas)
    .filter((k) => !searchNama || k.siswaNama.toLowerCase().includes(searchNama.toLowerCase()))
    .filter((k) => {
      if (!tanggalMulai && !tanggalSampai) return true
      const t = k.tanggal?.toDate() ?? new Date(0)
      const tStr = t.toISOString().slice(0, 10)
      if (tanggalMulai && tStr < tanggalMulai) return false
      if (tanggalSampai && tStr > tanggalSampai) return false
      return true
    })

  // ── Helpers ──
  const sortedKelas = [...kelasList].sort((a, b) => {
    const tOrder: Record<string, number> = { X: 0, XI: 1, XII: 2 }
    const tDiff = (tOrder[a.tingkat] ?? 99) - (tOrder[b.tingkat] ?? 99)
    if (tDiff !== 0) return tDiff
    return a.nama.localeCompare(b.nama)
  })

  function kelasNamaById(id: string): string {
    const k = kelasList.find((kl) => kl.id === id)
    if (!k) return '-'
    return `${k.tingkat} ${k.jurusan} ${k.nama}`
  }

  // ── CRUD ──
  function openAdd() {
    setEditingId(null)
    setFormSiswaId(siswaList[0]?.id ?? '')
    setFormTanggal(todayDateStr())
    setFormTopik('')
    setFormCatatan('')
    setFormTindakLanjut('')
    setFormRujukan(RUJUKAN_OPTIONS[0])
    setFormStatus('Terjadwal')
    setModalOpen(true)
  }

  function openEdit(row: BKonseling) {
    setEditingId(row.id)
    setFormSiswaId(row.siswaId)
    setFormTanggal(row.tanggal ? row.tanggal.toDate().toISOString().slice(0, 10) : todayDateStr())
    setFormTopik(row.topik)
    setFormCatatan(row.catatan)
    setFormTindakLanjut(row.tindakLanjut)
    setFormRujukan(row.rujukanKe || RUJUKAN_OPTIONS[0])
    setFormStatus((row.status as StatusTab) || 'Terjadwal')
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!currentUser) return

    const siswa = siswaList.find((s) => s.id === formSiswaId)
    const payload = {
      siswaId: formSiswaId,
      siswaNama: siswa?.nama ?? '',
      kelasId: siswa?.kelasId ?? '',
      tanggal: Timestamp.fromDate(new Date(formTanggal)),
      topik: formTopik,
      catatan: formCatatan,
      tindakLanjut: formTindakLanjut,
      rujukanKe: formRujukan,
      status: formStatus,
      dicatatOleh: currentUser.nama,
    }

    if (editingId) {
      await updateDoc(doc(db, 'bkKonseling', editingId), {
        ...payload,
        updatedAt: serverTimestamp(),
      })
    } else {
      await addDoc(collection(db, 'bkKonseling'), {
        ...payload,
        createdAt: serverTimestamp(),
      })
    }

    setModalOpen(false)
  }

  async function handleDelete(row: BKonseling) {
    if (confirm(`Hapus sesi konseling "${row.topik}" tanggal ${formatTimestamp(row.tanggal)}?`)) {
      await deleteDoc(doc(db, 'bkKonseling', row.id))
    }
  }

  // ── Render ──

  return (
    <div className="page-enter space-y-4">
      {/* ─── Header ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
            Konseling & Perkembangan
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Catat sesi konseling dan pantau perkembangan siswa
          </p>
        </div>
        <button
          onClick={openAdd}
          disabled={siswaList.length === 0}
          className="bg-brand-600 hover:bg-brand-700 active:scale-[0.97] text-white text-sm px-3 py-1.5 rounded-lg disabled:opacity-50 transition-all duration-150"
        >
          + Catat Sesi Baru
        </button>
      </div>

      {siswaList.length === 0 && !loading && (
        <p className="text-sm text-accent-600 dark:text-accent-400">
          Data siswa belum tersedia. Tambahkan data siswa terlebih dahulu.
        </p>
      )}

      {/* ─── Tab Navigasi ─── */}
      <div className="flex gap-1 border-b border-line dark:border-zinc-700">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => { setActiveTab(tab); setExpandedId(null) }}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab
                ? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400'
                : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* ─── Filters ─── */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="w-full sm:w-48">
          <select
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
          >
            <option value="">Semua Kelas</option>
            {sortedKelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.tingkat} {k.jurusan} {k.nama}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <input
            type="text"
            placeholder="Cari nama siswa..."
            value={searchNama}
            onChange={(e) => setSearchNama(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="date"
            value={tanggalMulai}
            onChange={(e) => setTanggalMulai(e.target.value)}
            className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
            title="Tanggal mulai"
          />
          <span className="text-slate-400 self-center text-sm">s/d</span>
          <input
            type="date"
            value={tanggalSampai}
            onChange={(e) => setTanggalSampai(e.target.value)}
            className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
            title="Tanggal sampai"
          />
        </div>
      </div>

      {/* ─── Table ─── */}
      <DataTable
        columns={[
          { key: 'siswaNama', label: 'Siswa' },
          { key: 'kelasId', label: 'Kelas' },
          { key: 'tanggal', label: 'Tanggal' },
          { key: 'topik', label: 'Topik' },
          { key: 'status', label: 'Status' },
        ]}
        rows={filtered.map((k) => ({
          ...k,
          tanggal: formatTimestamp(k.tanggal) as any,
          kelasId: kelasNamaById(k.kelasId) as any,
          status: (
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusBadgeClass(k.status)}`}>
              {k.status}
            </span>
          ) as any,
        }))}
        loading={loading}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      {/* ─── Detail Row (expanded) ─── */}
      {expandedId && (() => {
        const item = konselingList.find((k) => k.id === expandedId)
        if (!item) return null
        return (
          <div className="rounded-xl border border-line dark:border-zinc-700 bg-white dark:bg-zinc-800 p-5 space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-lg">Detail Konseling</h3>
              <button
                onClick={() => setExpandedId(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 text-xl leading-none"
              >
                &times;
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-slate-500 dark:text-zinc-400">Siswa</span>
                <p className="font-medium">{item.siswaNama}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-zinc-400">Kelas</span>
                <p className="font-medium">{kelasNamaById(item.kelasId)}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-zinc-400">Tanggal</span>
                <p className="font-medium">{formatTimestamp(item.tanggal)}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-zinc-400">Status</span>
                <p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusBadgeClass(item.status)}`}>
                    {item.status}
                  </span>
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500 dark:text-zinc-400">Topik</span>
                <p className="font-medium">{item.topik}</p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500 dark:text-zinc-400">Catatan</span>
                <p className="text-slate-700 dark:text-zinc-300 whitespace-pre-wrap">
                  {item.catatan || '-'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500 dark:text-zinc-400">Tindak Lanjut</span>
                <p className="text-slate-700 dark:text-zinc-300 whitespace-pre-wrap">
                  {item.tindakLanjut || '-'}
                </p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-zinc-400">Rujukan Ke</span>
                <p className="font-medium">{item.rujukanKe || '-'}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-zinc-400">Dicatat Oleh</span>
                <p className="font-medium">{item.dicatatOleh}</p>
              </div>
            </div>
          </div>
        )
      })()}

      {/* ─── Load More (pagination) ─── */}
      {hasMore && filtered.length >= 50 && (
        <div className="text-center">
          <button
            onClick={loadMore}
            disabled={loading}
            className="px-4 py-2 text-sm border border-line dark:border-zinc-600 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Memuat...' : 'Muat Lebih Banyak'}
          </button>
        </div>
      )}

      {/* ─── Total count ─── */}
      {!loading && (
        <div className="text-xs text-slate-400 dark:text-zinc-500 text-right">
          Menampilkan {filtered.length} dari {konselingList.length} sesi
        </div>
      )}

      {/* ─── Modal Add / Edit ─── */}
      <Modal
        open={modalOpen}
        title={editingId ? 'Edit Sesi Konseling' : 'Catat Sesi Baru'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-3 mt-3">
          {/* Siswa */}
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">
              Siswa *
            </label>
            <select
              required
              value={formSiswaId}
              onChange={(e) => setFormSiswaId(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
            >
              <option value="" disabled>Pilih siswa...</option>
              {siswaList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} — {kelasNamaById(s.kelasId)}
                </option>
              ))}
            </select>
          </div>

          {/* Tanggal */}
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">
              Tanggal *
            </label>
            <input
              type="date"
              required
              value={formTanggal}
              onChange={(e) => setFormTanggal(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
            />
          </div>

          {/* Topik */}
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">
              Topik *
            </label>
            <input
              required
              value={formTopik}
              onChange={(e) => setFormTopik(e.target.value)}
              placeholder="Misal: Masalah belajar, Kenakalan, dll"
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
            />
          </div>

          {/* Catatan */}
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">
              Catatan
            </label>
            <textarea
              value={formCatatan}
              onChange={(e) => setFormCatatan(e.target.value)}
              rows={3}
              placeholder="Deskripsi hasil konseling..."
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm resize-none"
            />
          </div>

          {/* Tindak Lanjut */}
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">
              Tindak Lanjut
            </label>
            <textarea
              value={formTindakLanjut}
              onChange={(e) => setFormTindakLanjut(e.target.value)}
              rows={2}
              placeholder="Rencana tindak lanjut..."
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm resize-none"
            />
          </div>

          {/* Rujukan */}
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">
              Rujukan Ke
            </label>
            <select
              value={formRujukan}
              onChange={(e) => setFormRujukan(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
            >
              {RUJUKAN_OPTIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          {/* Status */}
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">
              Status *
            </label>
            <select
              required
              value={formStatus}
              onChange={(e) => setFormStatus(e.target.value as StatusTab)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
            >
              {STATUS_TABS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-3 py-1.5 text-sm border border-line dark:border-zinc-600 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-sm bg-brand-600 text-white rounded-lg hover:bg-brand-700 active:scale-[0.98] transition-all duration-150"
            >
              {editingId ? 'Simpan' : 'Catat'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
