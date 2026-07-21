import { useState, useEffect } from 'react'
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useSiswaProfile } from '../../hooks/useSiswaProfile'
import {
  BookOpen,
  Calendar,
  Clock,
  ChevronDown,
  Search,
  Loader2,
  AlertCircle,
  CheckCircle2,
  FileText,
} from 'lucide-react'

interface TugasItem {
  id: string
  judul: string
  deskripsi: string
  mapel: string
  deadline: string
  kelasId: string
  createdAt?: { toDate: () => Date }
}

function getDeadlineInfo(deadline: string): {
  label: string
  color: string
  bg: string
  isOverdue: boolean
} {
  if (!deadline) return { label: 'Tanpa deadline', color: 'text-slate-500', bg: 'bg-slate-100', isOverdue: false }
  const now = new Date()
  const deadlineDate = new Date(deadline)
  const diff = deadlineDate.getTime() - now.getTime()
  const daysLeft = Math.ceil(diff / (1000 * 60 * 60 * 24))

  if (diff < 0) return { label: 'Terlewat', color: 'text-red-600', bg: 'bg-red-100', isOverdue: true }
  if (daysLeft === 0) return { label: 'Hari ini', color: 'text-orange-600', bg: 'bg-orange-100', isOverdue: false }
  if (daysLeft <= 1) return { label: 'Besok', color: 'text-orange-600', bg: 'bg-orange-100', isOverdue: false }
  if (daysLeft <= 3) return { label: `${daysLeft} hari lagi`, color: 'text-amber-600', bg: 'bg-amber-100', isOverdue: false }
  return { label: `${daysLeft} hari lagi`, color: 'text-emerald-600', bg: 'bg-emerald-100', isOverdue: false }
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function SiswaTugasPage() {
  const { profile, loading: profileLoading } = useSiswaProfile()
  const [tugasList, setTugasList] = useState<TugasItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterMapel, setFilterMapel] = useState('semua')
  const [filterStatus, setFilterStatus] = useState<'semua' | 'aktif' | 'terlewat'>('semua')

  useEffect(() => {
    if (profileLoading || !profile?.kelasId) return

    const fetchTugas = async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'tugas'),
            where('kelasId', '==', profile.kelasId),
            orderBy('createdAt', 'desc')
          )
        )
        setTugasList(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TugasItem)))
      } catch (e) {
        console.error('Fetch tugas error:', e)
      }
      setLoading(false)
    }
    fetchTugas()
  }, [profileLoading, profile?.kelasId])

  // Daftar mapel unik untuk filter
  const mapelList = Array.from(new Set(tugasList.map((t) => t.mapel))).filter(Boolean)

  // Filter
  const filtered = tugasList.filter((t) => {
    if (search && !t.judul.toLowerCase().includes(search.toLowerCase()) && !t.mapel?.toLowerCase().includes(search.toLowerCase())) return false
    if (filterMapel !== 'semua' && t.mapel !== filterMapel) return false
    if (filterStatus === 'aktif') {
      if (!t.deadline) return true
      return new Date(t.deadline).getTime() > Date.now()
    }
    if (filterStatus === 'terlewat') {
      if (!t.deadline) return false
      return new Date(t.deadline).getTime() < Date.now()
    }
    return true
  })

  const activeCount = tugasList.filter((t) => {
    if (!t.deadline) return true
    return new Date(t.deadline).getTime() > Date.now()
  }).length

  const overdueCount = tugasList.filter((t) => {
    if (!t.deadline) return false
    return new Date(t.deadline).getTime() < Date.now()
  }).length

  if (profileLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A] flex items-center gap-2">
          <BookOpen size={24} />
          Tugas
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          {loading ? 'Memuat...' : `${tugasList.length} tugas • ${activeCount} aktif • ${overdueCount} terlewat`}
        </p>
      </div>

      {/* Search + Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari tugas..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E5E7EB] bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#166534]/20 focus:border-[#166534] transition-all"
          />
        </div>

        {/* Filter Mapel */}
        <select
          value={filterMapel}
          onChange={(e) => setFilterMapel(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-[#E5E7EB] bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#166534]/20"
        >
          <option value="semua">Semua Mapel</option>
          {mapelList.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>

        {/* Filter Status */}
        <div className="flex gap-1">
          {([
            { key: 'semua', label: 'Semua' },
            { key: 'aktif', label: 'Aktif' },
            { key: 'terlewat', label: 'Terlewat' },
          ] as const).map((f) => (
            <button
              key={f.key}
              onClick={() => setFilterStatus(f.key)}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                filterStatus === f.key
                  ? 'bg-[#166534] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={24} className="animate-spin text-slate-400" />
        </div>
      )}

      {/* Daftar Tugas */}
      {!loading && filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm py-16 text-center">
          <BookOpen size={40} className="mx-auto text-slate-300 mb-3" />
          <h3 className="font-medium text-slate-500">
            {search || filterMapel !== 'semua' || filterStatus !== 'semua'
              ? 'Tidak ada tugas yang cocok'
              : 'Belum ada tugas'}
          </h3>
          <p className="text-sm text-slate-400 mt-1">
            {search || filterMapel !== 'semua' || filterStatus !== 'semua'
              ? 'Coba ubah filter atau kata kunci pencarian'
              : 'Guru belum memberikan tugas untuk kelas ini'}
          </p>
        </div>
      ) : !loading ? (
        <div className="space-y-3">
          {filtered.map((tugas) => {
            const deadline = getDeadlineInfo(tugas.deadline)
            return (
              <div
                key={tugas.id}
                className={`bg-white rounded-2xl border shadow-sm p-5 transition-all hover:shadow-md ${
                  deadline.isOverdue
                    ? 'border-l-4 border-l-red-400 border-[#E5E7EB]'
                    : 'border-[#E5E7EB]'
                }`}
              >
                <div className="flex items-start gap-4">
                  {/* Icon */}
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    deadline.isOverdue ? 'bg-red-100' : 'bg-emerald-100'
                  }`}>
                    <FileText size={22} className={
                      deadline.isOverdue ? 'text-red-600' : 'text-emerald-700'
                    } />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-[#0F172A]">{tugas.judul}</h3>
                        <span className="inline-block mt-1 text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                          {tugas.mapel || 'Umum'}
                        </span>
                      </div>
                      <span className={`text-xs font-medium px-2 py-1 rounded-full shrink-0 ${deadline.bg} ${deadline.color}`}>
                        {deadline.isOverdue ? (
                          <span className="flex items-center gap-1">
                            <AlertCircle size={12} />
                            {deadline.label}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <Clock size={12} />
                            {deadline.label}
                          </span>
                        )}
                      </span>
                    </div>

                    {tugas.deskripsi && (
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed line-clamp-3">
                        {tugas.deskripsi}
                      </p>
                    )}

                    <div className="flex items-center gap-3 mt-3 text-xs text-slate-400">
                      <span className="flex items-center gap-1">
                        <Calendar size={12} />
                        Deadline: {formatDate(tugas.deadline) || 'Tidak ada'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
