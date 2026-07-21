import { useState, useMemo, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  PieChart, Pie, Cell,
} from 'recharts'
import { useCollection } from '../../lib/useCollection'
import { exportToCsv } from '../../lib/exportCsv'
import { logActivity } from '../../lib/activityLog'
import { db } from '../../lib/firebase'

/* ====== Types ====== */
interface Presensi {
  id: string; siswaId: string; tanggal: string; status: string; kelasId: string
}
interface Siswa { id: string; nama: string; kelasId: string; nis?: string }
interface Guru { id: string; nama: string; email?: string }
interface Kelas { id: string; nama: string; jurusan: string; tingkat: string }
interface Nilai {
  id: string; siswaId: string; mapelId: string; semester: string
  kelasId: string; tahunAjaran: string; tugas: number; uts: number
  uas: number; akhir: number; grade: string
}
interface Mapel { id: string; nama: string }

/* ====== Constants ====== */
const TAB_LIST = [
  { key: 'absensi', label: 'Rekap Absensi', icon: '📋' },
  { key: 'nilai', label: 'Rekap Nilai', icon: '📊' },
  { key: 'statistik', label: 'Statistik', icon: '📈' },
  { key: 'export', label: 'Export Data', icon: '⬇️' },
] as const

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const PIE_COLORS = ['#166534', '#f59e0b', '#3b82f6', '#dc2626']

function extractBulan(tanggal: string) {
  const m = parseInt(tanggal.slice(5, 7), 10)
  return BULAN[m - 1] ?? '?'
}

/* ====== Main Component ====== */
export default function LaporanPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') || 'absensi'

  const setTab = useCallback((key: string) => {
    setSearchParams(key === 'absensi' ? {} : { tab: key }, { replace: true })
  }, [setSearchParams])

  const { data: presensiList } = useCollection<Presensi>('presensi')
  const { data: siswaList } = useCollection<Siswa>('siswa')
  const { data: guruList } = useCollection<Guru>('guru')
  const { data: kelasList } = useCollection<Kelas>('kelas')
  const { data: nilaiList } = useCollection<Nilai>('nilai')
  const { data: mapelList } = useCollection<Mapel>('mataPelajaran')

  /* ====== ABSENSI ====== */
  const [bulanFilter, setBulanFilter] = useState('Semua')
  const [kelasFilter, setKelasFilter] = useState('')

  const presensiByBulan = useMemo(() => {
    const byBulan: Record<string, { hadir: number; sakit: number; izin: number; alpha: number }> = {}
    for (const p of presensiList) {
      if (kelasFilter && p.kelasId !== kelasFilter) continue
      const b = extractBulan(p.tanggal)
      if (!byBulan[b]) byBulan[b] = { hadir: 0, sakit: 0, izin: 0, alpha: 0 }
      if (p.status in byBulan[b]) {
        byBulan[b][p.status as keyof typeof byBulan[string]]++
      }
    }
    return BULAN.filter((m) => byBulan[m]).map((m) => ({ bulan: m, ...byBulan[m] }))
  }, [presensiList, kelasFilter])

  const filteredPresensi = bulanFilter === 'Semua' ? presensiByBulan : presensiByBulan.filter((d) => d.bulan === bulanFilter)

  const absensiRingkasan = useMemo(() => {
    const filtered = kelasFilter
      ? presensiList.filter((p) => p.kelasId === kelasFilter)
      : presensiList
    const hadir = filtered.filter((p) => p.status === 'hadir').length
    const sakit = filtered.filter((p) => p.status === 'sakit').length
    const izin = filtered.filter((p) => p.status === 'izin').length
    const alpha = filtered.filter((p) => p.status === 'alpha').length
    const total = hadir + sakit + izin + alpha
    const hari = new Set(filtered.map((p) => p.tanggal)).size
    return { hadir, sakit, izin, alpha, total, rataHarian: hari > 0 ? Math.round(hadir / hari) : 0 }
  }, [presensiList, kelasFilter])

  const handleExportAbsensi = useCallback(() => {
    const rows = presensiByBulan.map((d) => {
      const total = d.hadir + d.sakit + d.izin + d.alpha
      const persen = total > 0 ? Math.round((d.hadir / total) * 100) + '%' : '-'
      return { ...d, total, persen }
    })
    const label = kelasFilter ? `absensi-${kelasList.find((k) => k.id === kelasFilter)?.nama || 'filtered'}` : 'absensi-semua'
    exportToCsv(`rekap-${label}.csv`, rows)
  }, [presensiByBulan, kelasFilter, kelasList])

  /* ====== NILAI ====== */
  const [nilaiKelasFilter, setNilaiKelasFilter] = useState('')
  const [nilaiMapelFilter, setNilaiMapelFilter] = useState('')
  const [nilaiSemester, setNilaiSemester] = useState('1')

  const filteredNilai = useMemo(() => {
    return nilaiList.filter((n) => {
      if (nilaiKelasFilter && n.kelasId !== nilaiKelasFilter) return false
      if (nilaiMapelFilter && n.mapelId !== nilaiMapelFilter) return false
      if (n.semester !== nilaiSemester) return false
      return true
    })
  }, [nilaiList, nilaiKelasFilter, nilaiMapelFilter, nilaiSemester])

  const nilaiStats = useMemo(() => {
    if (filteredNilai.length === 0) return { avgAkhir: 0, max: 0, min: 0, gradeDist: { A: 0, B: 0, C: 0, D: 0 }, count: 0 }
    const grades = { A: 0, B: 0, C: 0, D: 0 }
    let total = 0, max = 0, min = 100
    for (const n of filteredNilai) {
      total += n.akhir
      if (n.akhir > max) max = n.akhir
      if (n.akhir < min) min = n.akhir
      if (n.grade in grades) grades[n.grade as keyof typeof grades]++
    }
    return { avgAkhir: Math.round(total / filteredNilai.length), max, min, gradeDist: grades, count: filteredNilai.length }
  }, [filteredNilai])

  const gradePieData = useMemo(() => {
    return Object.entries(nilaiStats.gradeDist)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name: `Grade ${name}`, value }))
  }, [nilaiStats])

  const handleExportNilai = useCallback(() => {
    const rows = filteredNilai.map((n) => {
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
    exportToCsv('rekap-nilai.csv', rows)
  }, [filteredNilai, siswaList, mapelList, kelasList])

  /* ====== STATISTIK ====== */
  const totalSiswa = siswaList.length
  const totalGuru = guruList.length
  const totalKelas = kelasList.length
  const totalAbsensi = presensiList.length
  const totalNilai = nilaiList.length
  const siswaAktifAbsensi = new Set(presensiList.map((p) => p.siswaId)).size
  const siswaDenganNilai = new Set(nilaiList.map((n) => n.siswaId)).size

  const presensiPie = useMemo(() => {
    return [
      { name: 'Hadir', value: absensiRingkasan.hadir },
      { name: 'Sakit', value: absensiRingkasan.sakit },
      { name: 'Izin', value: absensiRingkasan.izin },
      { name: 'Alpha', value: absensiRingkasan.alpha },
    ].filter((d) => d.value > 0)
  }, [absensiRingkasan])

  /* ====== EXPORT DATA ====== */
  const [exportLoading, setExportLoading] = useState<string | null>(null)

  const handleBulkExport = useCallback(async (collectionName: string) => {
    setExportLoading(collectionName)
    try {
      const { collection, getDocs } = await import('firebase/firestore')
      const snap = await getDocs(collection(db, collectionName))
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      exportToCsv(`${collectionName}.csv`, rows as Record<string, unknown>[])
      await logActivity('export_data', `Export data ${collectionName}: ${rows.length} baris`)
    } catch (err) {
      alert(`Gagal export ${collectionName}: ${err instanceof Error ? err.message : 'error'}`)
    } finally {
      setExportLoading(null)
    }
  }, [])

  const handleFullBackup = useCallback(async () => {
    setExportLoading('backup')
    try {
      const { collection, getDocs } = await import('firebase/firestore')
      const collections = ['siswa', 'guru', 'kelas', 'mataPelajaran', 'presensi', 'nilai', 'pengumuman', 'tugas', 'jurnal', 'users', 'activityLog']
      const backup: Record<string, unknown[]> = {}
      for (const name of collections) {
        const snap = await getDocs(collection(db, name))
        backup[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      }
      const json = JSON.stringify(backup, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `simpatik-backup-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      await logActivity('full_backup', `Backup lengkap: ${Object.values(backup).reduce((s, a) => s + a.length, 0)} dokumen`)
    } catch (err) {
      alert(`Gagal backup: ${err instanceof Error ? err.message : 'error'}`)
    } finally {
      setExportLoading(null)
    }
  }, [])

  /* ====== Render Helpers ====== */
  function renderTabButton(t: typeof TAB_LIST[number]) {
    const active = tab === t.key
    return (
      <button
        key={t.key}
        onClick={() => setTab(t.key)}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 whitespace-nowrap ${
          active
            ? 'bg-brand-600 text-white shadow-sm'
            : 'text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-700'
        }`}
      >
        <span>{t.icon}</span>
        {t.label}
      </button>
    )
  }

  return (
    <div className="page-enter space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Laporan</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Rekap, statistik, dan export data sekolah</p>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 overflow-x-auto pb-1">
        {TAB_LIST.map(renderTabButton)}
      </div>

      {/* ============ TAB: ABSENSI ============ */}
      {tab === 'absensi' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <select value={kelasFilter} onChange={(e) => setKelasFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm">
              <option value="">Semua Kelas</option>
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>{k.tingkat} {k.jurusan} {k.nama}</option>
              ))}
            </select>
            <select value={bulanFilter} onChange={(e) => setBulanFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm">
              <option value="Semua">Semua Bulan</option>
              {BULAN.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            <button onClick={handleExportAbsensi}
              className="ml-auto flex items-center gap-2 text-sm bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 transition-colors">
              ⬇️ Export CSV
            </button>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Total Kehadiran</p>
              <p className="text-xl font-bold mt-1 text-brand-600">{absensiRingkasan.hadir.toLocaleString()}</p>
            </div>
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Rata-rata Harian</p>
              <p className="text-xl font-bold mt-1 text-blue-600">{absensiRingkasan.rataHarian}</p>
            </div>
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Total Sakit / Izin</p>
              <p className="text-xl font-bold mt-1 text-amber-600">{absensiRingkasan.sakit + absensiRingkasan.izin}</p>
            </div>
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Total Alpha</p>
              <p className="text-xl font-bold mt-1 text-red-600">{absensiRingkasan.alpha}</p>
            </div>
          </div>

          {/* Chart */}
          <div className="card">
            <h3 className="widget-title">Grafik Absensi per Bulan</h3>
            <div className="h-72">
              {filteredPresensi.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">Belum ada data presensi.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={filteredPresensi} barCategoryGap={8}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="bulan" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                    <Legend />
                    <Bar dataKey="hadir" fill="#166534" radius={[4, 4, 0, 0]} name="Hadir" />
                    <Bar dataKey="sakit" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Sakit" />
                    <Bar dataKey="izin" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Izin" />
                    <Bar dataKey="alpha" fill="#dc2626" radius={[4, 4, 0, 0]} name="Alpha" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Detail Table */}
          {filteredPresensi.length > 0 && (
            <div className="card">
              <h3 className="widget-title mb-3">Detail per Bulan</h3>
              <div className="overflow-x-auto">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Bulan</th>
                      <th>Hadir</th>
                      <th>Sakit</th>
                      <th>Izin</th>
                      <th>Alpha</th>
                      <th>Total</th>
                      <th>Kehadiran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPresensi.map((d) => {
                      const total = d.hadir + d.sakit + d.izin + d.alpha
                      const persen = total > 0 ? Math.round((d.hadir / total) * 100) : 0
                      return (
                        <tr key={d.bulan}>
                          <td className="font-medium">{d.bulan}</td>
                          <td className="text-green-600">{d.hadir}</td>
                          <td className="text-amber-600">{d.sakit}</td>
                          <td className="text-blue-600">{d.izin}</td>
                          <td className="text-red-600">{d.alpha}</td>
                          <td className="font-medium">{total}</td>
                          <td>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                              persen >= 90 ? 'bg-green-100 text-green-700' :
                              persen >= 75 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
                            }`}>{persen}%</span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============ TAB: NILAI ============ */}
      {tab === 'nilai' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <select value={nilaiKelasFilter} onChange={(e) => setNilaiKelasFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm">
              <option value="">Semua Kelas</option>
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>{k.tingkat} {k.jurusan} {k.nama}</option>
              ))}
            </select>
            <select value={nilaiMapelFilter} onChange={(e) => setNilaiMapelFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm">
              <option value="">Semua Mapel</option>
              {mapelList.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
            </select>
            <select value={nilaiSemester} onChange={(e) => setNilaiSemester(e.target.value)}
              className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm">
              <option value="1">Semester 1 (Ganjil)</option>
              <option value="2">Semester 2 (Genap)</option>
            </select>
            <button onClick={handleExportNilai}
              className="ml-auto flex items-center gap-2 text-sm bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 transition-colors">
              ⬇️ Export CSV
            </button>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Total Nilai</p>
              <p className="text-xl font-bold mt-1 text-brand-600">{nilaiStats.count}</p>
            </div>
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Rata-rata</p>
              <p className="text-xl font-bold mt-1 text-blue-600">{nilaiStats.avgAkhir}</p>
            </div>
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Tertinggi</p>
              <p className="text-xl font-bold mt-1 text-emerald-600">{nilaiStats.max}</p>
            </div>
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Terendah</p>
              <p className="text-xl font-bold mt-1 text-red-600">{nilaiStats.min}</p>
            </div>
          </div>

          {/* Grade Distribution Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card">
              <h3 className="widget-title">Distribusi Grade</h3>
              <div className="h-56 flex items-center justify-center">
                {gradePieData.length === 0 ? (
                  <span className="text-sm text-slate-400">Belum ada data nilai.</span>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={gradePieData} dataKey="value" nameKey="name"
                        cx="50%" cy="50%" outerRadius={80} innerRadius={40}
                        label={({ name, percent = 0 }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      >
                        {gradePieData.map((_, i) => (
                          <Cell key={i} fill={['#166534', '#3b82f6', '#f59e0b', '#dc2626'][i] || '#94a3b8'} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Grade Summary Table */}
            <div className="card">
              <h3 className="widget-title">Ringkasan Grade</h3>
              <table className="dashboard-table mt-3">
                <thead>
                  <tr>
                    <th>Grade</th>
                    <th>Jumlah</th>
                    <th>Persentase</th>
                  </tr>
                </thead>
                <tbody>
                  {(['A', 'B', 'C', 'D'] as const).map((g) => {
                    const count = nilaiStats.gradeDist[g]
                    const pct = nilaiStats.count > 0 ? Math.round((count / nilaiStats.count) * 100) : 0
                    return (
                      <tr key={g}>
                        <td><span className="font-bold text-lg">{g}</span></td>
                        <td>{count}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="h-2 bg-slate-100 rounded-full flex-1 max-w-[120px]">
                              <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-xs text-slate-500">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Nilai Detail Table */}
          <div className="card">
            <h3 className="widget-title mb-3">Detail Nilai Siswa</h3>
            <div className="overflow-x-auto">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>NIS</th>
                    <th>Siswa</th>
                    <th>Kelas</th>
                    <th>Mapel</th>
                    <th>Tugas</th>
                    <th>UTS</th>
                    <th>UAS</th>
                    <th>Akhir</th>
                    <th>Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredNilai.length === 0 ? (
                    <tr><td colSpan={10} className="text-center text-slate-400 py-8">Belum ada data nilai dengan filter ini.</td></tr>
                  ) : (
                    filteredNilai.map((n, i) => {
                      const siswa = siswaList.find((s) => s.id === n.siswaId)
                      const mapel = mapelList.find((m) => m.id === n.mapelId)
                      const kelas = kelasList.find((k) => k.id === n.kelasId)
                      const gradeColor = n.grade === 'A' ? 'text-green-600' : n.grade === 'B' ? 'text-blue-600' : n.grade === 'C' ? 'text-yellow-600' : 'text-red-600'
                      return (
                        <tr key={n.id}>
                          <td className="text-slate-400">{i + 1}</td>
                          <td>{siswa?.nis || '-'}</td>
                          <td className="font-medium">{siswa?.nama || '-'}</td>
                          <td>{kelas?.nama || '-'}</td>
                          <td>{mapel?.nama || '-'}</td>
                          <td>{n.tugas}</td>
                          <td>{n.uts}</td>
                          <td>{n.uas}</td>
                          <td className="font-semibold">{n.akhir}</td>
                          <td><span className={`font-bold ${gradeColor}`}>{n.grade}</span></td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============ TAB: STATISTIK ============ */}
      {tab === 'statistik' && (
        <div className="space-y-5">
          {/* Overview KPI */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="kpi-card border-l-4 border-brand-600">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Total Siswa</p>
              <p className="text-2xl font-bold mt-1 text-brand-600">{totalSiswa}</p>
            </div>
            <div className="kpi-card border-l-4 border-blue-600">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Total Guru</p>
              <p className="text-2xl font-bold mt-1 text-blue-600">{totalGuru}</p>
            </div>
            <div className="kpi-card border-l-4 border-amber-600">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Total Kelas</p>
              <p className="text-2xl font-bold mt-1 text-amber-600">{totalKelas}</p>
            </div>
            <div className="kpi-card border-l-4 border-purple-600">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Total Mapel</p>
              <p className="text-2xl font-bold mt-1 text-purple-600">{mapelList.length}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Entri Absensi</p>
              <p className="text-xl font-bold mt-1">{totalAbsensi.toLocaleString()}</p>
              <p className="text-[10px] text-slate-400">{siswaAktifAbsensi} siswa aktif</p>
            </div>
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Entri Nilai</p>
              <p className="text-xl font-bold mt-1">{totalNilai.toLocaleString()}</p>
              <p className="text-[10px] text-slate-400">{siswaDenganNilai} siswa dinilai</p>
            </div>
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Total Pengumuman</p>
              <p className="text-xl font-bold mt-1">{/* We don't fetch pengumuman for perf */}'?'</p>
            </div>
            <div className="kpi-card">
              <p className="text-xs text-slate-500 dark:text-zinc-400">Total Tugas</p>
              <p className="text-xl font-bold mt-1">{/* We don't fetch tugas for perf */}'?'</p>
            </div>
          </div>

          {/* Absensi Pie */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="card">
              <h3 className="widget-title">Distribusi Status Absensi</h3>
              <div className="h-56 flex items-center justify-center">
                {presensiPie.length === 0 ? (
                  <span className="text-sm text-slate-400">Belum ada data.</span>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={presensiPie} dataKey="value" nameKey="name"
                        cx="50%" cy="50%" outerRadius={80} innerRadius={40}
                        label={({ name, percent = 0 }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      >
                        {presensiPie.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="card">
              <h3 className="widget-title">Ringkasan Cepat</h3>
              <div className="space-y-3 mt-3">
                <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-zinc-700/50 rounded-lg">
                  <span className="text-sm text-slate-600 dark:text-zinc-300">Siswa dengan nilai</span>
                  <span className="font-bold">{totalSiswa > 0 ? Math.round((siswaDenganNilai / totalSiswa) * 100) : 0}%</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-zinc-700/50 rounded-lg">
                  <span className="text-sm text-slate-600 dark:text-zinc-300">Siswa aktif absensi</span>
                  <span className="font-bold">{totalSiswa > 0 ? Math.round((siswaAktifAbsensi / totalSiswa) * 100) : 0}%</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-zinc-700/50 rounded-lg">
                  <span className="text-sm text-slate-600 dark:text-zinc-300">Rata-rata kehadiran</span>
                  <span className="font-bold">{absensiRingkasan.total > 0 ? Math.round((absensiRingkasan.hadir / absensiRingkasan.total) * 100) : 0}%</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-zinc-700/50 rounded-lg">
                  <span className="text-sm text-slate-600 dark:text-zinc-300">Rasio guru : siswa</span>
                  <span className="font-bold">{totalGuru > 0 ? `1:${(totalSiswa / totalGuru).toFixed(1)}` : '-'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============ TAB: EXPORT DATA ============ */}
      {tab === 'export' && (
        <div className="space-y-5">
          <p className="text-sm text-slate-500 dark:text-zinc-400">Ekspor data dari seluruh koleksi database ke file CSV atau JSON.</p>

          {/* Full Backup */}
          <div className="card">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="widget-title">📦 Backup Database Lengkap</h3>
                <p className="text-xs text-slate-400 mt-1">Semua koleksi (siswa, guru, nilai, presensi, dll) dalam satu file JSON</p>
              </div>
              <button
                onClick={handleFullBackup}
                disabled={exportLoading === 'backup'}
                className="bg-brand-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-brand-700 disabled:opacity-50 transition-colors"
              >
                {exportLoading === 'backup' ? '⏳ Memproses...' : '⬇️ Backup JSON'}
              </button>
            </div>
          </div>

          {/* Individual Collections */}
          <div className="card">
            <h3 className="widget-title mb-3">Export per Koleksi</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {[
                { key: 'siswa', label: 'Siswa', icon: '👨‍🎓' },
                { key: 'guru', label: 'Guru', icon: '👨‍🏫' },
                { key: 'kelas', label: 'Kelas', icon: '🏫' },
                { key: 'mataPelajaran', label: 'Mata Pelajaran', icon: '📖' },
                { key: 'presensi', label: 'Presensi', icon: '📋' },
                { key: 'nilai', label: 'Nilai', icon: '📊' },
                { key: 'pengumuman', label: 'Pengumuman', icon: '📢' },
                { key: 'tugas', label: 'Tugas', icon: '📝' },
                { key: 'jurnal', label: 'Jurnal', icon: '📓' },
                { key: 'users', label: 'Pengguna', icon: '👥' },
                { key: 'activityLog', label: 'Log Aktivitas', icon: '📜' },
              ].map((col) => (
                <button
                  key={col.key}
                  onClick={() => handleBulkExport(col.key)}
                  disabled={exportLoading === col.key}
                  className="flex items-center gap-3 p-3 border border-line rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-700/50 disabled:opacity-50 transition-all text-left"
                >
                  <span className="text-lg">{col.icon}</span>
                  <div>
                    <div className="text-sm font-medium">{col.label}</div>
                    <div className="text-[10px] text-slate-400">CSV</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
