import { useState, useEffect, useMemo } from 'react'
import { collection, getDocs, query, orderBy, limit as firestoreLimit, Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { exportToCsv } from '../../lib/exportCsv'
import { Search, Download } from 'lucide-react'

interface ActivityEntry {
  id: string
  action: string
  detail: string
  uid: string
  nama: string
  role: string
  timestamp: Timestamp
}

const ACTION_ICONS: Record<string, string> = {
  create_user: '👤',
  update_user: '✏️',
  delete_user: '🗑️',
  toggle_user: '🔒',
  update_role_permissions: '🔐',
  full_backup: '💾',
  export_collection: '📤',
  export_data: '📥',
  login: '🔑',
  logout: '🚪',
}

function getActionIcon(action: string) {
  return ACTION_ICONS[action] || '📌'
}

function formatDate(ts: Timestamp | undefined) {
  if (!ts?.toDate) return '-'
  const d = ts.toDate()
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function LogAktivitasPage() {
  const [logs, setLogs] = useState<ActivityEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterAction, setFilterAction] = useState('')
  const [limitCount, setLimitCount] = useState(100)

  useEffect(() => {
    ;(async () => {
      setLoading(true)
      try {
        const q = query(
          collection(db, 'activityLog'),
          orderBy('timestamp', 'desc'),
          firestoreLimit(500)
        )
        const snap = await getDocs(q)
        setLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ActivityEntry))
      } catch {
        // Silent — mungkin collection belum ada
        setLogs([])
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const uniqueActions = useMemo(() => {
    const actions = new Set(logs.map((l) => l.action).filter(Boolean))
    return [...actions].sort()
  }, [logs])

  const filtered = useMemo(() => {
    let result = filterAction ? logs.filter((l) => l.action === filterAction) : logs
    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (l) =>
          l.nama?.toLowerCase().includes(q) ||
          l.detail?.toLowerCase().includes(q) ||
          l.action?.toLowerCase().includes(q)
      )
    }
    return result.slice(0, limitCount)
  }, [logs, filterAction, search, limitCount])

  const handleExport = () => {
    exportToCsv('log-aktivitas.csv', filtered.map((l) => ({
      waktu: formatDate(l.timestamp),
      aksi: l.action,
      detail: l.detail,
      nama: l.nama,
      role: l.role,
    })))
  }

  return (
    <div className="page-enter space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Log Aktivitas</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Riwayat aktivitas pengguna dalam sistem</p>
        </div>
        <button onClick={handleExport}
          disabled={filtered.length === 0}
          className="flex items-center gap-2 text-sm border border-line px-4 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-700 disabled:opacity-50 transition-colors">
          <Download size={16} /> Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text" placeholder="Cari aktivitas..."
            value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-line bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        <select value={filterAction} onChange={(e) => setFilterAction(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-line bg-transparent text-sm">
          <option value="">Semua Aksi</option>
          {uniqueActions.map((a) => (
            <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>
          ))}
        </select>
        <select value={limitCount} onChange={(e) => setLimitCount(Number(e.target.value))}
          className="px-3 py-2.5 rounded-xl border border-line bg-transparent text-sm">
          <option value={50}>50 terbaru</option>
          <option value={100}>100 terbaru</option>
          <option value={200}>200 terbaru</option>
          <option value={500}>500 terbaru</option>
        </select>
      </div>

      {/* Log List */}
      {loading ? (
        <div className="space-y-1.5">{[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-14 bg-slate-100 dark:bg-zinc-700 rounded-xl animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-slate-400 py-8 text-center">
          {search || filterAction ? 'Tidak ada aktivitas yang cocok.' : 'Belum ada aktivitas tercatat.'}
        </p>
      ) : (
        <div className="space-y-1">
          {filtered.map((log) => (
            <div key={log.id}
              className="flex items-start gap-3 p-3 rounded-xl border border-line bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700/50 transition-colors"
            >
              <div className="text-xl mt-0.5">{getActionIcon(log.action)}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-slate-700 dark:text-zinc-200">
                    {log.action?.replace(/_/g, ' ') || 'Aktivitas'}
                  </p>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">{formatDate(log.timestamp)}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">{log.detail || '-'}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] font-medium text-brand-600">{log.nama}</span>
                  <span className="text-[10px] text-slate-400">•</span>
                  <span className="text-[10px] text-slate-400">{log.role}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
