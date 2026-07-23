import { useEffect, useState } from 'react'
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  Timestamp,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'

/* ========== Types ========== */

interface TimelineItem {
  id: string
  tanggal: Date
  type: 'Pelanggaran' | 'Konseling' | 'Home Visit'
  deskripsi: string
  detailUrl?: string
}

interface BKonseling {
  id: string
  siswaId: string
  tanggal: Timestamp
  topik: string
  catatan: string
  status: string
}

interface BPelanggaran {
  id: string
  siswaId: string
  tanggal: Timestamp
  pelanggaran: string
  kategori?: string
  sanksi?: string
}

interface BHomeVisit {
  id: string
  siswaId: string
  tanggal: Timestamp
  tujuan?: string
  catatan?: string
}

/* ========== Helpers ========== */

const TYPE_CONFIG = {
  Pelanggaran: {
    icon: '🔴',
    color: 'border-red-400 dark:border-red-500',
    bg: 'bg-red-50 dark:bg-red-950/30',
    label: 'Pelanggaran',
  },
  Konseling: {
    icon: '🟢',
    color: 'border-emerald-400 dark:border-emerald-500',
    bg: 'bg-emerald-50 dark:bg-emerald-950/30',
    label: 'Konseling',
  },
  'Home Visit': {
    icon: '🟡',
    color: 'border-amber-400 dark:border-amber-500',
    bg: 'bg-amber-50 dark:bg-amber-950/30',
    label: 'Home Visit',
  },
} as const

function formatDate(d: Date): string {
  return d.toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

/* ========== Component ========== */

interface TimelineSiswaProps {
  siswaId: string
  /** Collapsed by default when false */
  open?: boolean
}

export default function TimelineSiswa({ siswaId, open = false }: TimelineSiswaProps) {
  const [items, setItems] = useState<TimelineItem[]>([])
  const [loading, setLoading] = useState(true)
  const [collapsed, setCollapsed] = useState(!open)

  useEffect(() => {
    if (!siswaId) return

    let cancelled = false

    async function fetchTimeline() {
      setLoading(true)

      try {
        // ── Query all 3 BK collections ──
        const konselingQ = query(
          collection(db, 'bkKonseling'),
          where('siswaId', '==', siswaId),
          orderBy('tanggal', 'desc'),
        )
        const pelanggaranQ = query(
          collection(db, 'bkPelanggaran'),
          where('siswaId', '==', siswaId),
          orderBy('tanggal', 'desc'),
        )
        const homeVisitQ = query(
          collection(db, 'bkHomeVisit'),
          where('siswaId', '==', siswaId),
          orderBy('tanggal', 'desc'),
        )

        const [konselingSnap, pelanggaranSnap, homeVisitSnap] = await Promise.all([
          getDocs(konselingQ),
          getDocs(pelanggaranQ),
          getDocs(homeVisitQ),
        ])

        const timeline: TimelineItem[] = [
          ...konselingSnap.docs.map((d) => {
            const data = d.data() as BKonseling
            return {
              id: `konseling-${d.id}`,
              tanggal: data.tanggal?.toDate() ?? new Date(0),
              type: 'Konseling' as const,
              deskripsi: data.topik || 'Sesi konseling',
            }
          }),
          ...pelanggaranSnap.docs.map((d) => {
            const data = d.data() as BPelanggaran
            return {
              id: `pelanggaran-${d.id}`,
              tanggal: data.tanggal?.toDate() ?? new Date(0),
              type: 'Pelanggaran' as const,
              deskripsi: data.pelanggaran || 'Pelanggaran tercatat',
            }
          }),
          ...homeVisitSnap.docs.map((d) => {
            const data = d.data() as BHomeVisit
            return {
              id: `homevisit-${d.id}`,
              tanggal: data.tanggal?.toDate() ?? new Date(0),
              type: 'Home Visit' as const,
              deskripsi: data.tujuan || data.catatan || 'Kunjungan rumah',
            }
          }),
        ]

        // Sort by tanggal desc
        timeline.sort((a, b) => b.tanggal.getTime() - a.tanggal.getTime())

        if (!cancelled) setItems(timeline)
      } catch {
        if (!cancelled) setItems([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchTimeline()
    return () => { cancelled = true }
  }, [siswaId])

  if (!siswaId) return null

  return (
    <div className="rounded-xl border border-line dark:border-zinc-700 bg-white dark:bg-zinc-800 overflow-hidden">
      {/* Header (collapsible toggle) */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-slate-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700/50 transition-colors"
      >
        <span>Timeline Perkembangan Siswa</span>
        <span className="text-slate-400 text-xs">
          {collapsed ? 'Tampilkan' : 'Sembunyikan'}
          <span className="ml-1">{collapsed ? '▸' : '▾'}</span>
        </span>
      </button>

      {!collapsed && (
        <div className="px-4 pb-4">
          {loading ? (
            <div className="space-y-3 py-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex gap-3 animate-pulse">
                  <div className="w-8 h-8 rounded-full bg-zinc-200 dark:bg-zinc-700 flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-zinc-200 dark:bg-zinc-700 rounded w-1/3" />
                    <div className="h-3 bg-zinc-200 dark:bg-zinc-700 rounded w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-slate-400 dark:text-zinc-500 py-4 text-center">
              Belum ada catatan perkembangan untuk siswa ini.
            </p>
          ) : (
            <div className="relative ml-4">
              {/* Vertical line */}
              <div className="absolute left-[15px] top-2 bottom-2 w-0.5 bg-zinc-200 dark:bg-zinc-700" />

              <div className="space-y-4 pt-2">
                {items.map((item, idx) => {
                  const cfg = TYPE_CONFIG[item.type]
                  return (
                    <div key={item.id} className="relative flex gap-3 animate-table-row" style={{ animationDelay: `${idx * 30}ms` }}>
                      {/* Timeline dot */}
                      <div className="relative z-10 flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm bg-white dark:bg-zinc-800 border-2 border-zinc-200 dark:border-zinc-700 shadow-sm">
                        <span>{item.type === 'Pelanggaran' ? '🔴' : item.type === 'Konseling' ? '🟢' : '🟡'}</span>
                      </div>

                      {/* Content card */}
                      <div className={`flex-1 min-w-0 rounded-lg border-l-4 ${cfg.color} ${cfg.bg} p-3`}>
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 mb-1">
                          <span className={`font-semibold uppercase tracking-wider text-[10px] ${
                            item.type === 'Pelanggaran'
                              ? 'text-red-600 dark:text-red-400'
                              : item.type === 'Konseling'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}>
                            {cfg.label}
                          </span>
                          <span>&middot;</span>
                          <span>{formatDate(item.tanggal)}</span>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-zinc-300 line-clamp-2">
                          {item.deskripsi}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
