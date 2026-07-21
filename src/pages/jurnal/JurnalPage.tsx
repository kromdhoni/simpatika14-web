import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import { useAuthStore } from '../../store/authStore'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'

interface Jadwal {
  id: string
  guruNama: string
  kelasNama: string
  mataPelajaran: string
  hari: string
}

interface Jurnal {
  id: string
  jadwalId: string
  ringkasanJadwal: string // denormalisasi: "Kelas · Mapel · Guru" untuk tampilan
  tanggal: string
  materi: string
  keterangan: string
  createdByUid?: string // uid pembuat — validasi keamanan di firestore.rules
}

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

export default function JurnalPage() {
  const { data: jurnalList, loading } = useCollection<Jurnal>('jurnal')
  const { data: jadwalList } = useCollection<Jadwal>('jadwal')
  const currentUser = useAuthStore((s) => s.user)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [jadwalId, setJadwalId] = useState('')
  const [tanggal, setTanggal] = useState(todayStr())
  const [materi, setMateri] = useState('')
  const [keterangan, setKeterangan] = useState('')

  function openAdd() {
    setEditingId(null)
    setJadwalId(jadwalList[0]?.id ?? '')
    setTanggal(todayStr())
    setMateri('')
    setKeterangan('')
    setModalOpen(true)
  }

  function openEdit(row: Jurnal) {
    setEditingId(row.id)
    setJadwalId(row.jadwalId)
    setTanggal(row.tanggal)
    setMateri(row.materi)
    setKeterangan(row.keterangan)
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const jadwal = jadwalList.find((j) => j.id === jadwalId)
    const ringkasanJadwal = jadwal
      ? `${jadwal.kelasNama} · ${jadwal.mataPelajaran} · ${jadwal.guruNama}`
      : ''
    const payload: Record<string, any> = { jadwalId, ringkasanJadwal, tanggal, materi, keterangan }
    if (editingId) {
      await updateDoc(doc(db, 'jurnal', editingId), payload)
    } else {
      payload.createdByUid = currentUser?.uid ?? null // simpan uid pembuat untuk validasi rules
      await addDoc(collection(db, 'jurnal'), payload)
    }
    setModalOpen(false)
  }

  async function handleDelete(row: Jurnal) {
    if (confirm(`Hapus jurnal tanggal ${row.tanggal}?`)) {
      await deleteDoc(doc(db, 'jurnal', row.id))
    }
  }

  const sorted = [...jurnalList].sort((a, b) => b.tanggal.localeCompare(a.tanggal))

  return (
    <div className="page-enter">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-display font-bold">Jurnal Mengajar</h1>
        <button
          onClick={openAdd}
          disabled={jadwalList.length === 0}
          className="bg-brand-600 hover:bg-brand-700 active:scale-[0.97] text-white text-sm px-3 py-1.5 rounded-lg disabled:opacity-50 transition-all duration-150"
        >
          + Tambah
        </button>
      </div>

      {jadwalList.length === 0 && !loading && (
        <p className="text-sm text-accent-600 mb-3">Tambahkan data Jadwal terlebih dahulu.</p>
      )}

      <DataTable
        columns={[
          { key: 'tanggal', label: 'Tanggal' },
          { key: 'ringkasanJadwal', label: 'Kelas · Mapel · Guru' },
          { key: 'materi', label: 'Materi' },
        ]}
        rows={sorted}
        loading={loading}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <Modal open={modalOpen} title={editingId ? 'Edit Jurnal' : 'Tambah Jurnal'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Jadwal</label>
            <select
              required
              value={jadwalId}
              onChange={(e) => setJadwalId(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
            >
              {jadwalList.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.hari} · {j.kelasNama} · {j.mataPelajaran} · {j.guruNama}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Tanggal</label>
            <input
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Materi</label>
            <input
              required
              value={materi}
              onChange={(e) => setMateri(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Keterangan</label>
            <textarea
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              rows={3}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
            />
          </div>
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
