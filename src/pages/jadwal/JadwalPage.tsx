import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import { getCurrentTahunAjaran, getTahunAjaranOptions } from '../../lib/tahunAjaran'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'

interface Guru {
  id: string
  nama: string
}
interface Kelas {
  id: string
  nama: string
  tahunAjaran: string
}

interface Jadwal {
  id: string
  guruId: string
  guruNama: string
  kelasId: string
  kelasNama: string
  hari: string
  jamMulai: string
  jamSelesai: string
  mataPelajaran: string // isian bebas — belum ada data mapel terstruktur
}

const HARI_OPTIONS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const TAHUN_OPTIONS = getTahunAjaranOptions()

const emptyForm = {
  guruId: '',
  kelasId: '',
  hari: 'Senin',
  jamMulai: '07:00',
  jamSelesai: '08:30',
  mataPelajaran: '',
}

export default function JadwalPage() {
  const { data: jadwalList, loading } = useCollection<Jadwal>('jadwal')
  const { data: guruList } = useCollection<Guru>('guru')
  const { data: allKelas } = useCollection<Kelas>('kelas')
  const [filterTahun, setFilterTahun] = useState(getCurrentTahunAjaran())
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)

  // Kelas & jadwal dibatasi ke tahun ajaran yang difilter (lihat catatan tahunAjaran.ts)
  const kelasList = allKelas.filter((k) => k.tahunAjaran === filterTahun)
  const kelasIdsInYear = new Set(kelasList.map((k) => k.id))
  const jadwalInYear = jadwalList.filter((j) => kelasIdsInYear.has(j.kelasId))

  const canAdd = guruList.length > 0 && kelasList.length > 0

  function openAdd() {
    setEditingId(null)
    setForm({ ...emptyForm, guruId: guruList[0]?.id ?? '', kelasId: kelasList[0]?.id ?? '' })
    setModalOpen(true)
  }

  function openEdit(row: Jadwal) {
    setEditingId(row.id)
    setForm({
      guruId: row.guruId,
      kelasId: row.kelasId,
      hari: row.hari,
      jamMulai: row.jamMulai,
      jamSelesai: row.jamSelesai,
      mataPelajaran: row.mataPelajaran,
    })
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const guruNama = guruList.find((g) => g.id === form.guruId)?.nama ?? ''
    const kelasNama = kelasList.find((k) => k.id === form.kelasId)?.nama ?? ''
    const payload = { ...form, guruNama, kelasNama }
    if (editingId) {
      await updateDoc(doc(db, 'jadwal', editingId), payload)
    } else {
      await addDoc(collection(db, 'jadwal'), payload)
    }
    setModalOpen(false)
  }

  async function handleDelete(row: Jadwal) {
    if (confirm(`Hapus jadwal "${row.mataPelajaran}" (${row.hari})?`)) {
      await deleteDoc(doc(db, 'jadwal', row.id))
    }
  }

  const sorted = [...jadwalInYear].sort(
    (a, b) => HARI_OPTIONS.indexOf(a.hari) - HARI_OPTIONS.indexOf(b.hari) || a.jamMulai.localeCompare(b.jamMulai),
  )

  return (
    <div className="page-enter">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-display font-bold">Jadwal Mengajar</h1>
        <button onClick={openAdd} disabled={!canAdd} className="bg-brand-600 hover:bg-brand-700 active:scale-[0.97] text-white text-sm px-3 py-1.5 rounded-lg disabled:opacity-50 transition-all duration-150">
          + Tambah
        </button>
      </div>

      {!canAdd && !loading && (
        <p className="text-sm text-accent-600 mb-3">Tambahkan data Guru dan Kelas terlebih dahulu.</p>
      )}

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
        columns={[
          { key: 'hari', label: 'Hari' },
          { key: 'jamMulai', label: 'Mulai' },
          { key: 'jamSelesai', label: 'Selesai' },
          { key: 'guruNama', label: 'Guru' },
          { key: 'kelasNama', label: 'Kelas' },
          { key: 'mataPelajaran', label: 'Mapel' },
        ]}
        rows={sorted}
        loading={loading}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <Modal open={modalOpen} title={editingId ? 'Edit Jadwal' : 'Tambah Jadwal'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Guru</label>
            <select
              required
              value={form.guruId}
              onChange={(e) => setForm({ ...form, guruId: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            >
              {guruList.map((g) => (
                <option key={g.id} value={g.id}>{g.nama}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Kelas</label>
            <select
              required
              value={form.kelasId}
              onChange={(e) => setForm({ ...form, kelasId: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            >
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>{k.nama}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Mata Pelajaran</label>
            <input
              required
              value={form.mataPelajaran}
              onChange={(e) => setForm({ ...form, mataPelajaran: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Hari</label>
            <select
              value={form.hari}
              onChange={(e) => setForm({ ...form, hari: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            >
              {HARI_OPTIONS.map((h) => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm text-slate-600 dark:text-zinc-300">Jam Mulai</label>
              <input
                type="time"
                required
                value={form.jamMulai}
                onChange={(e) => setForm({ ...form, jamMulai: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
              />
            </div>
            <div>
              <label className="text-sm text-slate-600 dark:text-zinc-300">Jam Selesai</label>
              <input
                type="time"
                required
                value={form.jamSelesai}
                onChange={(e) => setForm({ ...form, jamSelesai: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
              />
            </div>
          </div>
          <button type="submit" className="w-full bg-brand-600 text-white py-2 rounded-lg font-medium">
            Simpan
          </button>
        </form>
      </Modal>
    </div>
  )
}
