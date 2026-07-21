import { useState, useCallback } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { logActivity } from '../../lib/activityLog'
import { exportToCsv } from '../../lib/exportCsv'
import { Download, Database, RefreshCw } from 'lucide-react'

const ALL_COLLECTIONS = [
  'siswa', 'guru', 'kelas', 'mataPelajaran', 'presensi', 'nilai',
  'pengumuman', 'tugas', 'jurnal', 'users', 'activityLog',
  'rolePermissions', 'pengaturan',
]

export default function BackupPage() {
  const [loading, setLoading] = useState<string | null>(null)
  const [log, setLog] = useState<string[]>([])
  const [lastBackup, setLastBackup] = useState<string | null>(null)

  const addLog = (msg: string) => setLog((prev) => [msg, ...prev].slice(0, 50))

  const handleFullBackup = useCallback(async () => {
    setLoading('full')
    addLog('⏳ Memulai backup database lengkap...')
    try {
      const backup: Record<string, unknown[]> = {}
      let failed: string[] = []
      for (const name of ALL_COLLECTIONS) {
        addLog(`  → ${name}...`)
        try {
          const snap = await getDocs(collection(db, name))
          backup[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
          addLog(`  ✓ ${name}: ${snap.size} dokumen`)
        } catch (e: any) {
          failed.push(name)
          addLog(`  ⚠ ${name}: ${e?.message || 'error'} (skip)`)
        }
      }

      const totalDocs = Object.values(backup).reduce((s, a) => s + a.length, 0)

      // JSON download
      const json = JSON.stringify(backup, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `simpatik-backup-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)

      if (failed.length > 0) {
        addLog(`⚠ Backup selesai dengan ${failed.length} koleksi gagal: ${failed.join(', ')}`)
      } else {
        addLog(`✅ Backup selesai! ${totalDocs} dokumen dari ${ALL_COLLECTIONS.length} koleksi.`)
      }
      setLastBackup(new Date().toLocaleString('id-ID'))
      await logActivity('full_backup', `Backup lengkap: ${totalDocs} dokumen dari ${ALL_COLLECTIONS.length} koleksi (${failed.length} gagal)`)
    } catch (err: any) {
      addLog(`❌ Gagal total: ${err?.message || 'error'}`)
    } finally {
      setLoading(null)
    }
  }, [])

  const handleSingleExport = useCallback(async (name: string) => {
    setLoading(name)
    addLog(`⏳ Export ${name}...`)
    try {
      const snap = await getDocs(collection(db, name))
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      exportToCsv(`${name}.csv`, rows as Record<string, unknown>[])
      addLog(`✅ ${name}: ${rows.length} baris diexport`)
      await logActivity('export_collection', `Export ${name}: ${rows.length} baris`)
    } catch (err: any) {
      addLog(`❌ ${name}: ${err?.message || 'error'}`)
    } finally {
      setLoading(null)
    }
  }, [])

  return (
    <div className="page-enter space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Backup Database</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Backup seluruh data sekolah ke file JSON atau CSV</p>
      </div>

      {/* Full Backup */}
      <div className="card">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center">
              <Database size={28} className="text-brand-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-800 dark:text-zinc-100">Backup Database Lengkap</h3>
              <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
                Semua {ALL_COLLECTIONS.length} koleksi database dalam satu file JSON.{' '}
                {lastBackup && <span className="text-brand-600">Terakhir: {lastBackup}</span>}
              </p>
            </div>
          </div>
          <button
            onClick={handleFullBackup}
            disabled={loading === 'full'}
            className="flex items-center gap-2 bg-brand-600 text-white px-6 py-3 rounded-xl font-medium text-sm hover:bg-brand-700 disabled:opacity-50 transition-colors shrink-0"
          >
            {loading === 'full' ? (
              <><RefreshCw size={16} className="animate-spin" /> Memproses...</>
            ) : (
              <><Download size={16} /> Backup Sekarang</>
            )}
          </button>
        </div>
      </div>

      {/* Individual Export */}
      <div className="card">
        <h3 className="widget-title mb-3">Export per Koleksi (CSV)</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {ALL_COLLECTIONS.map((name) => {
            const icons: Record<string, string> = {
              siswa: '👨‍🎓', guru: '👨‍🏫', kelas: '🏫', mataPelajaran: '📖',
              presensi: '📋', nilai: '📊', pengumuman: '📢', tugas: '📝',
              jurnal: '📓', users: '👥', activityLog: '📜', rolePermissions: '🔒',
              pengaturan: '⚙️',
            }
            const labels: Record<string, string> = {
              siswa: 'Siswa', guru: 'Guru', kelas: 'Kelas',
              mataPelajaran: 'Mata Pelajaran', presensi: 'Absensi',
              nilai: 'Nilai', pengumuman: 'Pengumuman', tugas: 'Tugas',
              jurnal: 'Jurnal', users: 'Pengguna', activityLog: 'Log Aktivitas',
              rolePermissions: 'Role Permission', pengaturan: 'Pengaturan',
            }
            return (
              <button key={name} onClick={() => handleSingleExport(name)}
                disabled={loading === name}
                className="flex items-center gap-3 p-3 border border-line rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-700/50 disabled:opacity-50 transition-all text-left"
              >
                <span className="text-lg">{icons[name] || '📦'}</span>
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{labels[name] || name}</div>
                  <div className="text-[10px] text-slate-400">CSV</div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Log */}
      {log.length > 0 && (
        <div className="card">
          <h3 className="widget-title mb-3">Log Backup</h3>
          <div className="space-y-1 text-xs font-mono max-h-40 overflow-y-auto">
            {log.map((msg, i) => (
              <div key={i} className={`px-2 py-1 rounded ${
                msg.startsWith('✅') ? 'text-green-600' :
                msg.startsWith('❌') ? 'text-red-500' :
                msg.startsWith('⏳') ? 'text-blue-500' :
                'text-slate-500'
              }`}>{msg}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
