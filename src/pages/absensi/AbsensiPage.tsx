import { useCollection } from '../../lib/useCollection'
import { usePagedQuery } from '../../lib/usePagedQuery'
import { collection, addDoc, doc, updateDoc, Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useState } from 'react'
import { useAuthStore } from '../../store/authStore'

interface Siswa { id: string; nama: string; kelasId: string; nis?: string }
interface Kelas { id: string; nama: string; jurusan: string; tingkat: string }
interface Presensi {
  id: string
  siswaId: string
  tanggal: string
  status: string
  kelasId: string
  jamMasuk?: string
  keterangan?: string
}

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

export default function AbsensiPage() {
  const user = useAuthStore((s) => s.user)
  const { data: siswaList, loading: loadingSiswa } = usePagedQuery<Siswa>('siswa', {
    orderBy: { fieldPath: 'nama', direction: 'asc' },
    pageSize: 200,
  })
  const { data: kelasList, loading: loadingKelas } = useCollection<Kelas>('kelas')
  const { data: presensiList, loading: loadingPresensi } = usePagedQuery<Presensi>('presensi', {
    filters: [{ fieldPath: 'tanggal', op: '==', value: todayStr() }],
    pageSize: 500,
  })

  const today = todayStr()
  const [filterKelas, setFilterKelas] = useState('')
  const [editStatus, setEditStatus] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const sortedKelas = [...kelasList].sort((a, b) => {
    const tOrder: Record<string, number> = { X: 0, XI: 1, XII: 2 }
    const tDiff = (tOrder[a.tingkat] ?? 99) - (tOrder[b.tingkat] ?? 99)
    if (tDiff !== 0) return tDiff
    const jOrder: Record<string, number> = { TJKT: 0, TKRO: 1 }
    const jDiff = (jOrder[a.jurusan] ?? 99) - (jOrder[b.jurusan] ?? 99)
    if (jDiff !== 0) return jDiff
    return a.nama.localeCompare(b.nama)
  })

  const filteredSiswa = siswaList
    .filter((s) => !filterKelas || s.kelasId === filterKelas)
    .slice(0, 100)

  function getStatus(siswaId: string) {
    const todayPresensi = presensiList.find((p) => p.siswaId === siswaId && p.tanggal === today)
    return todayPresensi?.status || ''
  }

  function getPresensiId(siswaId: string) {
    return presensiList.find((p) => p.siswaId === siswaId && p.tanggal === today)?.id
  }

  async function handleStatusChange(siswaId: string, status: string) {
    setEditStatus((prev) => ({ ...prev, [siswaId]: status }))
  }

  async function submitStatus(siswaId: string) {
    const status = editStatus[siswaId]
    if (!status) return
    setSaving(true)
    const existingId = getPresensiId(siswaId)
    const payload = {
      siswaId,
      tanggal: today,
      status,
      kelasId: siswaList.find((s) => s.id === siswaId)?.kelasId || '',
      createdByUid: user?.uid || '',
      createdAt: Timestamp.now(),
    }
    if (existingId) {
      await updateDoc(doc(db, 'presensi', existingId), payload)
    } else {
      await addDoc(collection(db, 'presensi'), payload)
    }
    setEditStatus((prev) => {
      const { [siswaId]: _, ...rest } = prev
      return rest
    })
    setSaving(false)
  }

  const statusColors: Record<string, string> = {
    hadir: 'badge-green',
    sakit: 'badge-yellow',
    izin: 'badge-blue',
    alpha: 'badge-red',
  }

  const statusIndonesia: Record<string, string> = {
    hadir: 'Hadir',
    sakit: 'Sakit',
    izin: 'Izin',
    alpha: 'Alpha',
  }

  const loading = loadingSiswa || loadingKelas || loadingPresensi

  return (
    <div className="page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Absensi</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Catat kehadiran siswa hari ini</p>
        </div>
        <span className="text-sm font-medium text-slate-600 dark:text-zinc-300 bg-white dark:bg-zinc-800 px-3 py-1.5 rounded-lg border border-line">
          {today}
        </span>
      </div>

      {/* Filter kelas */}
      <div className="card mb-4">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-slate-600 dark:text-zinc-300">Filter Kelas:</label>
          <select
            className="border border-line rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
          >
            <option value="">Semua Kelas</option>
            {sortedKelas.map((k) => (
              <option key={k.id} value={k.id}>
                {k.tingkat} {k.jurusan} {k.nama}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Stat ringkasan */}
      {!loading && (
        <div className="grid grid-cols-4 gap-3 mb-4">
          {(['hadir', 'sakit', 'izin', 'alpha'] as const).map((s) => {
            const count = filteredSiswa.filter((sis) => getStatus(sis.id) === s).length
            return (
              <div key={s} className="card text-center py-3">
                <div className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${statusColors[s]}`}>
                  {statusIndonesia[s]}
                </div>
                <div className="text-xl font-bold mt-1">{count}</div>
              </div>
            )
          })}
        </div>
      )}

      {/* Table */}
      <div className="card">
        {loading ? (
          <div className="space-y-2">
            {[1,2,3,4,5].map(i => <div key={i} className="h-10 bg-slate-100 dark:bg-zinc-700 rounded animate-pulse" />)}
          </div>
        ) : filteredSiswa.length === 0 ? (
          <p className="text-sm text-slate-400 dark:text-zinc-500 py-8 text-center">
            {filterKelas ? 'Tidak ada siswa di kelas ini.' : 'Pilih kelas untuk melihat siswa.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>NIS</th>
                  <th>Nama</th>
                  <th>Kelas</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredSiswa.map((sis, idx) => {
                  const currentStatus = getStatus(sis.id)
                  const selected = editStatus[sis.id] || currentStatus
                  return (
                    <tr key={sis.id}>
                      <td className="text-slate-400 dark:text-zinc-500">{idx + 1}</td>
                      <td className="text-slate-500 dark:text-zinc-400">{sis.nis || '-'}</td>
                      <td className="font-medium">{sis.nama}</td>
                      <td className="text-sm text-slate-500 dark:text-zinc-400">
                        {sortedKelas.find((k) => k.id === sis.kelasId)?.nama || '-'}
                      </td>
                      <td>
                        {currentStatus && !editStatus[sis.id] ? (
                          <span className={statusColors[currentStatus]}>{statusIndonesia[currentStatus]}</span>
                        ) : (
                          <span className="text-slate-300 dark:text-zinc-600">—</span>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <select
                            className="border border-line rounded text-xs px-2 py-1 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-1 focus:ring-brand-500"
                            value={selected}
                            onChange={(e) => handleStatusChange(sis.id, e.target.value)}
                          >
                            <option value="">Pilih</option>
                            <option value="hadir">Hadir</option>
                            <option value="sakit">Sakit</option>
                            <option value="izin">Izin</option>
                            <option value="alpha">Alpha</option>
                          </select>
                          {editStatus[sis.id] && (
                            <button
                              onClick={() => submitStatus(sis.id)}
                              disabled={saving}
                              className="text-xs bg-brand-500 text-white px-2 py-1 rounded hover:bg-brand-600 disabled:opacity-50"
                            >
                              Simpan
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
