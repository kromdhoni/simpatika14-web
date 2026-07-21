import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { usePagedQuery } from '../../lib/usePagedQuery'
import { useAuthStore } from '../../store/authStore'
import { exportToCsv } from '../../lib/exportCsv'
import { Download, ChevronDown } from 'lucide-react'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'

interface Guru {
  id: string
  nama: string
  email?: string
}

interface Presensi {
  id: string
  guruId: string
  guruNama: string
  tanggal: string // format YYYY-MM-DD
  jamCheckIn: string // HH:mm
  status: 'Hadir' | 'Sakit' | 'Izin' | 'Alpa'
  createdByUid?: string
}

const STATUS_OPTIONS: Presensi['status'][] = ['Hadir', 'Sakit', 'Izin', 'Alpa']

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}
function nowTimeStr() {
  return new Date().toTimeString().slice(0, 5)
}

export default function PresensiPage() {
  const {
    data: presensiList,
    loading,
    hasMore,
    loadMore,
  } = usePagedQuery<Presensi>('presensi', {
    orderBy: { fieldPath: 'tanggal', direction: 'desc' },
    pageSize: 50,
  })
  const { data: guruList } = usePagedQuery<Guru>('guru', { pageSize: 100 })
  const currentUser = useAuthStore((s) => s.user)
  const [modalOpen, setModalOpen] = useState(false)
  const [guruId, setGuruId] = useState('')
  const [status, setStatus] = useState<Presensi['status']>('Hadir')

  const linkedGuru = guruList.find(
    (g) => g.email && currentUser?.email && g.email.toLowerCase() === currentUser.email.toLowerCase(),
  )

  function openCheckIn() {
    setGuruId(linkedGuru?.id ?? guruList[0]?.id ?? '')
    setStatus('Hadir')
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const guruNama = guruList.find((g) => g.id === guruId)?.nama ?? ''
    await addDoc(collection(db, 'presensi'), {
      guruId,
      guruNama,
      tanggal: todayStr(),
      jamCheckIn: nowTimeStr(),
      status,
      createdByUid: currentUser?.uid ?? null,
    })
    setModalOpen(false)
  }

  async function handleDelete(row: Presensi) {
    if (confirm(`Hapus presensi "${row.guruNama}" tanggal ${row.tanggal}?`)) {
      await deleteDoc(doc(db, 'presensi', row.id))
    }
  }

  function handleExport() {
    exportToCsv(
      `presensi-${todayStr()}`,
      presensiList.map((p) => ({
        Guru: p.guruNama,
        Tanggal: p.tanggal,
        Jam: p.jamCheckIn,
        Status: p.status,
      })),
    )
  }

  return (
    <div className="page-enter">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-display font-bold">Presensi Guru</h1>
        <div className="flex gap-2">
          <button
            onClick={handleExport}
            disabled={presensiList.length === 0}
            className="border border-line dark:border-zinc-600 text-sm px-3 py-1.5 rounded-lg disabled:opacity-50 flex items-center gap-1.5 transition-all duration-150 hover:bg-black/[0.02] dark:hover:bg-white/[0.05] active:scale-[0.97]"
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            onClick={openCheckIn}
            disabled={guruList.length === 0}
            className="bg-brand-600 hover:bg-brand-700 active:scale-[0.97] text-white text-sm px-3 py-1.5 rounded-lg disabled:opacity-50 transition-all duration-150"
          >
            + Check-in
          </button>
        </div>
      </div>

      {guruList.length === 0 && !loading && (
        <p className="text-sm text-accent-600 mb-3">Tambahkan data Guru terlebih dahulu.</p>
      )}

      <DataTable
        columns={[
          { key: 'guruNama', label: 'Guru' },
          { key: 'tanggal', label: 'Tanggal' },
          { key: 'jamCheckIn', label: 'Jam' },
          { key: 'status', label: 'Status' },
        ]}
        rows={presensiList}
        loading={loading}
        onDelete={handleDelete}
      />

      {/* Tombol Load More */}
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

      <Modal open={modalOpen} title="Check-in Presensi" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Guru</label>
            <select
              required
              disabled={!!linkedGuru}
              value={guruId}
              onChange={(e) => setGuruId(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent disabled:opacity-70 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
            >
              {guruList.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama}
                </option>
              ))}
            </select>
            {!linkedGuru && (
              <p className="text-xs text-accent-600 mt-1">
                Akun Anda belum tertaut ke data guru manapun (cocokkan email di halaman Guru). Sementara,
                pilih manual — perlu kehati-hatian karena siapa saja bisa check-in atas nama guru lain.
              </p>
            )}
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as Presensi['status'])}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-slate-400">
            Tanggal & jam otomatis diisi waktu saat ini ({todayStr()} {nowTimeStr()}).
          </p>
          <button
            type="submit"
            className="w-full bg-brand-600 hover:bg-brand-700 active:scale-[0.98] text-white py-2 rounded-lg font-medium transition-all duration-150"
          >
            Simpan
          </button>
        </form>
      </Modal>
    </div>
  )
}
