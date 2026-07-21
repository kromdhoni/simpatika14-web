import { useMemo } from 'react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import { useCollection } from '../../lib/useCollection'

interface Presensi { id: string; siswaId: string; tanggal: string; status: string }
interface Siswa { id: string }
interface Guru { id: string }
interface Nilai { id: string; siswaId: string }

const PIE_COLORS = ['#166534','#f59e0b','#3b82f6','#dc2626']

export default function LaporanStatistikPage() {
  const { data: siswaList } = useCollection<Siswa>('siswa')
  const { data: guruList } = useCollection<Guru>('guru')
  const { data: presensiList } = useCollection<Presensi>('presensi')
  const { data: nilaiList } = useCollection<Nilai>('nilai')
  const { data: kelasList } = useCollection('kelas')
  const { data: mapelList } = useCollection('mataPelajaran')

  const totalSiswa = siswaList.length
  const totalGuru = guruList.length
  const totalKelas = kelasList.length
  const totalAbsensi = presensiList.length
  const totalNilai = nilaiList.length
  const siswaAktifAbsensi = new Set(presensiList.map(p=>p.siswaId)).size
  const siswaDenganNilai = new Set(nilaiList.map(n=>n.siswaId)).size

  const hadir = presensiList.filter(p=>p.status==='hadir').length
  const sakit = presensiList.filter(p=>p.status==='sakit').length
  const izin = presensiList.filter(p=>p.status==='izin').length
  const alpha = presensiList.filter(p=>p.status==='alpha').length
  const totalP = hadir+sakit+izin+alpha

  const presensiPie = useMemo(()=>[
    {name:'Hadir',value:hadir},{name:'Sakit',value:sakit},{name:'Izin',value:izin},{name:'Alpha',value:alpha}
  ].filter(d=>d.value>0),[hadir,sakit,izin,alpha])

  return (
    <div className="page-enter space-y-5">
      <div><h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Statistik</h1><p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Ringkasan data sekolah secara keseluruhan</p></div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="kpi-card border-l-4 border-brand-600"><p className="text-xs text-slate-500 dark:text-zinc-400">Total Siswa</p><p className="text-2xl font-bold mt-1 text-brand-600">{totalSiswa}</p></div>
        <div className="kpi-card border-l-4 border-blue-600"><p className="text-xs text-slate-500 dark:text-zinc-400">Total Guru</p><p className="text-2xl font-bold mt-1 text-blue-600">{totalGuru}</p></div>
        <div className="kpi-card border-l-4 border-amber-600"><p className="text-xs text-slate-500 dark:text-zinc-400">Total Kelas</p><p className="text-2xl font-bold mt-1 text-amber-600">{totalKelas}</p></div>
        <div className="kpi-card border-l-4 border-purple-600"><p className="text-xs text-slate-500 dark:text-zinc-400">Total Mapel</p><p className="text-2xl font-bold mt-1 text-purple-600">{mapelList.length}</p></div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Entri Absensi</p><p className="text-xl font-bold mt-1">{totalAbsensi.toLocaleString()}</p><p className="text-[10px] text-slate-400">{siswaAktifAbsensi} siswa aktif</p></div>
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Entri Nilai</p><p className="text-xl font-bold mt-1">{totalNilai.toLocaleString()}</p><p className="text-[10px] text-slate-400">{siswaDenganNilai} siswa dinilai</p></div>
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Siswa Aktif</p><p className="text-xl font-bold mt-1">{totalSiswa>0 ? Math.round((siswaAktifAbsensi/totalSiswa)*100) : 0}%</p></div>
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Siswa Dinilai</p><p className="text-xl font-bold mt-1">{totalSiswa>0 ? Math.round((siswaDenganNilai/totalSiswa)*100) : 0}%</p></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card"><h3 className="widget-title">Distribusi Status Absensi</h3>
          <div className="h-56 flex items-center justify-center">
            {presensiPie.length===0 ? <span className="text-sm text-slate-400">Belum ada data.</span>
            : <ResponsiveContainer width="100%" height="100%"><PieChart>
                <Pie data={presensiPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={40} label={({name,percent=0})=>`${name} ${(percent*100).toFixed(0)}%`}>
                  {presensiPie.map((_,i)=><Cell key={i} fill={PIE_COLORS[i%PIE_COLORS.length]} />)}
                </Pie><Tooltip />
              </PieChart></ResponsiveContainer>}
          </div>
        </div>
        <div className="card"><h3 className="widget-title">Ringkasan Cepat</h3>
          <div className="space-y-3 mt-3">
            <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-zinc-700/50 rounded-lg"><span className="text-sm text-slate-600 dark:text-zinc-300">Siswa dengan nilai</span><span className="font-bold">{totalSiswa>0?Math.round((siswaDenganNilai/totalSiswa)*100):0}%</span></div>
            <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-zinc-700/50 rounded-lg"><span className="text-sm text-slate-600 dark:text-zinc-300">Siswa aktif absensi</span><span className="font-bold">{totalSiswa>0?Math.round((siswaAktifAbsensi/totalSiswa)*100):0}%</span></div>
            <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-zinc-700/50 rounded-lg"><span className="text-sm text-slate-600 dark:text-zinc-300">Rata-rata kehadiran</span><span className="font-bold">{totalP>0?Math.round((hadir/totalP)*100):0}%</span></div>
            <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-zinc-700/50 rounded-lg"><span className="text-sm text-slate-600 dark:text-zinc-300">Rasio guru : siswa</span><span className="font-bold">{totalGuru>0?`1:${(totalSiswa/totalGuru).toFixed(1)}`:'-'}</span></div>
          </div>
        </div>
      </div>
    </div>
  )
}
