import { useCallback, useState } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { exportToCsv } from '../../lib/exportCsv'
import { logActivity } from '../../lib/activityLog'

const COLLECTIONS = [
  { key:'siswa', label:'Siswa', icon:'👨‍🎓' }, { key:'guru', label:'Guru', icon:'👨‍🏫' },
  { key:'kelas', label:'Kelas', icon:'🏫' }, { key:'mataPelajaran', label:'Mata Pelajaran', icon:'📖' },
  { key:'presensi', label:'Presensi', icon:'📋' }, { key:'nilai', label:'Nilai', icon:'📊' },
  { key:'pengumuman', label:'Pengumuman', icon:'📢' }, { key:'tugas', label:'Tugas', icon:'📝' },
  { key:'jurnal', label:'Jurnal', icon:'📓' }, { key:'users', label:'Pengguna', icon:'👥' },
  { key:'activityLog', label:'Log Aktivitas', icon:'📜' },
]

export default function LaporanExportPage() {
  const [loading, setLoading] = useState<string|null>(null)

  const handleExport = useCallback(async (collectionName:string)=>{
    setLoading(collectionName)
    try {
      const snap = await getDocs(collection(db, collectionName))
      const rows = snap.docs.map(d=>({id:d.id, ...d.data()}))
      exportToCsv(`${collectionName}.csv`, rows as Record<string,unknown>[])
      await logActivity('export_data', `Export ${collectionName}: ${rows.length} baris`)
    } catch(err){ alert(`Gagal export ${collectionName}: ${err instanceof Error?err.message:'error'}`) }
    finally { setLoading(null) }
  },[])

  const handleFullBackup = useCallback(async ()=>{
    setLoading('backup')
    try {
      const names = COLLECTIONS.map(c=>c.key)
      const backup:Record<string,unknown[]>={}
      for(const name of names){const snap=await getDocs(collection(db,name));backup[name]=snap.docs.map(d=>({id:d.id,...d.data()}))}
      const json = JSON.stringify(backup,null,2)
      const blob = new Blob([json],{type:'application/json'});const url=URL.createObjectURL(blob)
      const a=document.createElement('a');a.href=url;a.download=`simpatik-backup-${new Date().toISOString().slice(0,10)}.json`;a.click()
      URL.revokeObjectURL(url)
      await logActivity('full_backup',`Backup lengkap: ${Object.values(backup).reduce((s,a)=>s+a.length,0)} dokumen`)
    } catch(err){ alert(`Gagal backup: ${err instanceof Error?err.message:'error'}`) }
    finally { setLoading(null) }
  },[])

  return (
    <div className="page-enter space-y-5">
      <div><h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Export Data</h1><p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Ekspor data dari seluruh koleksi database ke file CSV atau JSON.</p></div>

      <div className="card"><div className="flex items-center justify-between">
        <div><h3 className="widget-title">📦 Backup Database Lengkap</h3><p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">Semua koleksi dalam satu file JSON</p></div>
        <button onClick={handleFullBackup} disabled={loading==='backup'} className="bg-brand-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-brand-700 disabled:opacity-50 transition-colors">{loading==='backup'?'⏳ Memproses...':'⬇️ Backup JSON'}</button>
      </div></div>

      <div className="card"><h3 className="widget-title mb-3">Export per Koleksi</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {COLLECTIONS.map(col=>(
            <button key={col.key} onClick={()=>handleExport(col.key)} disabled={loading===col.key}
              className="flex items-center gap-3 p-3 border border-line rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-700/50 disabled:opacity-50 transition-all text-left">
              <span className="text-lg">{col.icon}</span>
              <div><div className="text-sm font-medium">{col.label}</div><div className="text-[10px] text-slate-400 dark:text-zinc-500">CSV</div></div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
