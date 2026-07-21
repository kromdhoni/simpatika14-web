import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCollection } from '../../lib/useCollection'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import {
  GraduationCap, Users, School, BookOpen,
  CalendarDays, Clock, ArrowUpRight,
  UserPlus, FilePlus, ClipboardCheck, FileCheck,
  CalendarPlus, BookPlus, Megaphone, FileText, Settings,
  Activity, Bell,
} from 'lucide-react'
import {
  PieChart, Pie, Cell, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts'

/* ========== Types ========== */
interface Guru { id: string; nama: string; status?: string }
interface Siswa { id: string; nama: string; kelasId: string }
interface Kelas { id: string; nama: string; jurusan: string; tingkat: string }
interface Presensi { id: string; tanggal: string; status: string; siswaId: string; kelasId: string }
interface Pengumuman { id: string; judul: string; isi: string; tanggal: string }
interface Mapel { id: string; nama: string }
interface Jadwal { id: string; hari: string; jamMulai: string; jamSelesai: string; mapel: string; kelasId: string; guruId: string; ruangan?: string }

/* ========== Sub-komponen ========== */

function KpiCard({ icon: Icon, label, value, sub, trend }: {
  icon: any; label: string; value: number | string; sub?: string; trend?: string
}) {
  return (
    <div className="kpi-card">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400 dark:text-zinc-500 uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-zinc-100 mt-1">{value}</p>
          {sub && <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">{sub}</p>}
        </div>
        <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
          <Icon size={20} />
        </div>
      </div>
      {trend && (
        <div className="flex items-center gap-1 mt-2 text-xs text-green-600">
          <ArrowUpRight size={12} />
          {trend}
        </div>
      )}
    </div>
  )
}

function QuickActionBtn({ icon: Icon, label, onClick }: { icon: any; label: string; onClick?: () => void }) {
  return (
    <button className="quick-action-btn" onClick={onClick}>
      <Icon size={22} />
      <span>{label}</span>
    </button>
  )
}

function JadwalTable({ data }: { data: any[] }) {
  return (
    <table className="dashboard-table">
      <thead>
        <tr>
          <th>Waktu</th>
          <th>Mapel</th>
          <th>Kelas</th>
          <th>Guru</th>
          <th>Ruangan</th>
        </tr>
      </thead>
      <tbody>
        {data.slice(0, 5).map((j, idx) => (
          <tr key={idx}>
            <td className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">{j.jamMulai}-{j.jamSelesai}</td>
            <td className="font-medium">{j.mapel}</td>
            <td className="text-sm">{j.kelas}</td>
            <td className="text-sm">{j.guru}</td>
            <td><span className="badge-blue">{j.ruangan || '-'}</span></td>
          </tr>
        ))}
        {data.length === 0 && (
          <tr><td colSpan={5} className="text-center text-slate-400 dark:text-zinc-500 py-4 text-sm">Tidak ada jadwal hari ini.</td></tr>
        )}
      </tbody>
    </table>
  )
}

/* ========== Main Dashboard ========== */
export default function DashboardPage() {
  const { data: guruList, loading: loadingGuru } = useCollection<Guru>('guru')
  const { data: siswaList, loading: loadingSiswa } = useCollection<Siswa>('siswa')
  const { data: kelasList, loading: loadingKelas } = useCollection<Kelas>('kelas')
  const { data: mapelList, loading: loadingMapel } = useCollection<Mapel>('mataPelajaran')
  const { data: presensiList } = useCollection<Presensi>('presensi')
  const { data: pengumumanList } = useCollection<Pengumuman>('pengumuman')
  const { data: jadwalList } = useCollection<Jadwal>('jadwal')

  const navigate = useNavigate()
  const [sekolahData, setSekolahData] = useState<Record<string, string>>({})

  useEffect(() => {
    getDoc(doc(db, 'pengaturan', 'sekolah'))
      .then((snap) => {
        if (snap.exists()) setSekolahData(snap.data() as Record<string, string>)
      })
      .catch(() => {})
  }, [])

  const initialLoading = loadingGuru && loadingSiswa && loadingKelas && loadingMapel

  // Statistik
  const totalGuru = guruList.length
  const guruAktif = guruList.filter((g) => g.status !== 'nonaktif').length || totalGuru
  const totalSiswa = siswaList.length
  const totalKelas = kelasList.length
  const totalMapel = mapelList.length

  // Presensi hari ini
  const today = new Date().toISOString().slice(0, 10)
  const presensiHariIni = presensiList.filter((p) => p.tanggal === today)
  const hadir = presensiHariIni.filter((p) => p.status === 'hadir').length
  const sakit = presensiHariIni.filter((p) => p.status === 'sakit').length
  const izin = presensiHariIni.filter((p) => p.status === 'izin').length
  const alpha = presensiHariIni.filter((p) => p.status === 'alpha').length

  // Jadwal hari ini
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu']
  const todayName = days[new Date().getDay()]
  const jadwalHariIni = useMemo(() =>
    jadwalList
      .filter((j) => j.hari === todayName)
      .sort((a, b) => (a.jamMulai || '').localeCompare(b.jamMulai || ''))
      .map((j) => ({
        ...j,
        kelas: kelasList.find((k) => k.id === j.kelasId)?.nama || '-',
        guru: guruList.find((g) => g.id === j.guruId)?.nama || '-',
      })),
    [jadwalList, todayName, kelasList, guruList]
  )

  // Quick actions
  const quickActions = [
    { icon: UserPlus, label: 'Tambah Guru', path: '/guru' },
    { icon: UserPlus, label: 'Tambah Siswa', path: '/siswa' },
    { icon: ClipboardCheck, label: 'Input Absensi', path: '/absensi' },
    { icon: FileCheck, label: 'Input Nilai', path: '/nilai' },
    { icon: CalendarPlus, label: 'Jadwal Mengajar', path: '/jadwal' },
    { icon: BookPlus, label: 'Tambah Kelas', path: '/kelas' },
    { icon: FilePlus, label: 'Tugas Baru', path: '/tugas' },
    { icon: Megaphone, label: 'Pengumuman', path: '/pengumuman' },
    { icon: FileText, label: 'Laporan', path: '/laporan' },
    { icon: Settings, label: 'Pengaturan', path: '/pengaturan' },
  ]

  // Aktivitas terbaru (dummy)
  const aktivitas = [
    { icon: ClipboardCheck, text: 'Guru melakukan absensi', time: '10 menit lalu', color: 'bg-brand-500' },
    { icon: Users, text: 'Admin menambah siswa baru', time: '1 jam lalu', color: 'bg-blue-500' },
    { icon: Megaphone, text: 'Guru membuat pengumuman', time: '2 jam lalu', color: 'bg-amber-500' },
    { icon: CalendarDays, text: 'Perubahan jadwal pelajaran', time: '3 jam lalu', color: 'bg-purple-500' },
    { icon: FileCheck, text: 'Nilai siswa diinput', time: '5 jam lalu', color: 'bg-green-500' },
  ]

  // Statistik siswa per kelas (donut)
  const siswaPerKelas = useMemo(() =>
    kelasList.map((k) => ({
      name: `${k.tingkat} ${k.jurusan} ${k.nama}`,
      value: siswaList.filter((s) => s.kelasId === k.id).length,
    })),
    [kelasList, siswaList]
  )

  // Grafik absensi mingguan (dummy)
  const grafikAbsensi = [
    { hari: 'Sen', hadir: 210, sakit: 5, izin: 8, alpha: 2 },
    { hari: 'Sel', hadir: 205, sakit: 7, izin: 6, alpha: 4 },
    { hari: 'Rab', hadir: 215, sakit: 3, izin: 4, alpha: 1 },
    { hari: 'Kam', hadir: 208, sakit: 6, izin: 7, alpha: 3 },
    { hari: 'Jum', hadir: 200, sakit: 8, izin: 5, alpha: 6 },
    { hari: 'Sab', hadir: 195, sakit: 4, izin: 3, alpha: 2 },
  ]

  const COLORS = ['#2e7d32', '#66bb6a', '#a5d6a7', '#c8e6c9', '#1b5e20', '#4caf50']

  // Pengumuman terbaru (3 item)
  const pengumumanTerbaru = [...pengumumanList]
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
    .slice(0, 3)

  // Info sekolah (dari Firestore)
  const infoSekolah = [
    { label: 'Nama', value: sekolahData.nama || 'SMK YPM 14 Sumobito' },
    { label: 'Alamat', value: sekolahData.alamat || 'Sumobito, Jombang' },
    { label: 'NPSN', value: sekolahData.npsn || '-' },
    { label: 'Akreditasi', value: sekolahData.akreditasi || '-' },
    { label: 'Kepala Sekolah', value: sekolahData.kepalaSekolah || '-' },
    { label: 'Email', value: sekolahData.email || 'admin@ypm14.com' },
    { label: 'Telepon', value: sekolahData.telepon || '-' },
    { label: 'Website', value: sekolahData.website || '-' },
    { label: 'Tahun Ajaran', value: '2026/2027' },
  ]

  return (
    <div className="page-enter space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Dashboard</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Ringkasan informasi sekolah hari ini</p>
      </div>

      {/* === ROW 1: KPI Cards === */}
      {initialLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="h-28 bg-slate-100 dark:bg-zinc-700 rounded-xl animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard icon={GraduationCap} label="Total Guru" value={totalGuru} sub={`${guruAktif} aktif`} trend="12% dari bulan lalu" />
          <KpiCard icon={Users} label="Total Siswa" value={totalSiswa} sub={`${presensiHariIni.filter(p=>p.status).length} hadir hari ini`} trend="5% dari bulan lalu" />
          <KpiCard icon={School} label="Total Kelas" value={totalKelas} sub="Aktif" />
          <KpiCard icon={BookOpen} label="Mata Pelajaran" value={totalMapel} sub="Semua jurusan" />
        </div>
      )}

      {/* === ROW 2: Jadwal + Pending Tasks === */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Jadwal Hari Ini */}
        <div className="card lg:col-span-2">
          <div className="widget-title">
            <CalendarDays size={16} className="text-brand-500" />
            Jadwal Hari Ini — {todayName}
          </div>
          <JadwalTable data={jadwalHariIni} />
          {jadwalHariIni.length > 5 && (
            <button className="text-xs text-brand-600 hover:text-brand-700 font-medium mt-2">Lihat Semua →</button>
          )}
        </div>

        {/* Pending Tasks */}
        <div className="card">
          <div className="widget-title">
            <Clock size={16} className="text-amber-500" />
            Pending Tasks
          </div>
          <div className="space-y-3">
            {[
              { label: 'Tugas Belum Dinilai', count: 12, color: 'bg-red-100 text-red-600' },
              { label: 'Absensi Belum Diisi', count: 5, color: 'bg-amber-100 text-amber-600' },
              { label: 'Izin Guru Menunggu', count: 3, color: 'bg-blue-100 text-blue-600' },
              { label: 'Draft Pengumuman', count: 2, color: 'bg-purple-100 text-purple-600' },
            ].map((task) => (
              <div key={task.label} className="flex items-center justify-between py-2 border-b border-slate-50 dark:border-zinc-700/50 last:border-0">
                <span className="text-sm text-slate-600 dark:text-zinc-300">{task.label}</span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${task.color}`}>{task.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* === ROW 3: Absensi Hari Ini + Statistik Siswa + Grafik === */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Absensi Hari Ini */}
        <div className="card">
          <div className="widget-title">
            <ClipboardCheck size={16} className="text-brand-500" />
            Absensi Hari Ini
          </div>
          <div className="flex items-center gap-3 mb-3">
            <span className="text-xs text-slate-500 dark:text-zinc-400">Total: {presensiHariIni.filter(p=>p.status).length}/{totalSiswa} siswa</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Hadir', count: hadir, color: 'bg-green-100 text-green-700' },
              { label: 'Sakit', count: sakit, color: 'bg-amber-100 text-amber-700' },
              { label: 'Izin', count: izin, color: 'bg-blue-100 text-blue-700' },
              { label: 'Alpha', count: alpha, color: 'bg-red-100 text-red-700' },
            ].map((s) => (
              <div key={s.label} className={`rounded-lg p-2.5 ${s.color.replace('text-', 'text-').replace('bg-', 'bg-')}`}
                style={{backgroundColor: s.color.split(' ')[0], color: s.color.split(' ')[1]}}>
                <div className="text-[10px] font-medium opacity-75">{s.label}</div>
                <div className="text-lg font-bold">{s.count}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Statistik Siswa (Donut) */}
        <div className="card">
          <div className="widget-title">
            <Users size={16} className="text-brand-500" />
            Statistik Siswa
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={siswaPerKelas.filter(s => s.value > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={70}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {siswaPerKelas.filter(s => s.value > 0).map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-1 mt-1">
            {siswaPerKelas.filter(s => s.value > 0).slice(0, 6).map((s, idx) => (
              <div key={s.name} className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-zinc-400">
                <span className="w-2 h-2 rounded-full shrink-0" style={{backgroundColor: COLORS[idx % COLORS.length]}} />
                <span className="truncate">{s.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Grafik Absensi Mingguan */}
        <div className="card">
          <div className="widget-title">
            <Activity size={16} className="text-brand-500" />
            Absensi Mingguan
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={grafikAbsensi}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="hari" tick={{fontSize: 11}} stroke="#94a3b8" />
                <YAxis tick={{fontSize: 11}} stroke="#94a3b8" />
                <Tooltip />
                <Line type="monotone" dataKey="hadir" stroke="#2e7d32" strokeWidth={2} dot={{r: 3}} />
                <Line type="monotone" dataKey="sakit" stroke="#f59e0b" strokeWidth={2} dot={{r: 3}} />
                <Line type="monotone" dataKey="izin" stroke="#3b82f6" strokeWidth={2} dot={{r: 3}} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* === ROW 4: Quick Action === */}
      <div className="card">
        <div className="widget-title">
          <Bell size={16} className="text-brand-500" />
          Quick Action
        </div>
        <div className="grid grid-cols-5 sm:grid-cols-5 gap-3">
          {quickActions.slice(0, 10).map((qa) => (
            <QuickActionBtn key={qa.label} icon={qa.icon} label={qa.label} onClick={() => navigate(qa.path)} />
          ))}
        </div>
      </div>

      {/* === ROW 5: Aktivitas + Info Sekolah + Pengumuman === */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Aktivitas Terbaru */}
        <div className="card lg:col-span-2">
          <div className="widget-title">
            <Activity size={16} className="text-brand-500" />
            Aktivitas Terbaru
          </div>
          <div>
            {aktivitas.map((a, idx) => (
              <div key={idx} className="activity-item">
                <div className={`activity-dot ${a.color}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-700 dark:text-zinc-200">{a.text}</p>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">{a.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Informasi Sekolah */}
        <div className="card">
          <div className="widget-title">
            <School size={16} className="text-brand-500" />
            Informasi Sekolah
          </div>
          <div className="space-y-2.5">
            {infoSekolah.map((info) => (
              <div key={info.label} className="text-sm">
                <span className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-zinc-500 block">{info.label}</span>
                <span className="text-slate-700 dark:text-zinc-200 font-medium">{info.value}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-line">
            <button className="w-full text-xs bg-brand-50 text-brand-700 py-2 rounded-lg font-medium hover:bg-brand-100 transition-colors">
              Buat Pengumuman Baru
            </button>
          </div>
        </div>
      </div>

      {/* Pengumuman Terbaru */}
      <div className="card">
        <div className="widget-title">
          <Megaphone size={16} className="text-brand-500" />
          Pengumuman Terbaru
        </div>
        {pengumumanTerbaru.length === 0 ? (
          <p className="text-sm text-slate-400 dark:text-zinc-500 py-2">Belum ada pengumuman.</p>
        ) : (
          <div className="space-y-2">
            {pengumumanTerbaru.map((p) => (
              <div key={p.id} className="flex items-start gap-3 py-2 border-b border-slate-50 dark:border-zinc-700/50 last:border-0">
                <Megaphone size={14} className="text-slate-400 dark:text-zinc-500 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-700 dark:text-zinc-200">{p.judul}</p>
                  <p className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5 line-clamp-1">{p.isi}</p>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 shrink-0">{p.tanggal}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="text-center text-[11px] text-slate-400 dark:text-zinc-500 py-4 border-t border-line">
        © {new Date().getFullYear()} SIMPATIKA 14 · All rights reserved · Version 1.0.0
      </div>
    </div>
  )
}
