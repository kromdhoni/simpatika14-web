import { useState, useMemo, useCallback } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { useCollection } from '../../lib/useCollection'
import { exportToCsv } from '../../lib/exportCsv'

interface Presensi { id: string; siswaId: string; tanggal: string; status: string; kelasId: string }
interface Kelas { id: string; nama: string; jurusan: string; tingkat: string }

const BULAN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des']
function extractBulan(t: string) { const m = parseInt(t.slice(5,7),10); return BULAN[m-1]??'?' }

export default function LaporanAbsensiPage() {
  const { data: presensiList } = useCollection<Presensi>('presensi')
  const { data: kelasList } = useCollection<Kelas>('kelas')
  const [bulanFilter, setBulanFilter] = useState('Semua')
  const [kelasFilter, setKelasFilter] = useState('')

  const presensiByBulan = useMemo(() => {
    const byBulan: Record<string,{hadir:number;sakit:number;izin:number;alpha:number}> = {}
    for (const p of presensiList) {
      if (kelasFilter && p.kelasId !== kelasFilter) continue
      const b = extractBulan(p.tanggal)
      if (!byBulan[b]) byBulan[b] = { hadir:0, sakit:0, izin:0, alpha:0 }
      const k = p.status as keyof typeof byBulan[string]
      if (k in byBulan[b]) byBulan[b][k]++
    }
    return BULAN.filter(m=>byBulan[m]).map(m=>({bulan:m,...byBulan[m]}))
  }, [presensiList, kelasFilter])

  const filteredPresensi = bulanFilter==='Semua' ? presensiByBulan : presensiByBulan.filter(d=>d.bulan===bulanFilter)

  const absensiRingkasan = useMemo(()=>{
    const f = kelasFilter ? presensiList.filter(p=>p.kelasId===kelasFilter) : presensiList
    const hadir = f.filter(p=>p.status==='hadir').length
    const sakit = f.filter(p=>p.status==='sakit').length
    const izin = f.filter(p=>p.status==='izin').length
    const alpha = f.filter(p=>p.status==='alpha').length
    const total = hadir+sakit+izin+alpha
    const hari = new Set(f.map(p=>p.tanggal)).size
    return { hadir,sakit,izin,alpha,total, rataHarian: hari>0 ? Math.round(hadir/hari) : 0 }
  }, [presensiList, kelasFilter])

  const handleExport = useCallback(()=>{
    const rows = presensiByBulan.map(d=>{
      const total = d.hadir+d.sakit+d.izin+d.alpha
      const persen = total>0 ? Math.round((d.hadir/total)*100)+'%' : '-'
      return {...d,total,persen}
    })
    const label = kelasFilter ? `absensi-${kelasList.find(k=>k.id===kelasFilter)?.nama||'filtered'}` : 'absensi-semua'
    exportToCsv(`rekap-${label}.csv`, rows)
  }, [presensiByBulan, kelasFilter, kelasList])

  return (
    <div className="page-enter space-y-5">
      <div><h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Rekap Absensi</h1><p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Grafik dan detail kehadiran siswa per bulan</p></div>

      <div className="flex flex-wrap items-center gap-3">
        <select value={kelasFilter} onChange={e=>setKelasFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm">
          <option value="">Semua Kelas</option>
          {kelasList.map(k=><option key={k.id} value={k.id}>{k.tingkat} {k.jurusan} {k.nama}</option>)}
        </select>
        <select value={bulanFilter} onChange={e=>setBulanFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm">
          <option value="Semua">Semua Bulan</option>
          {BULAN.map(b=><option key={b} value={b}>{b}</option>)}
        </select>
        <button onClick={handleExport} className="ml-auto flex items-center gap-2 text-sm bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 transition-colors">⬇️ Export CSV</button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Total Kehadiran</p><p className="text-xl font-bold mt-1 text-brand-600">{absensiRingkasan.hadir.toLocaleString()}</p></div>
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Rata-rata Harian</p><p className="text-xl font-bold mt-1 text-blue-600">{absensiRingkasan.rataHarian}</p></div>
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Total Sakit / Izin</p><p className="text-xl font-bold mt-1 text-amber-600">{absensiRingkasan.sakit+absensiRingkasan.izin}</p></div>
        <div className="kpi-card"><p className="text-xs text-slate-500 dark:text-zinc-400">Total Alpha</p><p className="text-xl font-bold mt-1 text-red-600">{absensiRingkasan.alpha}</p></div>
      </div>

      <div className="card"><h3 className="widget-title">Grafik Absensi per Bulan</h3>
        <div className="h-72">
          {filteredPresensi.length===0 ? <div className="h-full flex items-center justify-center text-sm text-slate-400">Belum ada data presensi.</div>
          : <ResponsiveContainer width="100%" height="100%"><BarChart data={filteredPresensi} barCategoryGap={8}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="bulan" tick={{fontSize:12}} /><YAxis tick={{fontSize:12}} />
              <Tooltip contentStyle={{fontSize:12,borderRadius:8}} /><Legend />
              <Bar dataKey="hadir" fill="#166534" radius={[4,4,0,0]} name="Hadir" /><Bar dataKey="sakit" fill="#f59e0b" radius={[4,4,0,0]} name="Sakit" />
              <Bar dataKey="izin" fill="#3b82f6" radius={[4,4,0,0]} name="Izin" /><Bar dataKey="alpha" fill="#dc2626" radius={[4,4,0,0]} name="Alpha" />
            </BarChart></ResponsiveContainer>}
        </div>
      </div>

      {filteredPresensi.length>0 && <div className="card"><h3 className="widget-title mb-3">Detail per Bulan</h3>
        <div className="overflow-x-auto"><table className="dashboard-table">
          <thead><tr><th>Bulan</th><th>Hadir</th><th>Sakit</th><th>Izin</th><th>Alpha</th><th>Total</th><th>Kehadiran</th></tr></thead>
          <tbody>{filteredPresensi.map(d=>{const total=d.hadir+d.sakit+d.izin+d.alpha;const p=total>0?Math.round((d.hadir/total)*100):0
            return <tr key={d.bulan}><td className="font-medium">{d.bulan}</td><td className="text-green-600">{d.hadir}</td><td className="text-amber-600">{d.sakit}</td><td className="text-blue-600">{d.izin}</td><td className="text-red-600">{d.alpha}</td><td className="font-medium">{total}</td>
            <td><span className={`text-xs font-bold px-2 py-0.5 rounded-full ${p>=90?'bg-green-100 text-green-700':p>=75?'bg-yellow-100 text-yellow-700':'bg-red-100 text-red-700'}`}>{p}%</span></td></tr>
          })}</tbody>
        </table></div>
      </div>}
    </div>
  )
}
