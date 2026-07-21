import { useState, useMemo, useCallback } from 'react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import { useCollection } from '../../lib/useCollection'
import { exportToCsv } from '../../lib/exportCsv'

interface Siswa { id: string; nama: string; nis?: string }
interface Kelas { id: string; nama: string }
interface Nilai { id: string; siswaId: string; mapelId: string; semester: string; kelasId: string; tahunAjaran: string; tugas: number; uts: number; uas: number; akhir: number; grade: string }
interface Mapel { id: string; nama: string }

export default function LaporanNilaiPage() {
  const { data: nilaiList } = useCollection<Nilai>('nilai')
  const { data: siswaList } = useCollection<Siswa>('siswa')
  const { data: kelasList } = useCollection<Kelas>('kelas')
  const { data: mapelList } = useCollection<Mapel>('mataPelajaran')
  const [kelasFilter, setKelasFilter] = useState('')
  const [mapelFilter, setMapelFilter] = useState('')
  const [semester, setSemester] = useState('1')

  const filteredNilai = useMemo(()=>nilaiList.filter(n=>{
    if(kelasFilter && n.kelasId!==kelasFilter) return false
    if(mapelFilter && n.mapelId!==mapelFilter) return false
    if(n.semester!==semester) return false
    return true
  }),[nilaiList, kelasFilter, mapelFilter, semester])

  const stats = useMemo(()=>{
    if(filteredNilai.length===0) return {avg:0,max:0,min:0,grades:{A:0,B:0,C:0,D:0},count:0}
    const grades={A:0,B:0,C:0,D:0}; let total=0,max=0,min=100
    for(const n of filteredNilai){total+=n.akhir;if(n.akhir>max)max=n.akhir;if(n.akhir<min)min=n.akhir;if(n.grade in grades)grades[n.grade as keyof typeof grades]++}
    return {avg:Math.round(total/filteredNilai.length),max,min,grades,count:filteredNilai.length}
  },[filteredNilai])

  const gradePie = useMemo(()=>Object.entries(stats.grades).filter(([,v])=>v>0).map(([n,v])=>({name:`Grade ${n}`,value:v})),[stats])

  const handleExport = useCallback(()=>{
    const rows = filteredNilai.map(n=>{
      const siswa = siswaList.find(s=>s.id===n.siswaId)
      const mapel = mapelList.find(m=>m.id===n.mapelId)
      const kelas = kelasList.find(k=>k.id===n.kelasId)
      return { siswa: siswa?.nama||'-', nis: siswa?.nis||'-', kelas: kelas?.nama||'-', mapel: mapel?.nama||'-', semester: n.semester, tugas: n.tugas, uts: n.uts, uas: n.uas, akhir: n.akhir, grade: n.grade }
    })
    exportToCsv('rekap-nilai.csv', rows)
  },[filteredNilai, siswaList, mapelList, kelasList])

  const COLORS = ['#166534','#3b82f6','#f59e0b','#dc2626']

  return (
    <div className="page-enter space-y-5">
      <div><h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Rekap Nilai</h1><p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Distribusi grade dan detail nilai siswa</p></div>

      <div className="flex flex-wrap items-center gap-3">
        <select value={kelasFilter} onChange={e=>setKelasFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"><option value="">Semua Kelas</option>{kelasList.map(k=><option key={k.id} value={k.id}>{k.nama}</option>)}</select>
        <select value={mapelFilter} onChange={e=>setMapelFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"><option value="">Semua Mapel</option>{mapelList.map(m=><option key={m.id} value={m.id}>{m.nama}</option>)}</select>
        <select value={semester} onChange={e=>setSemester(e.target.value)} className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"><option value="1">Semester 1 (Ganjil)</option><option value="2">Semester 2 (Genap)</option></select>
        <button onClick={handleExport} className="ml-auto flex items-center gap-2 text-sm bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 transition-colors">⬇️ Export CSV</button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Total Nilai</p><p className="text-xl font-bold mt-1 text-brand-600">{stats.count}</p></div>
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Rata-rata</p><p className="text-xl font-bold mt-1 text-blue-600">{stats.avg}</p></div>
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Tertinggi</p><p className="text-xl font-bold mt-1 text-emerald-600">{stats.max}</p></div>
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Terendah</p><p className="text-xl font-bold mt-1 text-red-600">{stats.min}</p></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card"><h3 className="widget-title">Distribusi Grade</h3>
          <div className="h-56 flex items-center justify-center">
            {gradePie.length===0 ? <span className="text-sm text-slate-400">Belum ada data nilai.</span>
            : <ResponsiveContainer width="100%" height="100%"><PieChart>
                <Pie data={gradePie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={40} label={({name,percent=0})=>`${name} ${(percent*100).toFixed(0)}%`}>
                  {gradePie.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]} />)}
                </Pie><Tooltip />
              </PieChart></ResponsiveContainer>}
          </div>
        </div>
        <div className="card"><h3 className="widget-title">Ringkasan Grade</h3>
          <table className="dashboard-table mt-3"><thead><tr><th>Grade</th><th>Jumlah</th><th>Persentase</th></tr></thead>
            <tbody>{(['A','B','C','D'] as const).map(g=>{const c=stats.grades[g];const p=stats.count>0?Math.round((c/stats.count)*100):0
            return <tr key={g}><td><span className="font-bold text-lg">{g}</span></td><td>{c}</td><td><div className="flex items-center gap-2"><div className="h-2 bg-slate-100 rounded-full flex-1 max-w-[120px]"><div className="h-full rounded-full bg-brand-500" style={{width:p+'%'}}/></div><span className="text-xs text-slate-500">{p}%</span></div></td></tr>})}</tbody>
          </table>
        </div>
      </div>

      <div className="card"><h3 className="widget-title mb-3">Detail Nilai Siswa</h3>
        <div className="overflow-x-auto"><table className="dashboard-table">
          <thead><tr><th>No</th><th>NIS</th><th>Siswa</th><th>Kelas</th><th>Mapel</th><th>Tugas</th><th>UTS</th><th>UAS</th><th>Akhir</th><th>Grade</th></tr></thead>
          <tbody>{filteredNilai.length===0 ? <tr><td colSpan={10} className="text-center text-slate-400 py-8">Belum ada data nilai dengan filter ini.</td></tr>
          : filteredNilai.map((n,i)=>{const s=siswaList.find(x=>x.id===n.siswaId);const m=mapelList.find(x=>x.id===n.mapelId);const k=kelasList.find(x=>x.id===n.kelasId);const gc=n.grade==='A'?'text-green-600':n.grade==='B'?'text-blue-600':n.grade==='C'?'text-yellow-600':'text-red-600'
          return <tr key={n.id}><td className="text-slate-400">{i+1}</td><td>{s?.nis||'-'}</td><td className="font-medium">{s?.nama||'-'}</td><td>{k?.nama||'-'}</td><td>{m?.nama||'-'}</td><td>{n.tugas}</td><td>{n.uts}</td><td>{n.uas}</td><td className="font-semibold">{n.akhir}</td><td><span className={"font-bold "+gc}>{n.grade}</span></td></tr>})}
          </tbody>
        </table></div>
      </div>
    </div>
  )
}
