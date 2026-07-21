import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import { usePagedQuery } from '../../lib/usePagedQuery'
import { useAuthStore } from '../../store/authStore'
import { Download, Pencil, Trash2, Plus, ChevronDown } from 'lucide-react'
import Modal from '../../components/Modal'
import { exportToCsv } from '../../lib/exportCsv'

interface Siswa { id: string; nama: string; kelasId: string; nis?: string }
interface Kelas { id: string; nama: string; jurusan: string; tingkat: string; tahunAjaran?: string }
interface Mapel { id: string; nama: string }
interface Nilai {
  id: string
  siswaId: string
  mapelId: string
  semester: string
  kelasId: string
  tahunAjaran: string
  tugas: number
  uts: number
  uas: number
  akhir: number
  grade: string
}

function hitungAkhir(tugas: number, uts: number, uas: number) {
  return Math.round(tugas * 0.2 + uts * 0.3 + uas * 0.5)
}

function hitungGrade(akhir: number) {
  if (akhir >= 90) return 'A'
  if (akhir >= 80) return 'B'
  if (akhir >= 70) return 'C'
  return 'D'
}

function getCurrentTahunAjaran() {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  return m >= 7 ? `${y}/${y + 1}` : `${y - 1}/${y}`
}

export default function NilaiPage() {
  const user = useAuthStore((s) => s.user)
  const [filterKelas, setFilterKelas] = useState('')
  const [filterMapel, setFilterMapel] = useState('')
  const [filterSemester, setFilterSemester] = useState('1')
  const { data: siswaList, loading: loadingSiswa, hasMore: moreSiswa, loadMore: loadMoreSiswa } = usePagedQuery<Siswa>('siswa', {
    filters: filterKelas ? [{ fieldPath: 'kelasId', op: '==', value: filterKelas }] : [],
    orderBy: { fieldPath: 'nama', direction: 'asc' },
    pageSize: 200,
  })
  const { data: kelasList } = useCollection<Kelas>('kelas')
  const { data: mapelList } = useCollection<Mapel>('mataPelajaran')
  const { data: nilaiList, loading: loadingNilai, hasMore: moreNilai, loadMore: loadMoreNilai } = usePagedQuery<Nilai>('nilai', {
    filters: [
      ...(filterMapel ? [{ fieldPath: 'mapelId', op: '==' as const, value: filterMapel }] : []),
      { fieldPath: 'semester', op: '==', value: filterSemester },
    ],
    orderBy: { fieldPath: 'siswaId', direction: 'asc' },
    pageSize: 500,
  })

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editSiswaId, setEditSiswaId] = useState<string | null>(null)
  const [editNilaiId, setEditNilaiId] = useState<string | null>(null)
  const [mapelId, setMapelId] = useState('')
  const [tugas, setTugas] = useState('')
  const [uts, setUts] = useState('')
  const [uas, setUas] = useState('')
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

  // Filter siswa
  const filteredSiswa = siswaList.filter((s) => !filterKelas || s.kelasId === filterKelas)

  // Cari nilai per siswa berdasarkan filter mapel & semester
  function getNilai(siswaId: string): Nilai | undefined {
    return nilaiList.find(
      (n) =>
        n.siswaId === siswaId &&
        (!filterMapel || n.mapelId === filterMapel) &&
        n.semester === filterSemester
    )
  }

  // Buka modal untuk input/edit nilai
  function openNilaiModal(siswa: Siswa, existing?: Nilai) {
    setEditSiswaId(siswa.id)
    setEditNilaiId(existing?.id ?? null)
    setMapelId(existing?.mapelId ?? filterMapel)
    setTugas(String(existing?.tugas ?? ''))
    setUts(String(existing?.uts ?? ''))
    setUas(String(existing?.uas ?? ''))
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!editSiswaId || !mapelId || !tugas || !uts || !uas) return
    setSaving(true)

    const t = Number(tugas)
    const u1 = Number(uts)
    const u2 = Number(uas)
    const akhir = hitungAkhir(t, u1, u2)
    const grade = hitungGrade(akhir)
    const tahunAjaran = getCurrentTahunAjaran()
    const kelasId = siswaList.find((s) => s.id === editSiswaId)?.kelasId || ''

    const payload = {
      siswaId: editSiswaId,
      mapelId,
      semester: filterSemester,
      kelasId,
      tahunAjaran,
      tugas: t,
      uts: u1,
      uas: u2,
      akhir,
      grade,
      createdByUid: user?.uid || '',
    }

    try {
      if (editNilaiId) {
        await updateDoc(doc(db, 'nilai', editNilaiId), payload)
      } else {
        await addDoc(collection(db, 'nilai'), payload)
      }
    } catch (err) {
      alert('Gagal menyimpan nilai. Coba lagi.')
      console.error(err)
    } finally {
      setSaving(false)
      setModalOpen(false)
    }
  }

  async function handleNilaiDelete(nilaiId: string) {
    if (!confirm('Hapus nilai ini?')) return
    try {
      await deleteDoc(doc(db, 'nilai', nilaiId))
    } catch (err) {
      alert('Gagal menghapus nilai.')
      console.error(err)
    }
  }

  function handleExportNilai() {
    const semesterFilter = filterSemester
    const mapelFilter = filterMapel
    const kelasFilter = filterKelas
    const filtered = nilaiList.filter((n) => {
      if (kelasFilter && n.kelasId !== kelasFilter) return false
      if (mapelFilter && n.mapelId !== mapelFilter) return false
      if (n.semester !== semesterFilter) return false
      return true
    })
    const rows = filtered.map((n) => {
      const siswa = siswaList.find((s) => s.id === n.siswaId)
      const mapel = mapelList.find((m) => m.id === n.mapelId)
      const kelas = kelasList.find((k) => k.id === n.kelasId)
      return {
        siswa: siswa?.nama || '-',
        nis: siswa?.nis || '-',
        kelas: kelas?.nama || '-',
        mapel: mapel?.nama || '-',
        semester: n.semester,
        tugas: n.tugas,
        uts: n.uts,
        uas: n.uas,
        akhir: n.akhir,
        grade: n.grade,
      }
    })
    exportToCsv('nilai-siswa.csv', rows)
  }

  const loading = loadingSiswa || loadingNilai

  return (
    <div className="page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Nilai</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Kelola nilai siswa per mata pelajaran & semester</p>
        </div>
        <button onClick={handleExportNilai} className="flex items-center gap-2 bg-brand-500 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-600 transition-colors">
          <Download size={16} /> Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="card mb-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="text-xs font-medium text-slate-500 dark:text-zinc-400 block mb-1">Kelas</label>
            <select
              className="border border-line rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
            >
              <option value="">Semua Kelas</option>
              {sortedKelas.map((k) => (
                <option key={k.id} value={k.id}>{k.tingkat} {k.jurusan} {k.nama}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 dark:text-zinc-400 block mb-1">Mata Pelajaran</label>
            <select
              className="border border-line rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
              value={filterMapel}
              onChange={(e) => setFilterMapel(e.target.value)}
            >
              <option value="">Semua Mapel</option>
              {mapelList.map((m) => (
                <option key={m.id} value={m.id}>{m.nama}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 dark:text-zinc-400 block mb-1">Semester</label>
            <select
              className="border border-line rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
              value={filterSemester}
              onChange={(e) => setFilterSemester(e.target.value)}
            >
              <option value="1">Semester 1 (Ganjil)</option>
              <option value="2">Semester 2 (Genap)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        {loading ? (
          <div className="space-y-2">{[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-10 bg-slate-100 dark:bg-zinc-700 rounded animate-pulse" />)}</div>
        ) : filteredSiswa.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">Pilih kelas untuk melihat data nilai.</p>
        ) : !filterMapel ? (
          <p className="text-sm text-slate-400 py-8 text-center">Pilih mata pelajaran untuk melihat dan input nilai.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>NIS</th>
                  <th>Nama</th>
                  <th>Kelas</th>
                  <th>Tugas</th>
                  <th>UTS</th>
                  <th>UAS</th>
                  <th>Nilai Akhir</th>
                  <th>Grade</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredSiswa.map((sis, idx) => {
                  const n = getNilai(sis.id)
                  const kelas = sortedKelas.find((k) => k.id === sis.kelasId)

                  return (
                    <tr key={sis.id}>
                      <td className="text-slate-400">{idx + 1}</td>
                      <td className="text-slate-500">{sis.nis || '-'}</td>
                      <td className="font-medium">{sis.nama}</td>
                      <td className="text-sm">{kelas?.nama || '-'}</td>
                      {n ? (
                        <>
                          <td>{n.tugas}</td>
                          <td>{n.uts}</td>
                          <td>{n.uas}</td>
                          <td className="font-semibold">{n.akhir}</td>
                          <td>
                            <span className={`font-bold ${n.grade === 'A' ? 'text-green-600' : n.grade === 'B' ? 'text-blue-600' : n.grade === 'C' ? 'text-yellow-600' : 'text-red-600'}`}>
                              {n.grade}
                            </span>
                          </td>
                          <td className="text-right whitespace-nowrap">
                            <button
                              onClick={() => openNilaiModal(sis, n)}
                              className="text-xs border border-line px-2 py-1 rounded hover:bg-slate-50 dark:hover:bg-zinc-700 mr-1"
                              title="Edit nilai"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => handleNilaiDelete(n.id)}
                              className="text-xs text-red-500 border border-red-300 px-2 py-1 rounded hover:bg-red-50"
                              title="Hapus nilai"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="text-slate-300">—</td>
                          <td className="text-slate-300">—</td>
                          <td className="text-slate-300">—</td>
                          <td className="text-slate-300">—</td>
                          <td className="text-slate-300">—</td>
                          <td className="text-right">
                            <button
                              onClick={() => openNilaiModal(sis)}
                              className="text-xs border border-dashed border-brand-300 text-brand-600 px-2 py-1 rounded hover:bg-brand-50"
                              title="Input nilai"
                            >
                              <Plus size={14} />
                            </button>
                          </td>
                        </>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {moreSiswa && (
        <div className="flex justify-center mt-4">
          <button
            onClick={loadMoreSiswa}
            disabled={loadingSiswa}
            className="flex items-center gap-1.5 text-sm text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 font-medium transition-colors duration-150 disabled:opacity-50"
          >
            <ChevronDown size={16} /> Lebih banyak siswa
          </button>
        </div>
      )}
      {moreNilai && (
        <div className="flex justify-center mt-2">
          <button
            onClick={loadMoreNilai}
            disabled={loadingNilai}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-brand-600 transition-colors duration-150 disabled:opacity-50"
          >
            <ChevronDown size={14} /> Lebih banyak nilai
          </button>
        </div>
      )}

      {/* Modal Input Nilai */}
      <Modal open={modalOpen} title={editNilaiId ? 'Edit Nilai' : 'Input Nilai'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">Mata Pelajaran</label>
            <select
              required
              value={mapelId}
              onChange={(e) => setMapelId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
            >
              <option value="">Pilih Mapel</option>
              {mapelList.map((m) => (
                <option key={m.id} value={m.id}>{m.nama}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">Tugas (20%)</label>
              <input
                type="number"
                required
                min={0}
                max={100}
                value={tugas}
                onChange={(e) => setTugas(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">UTS (30%)</label>
              <input
                type="number"
                required
                min={0}
                max={100}
                value={uts}
                onChange={(e) => setUts(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">UAS (50%)</label>
              <input
                type="number"
                required
                min={0}
                max={100}
                value={uas}
                onChange={(e) => setUas(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
              />
            </div>
          </div>

          {/* Preview */}
          {tugas && uts && uas && (
            <div className="bg-slate-50 dark:bg-zinc-700/50 rounded-lg p-3 text-sm">
              <span className="text-slate-500">Nilai Akhir: </span>
              <span className="font-bold text-lg">
                {hitungAkhir(Number(tugas), Number(uts), Number(uas))}
              </span>
              <span className="ml-2 px-2 py-0.5 rounded text-xs font-bold bg-brand-100 text-brand-700">
                {hitungGrade(hitungAkhir(Number(tugas), Number(uts), Number(uas)))}
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-brand-600 text-white py-2 rounded-lg font-medium text-sm hover:bg-brand-700 disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Nilai'}
          </button>
        </form>
      </Modal>
    </div>
  )
}
