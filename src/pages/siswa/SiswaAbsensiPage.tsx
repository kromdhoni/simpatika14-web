import { useEffect, useState } from 'react'
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'
import { useSiswaProfile } from '../../hooks/useSiswaProfile'
import { ClipboardCheck, Loader2, AlertCircle, CalendarDays, Filter } from 'lucide-react'

interface AbsensiRecord {
  id: string
  tanggal: string
  status: 'Hadir' | 'Sakit' | 'Izin' | 'Alpa'
  keterangan?: string
  jamMasuk?: string
}

const statusColors: Record<string, string> = {
  Hadir: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  Sakit: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  Izin: 'bg-blue-100 text-blue-700 border-blue-200',
  Alpa: 'bg-red-100 text-red-700 border-red-200',
}

export default function SiswaAbsensiPage() {
  const user = useAuthStore((s) => s.user)
  const { profile, loading: profileLoading } = useSiswaProfile()
  const nis = (user?.email ?? '').split('@')[0]

  const [records, setRecords] = useState<AbsensiRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [filterBulan, setFilterBulan] = useState(() => new Date().getMonth())
  const [filterTahun, setFilterTahun] = useState(() => new Date().getFullYear())

  useEffect(() => {
    if (!nis) return

    setLoading(true)
    const bulanStr = String(filterBulan + 1).padStart(2, '0')
    const startDate = `${filterTahun}-${bulanStr}-01`
    const endDate = `${filterTahun}-${bulanStr}-31`

    getDocs(
      query(
        collection(db, 'absensi'),
        where('siswaId', '==', nis),
        where('tanggal', '>=', startDate),
        where('tanggal', '<=', endDate),
        orderBy('tanggal', 'desc'),
      ),
    )
      .then((snap) => {
        setRecords(
          snap.docs.map((d) => ({ id: d.id, ...d.data() } as AbsensiRecord)),
        )
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [nis, filterBulan, filterTahun])

  const bulanOptions = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ]

  const tahunOptions = []
  const thn = new Date().getFullYear()
  for (let t = thn - 3; t <= thn + 1; t++) tahunOptions.push(t)

  const rekap = {
    Hadir: records.filter((r) => r.status === 'Hadir').length,
    Sakit: records.filter((r) => r.status === 'Sakit').length,
    Izin: records.filter((r) => r.status === 'Izin').length,
    Alpa: records.filter((r) => r.status === 'Alpa').length,
  }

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
          <ClipboardCheck size={24} />
          Riwayat Absensi
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          {profile?.nama || user?.nama} — NIS {nis}
        </p>
      </div>

      {/* Rekap Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Object.entries(rekap).map(([key, val]) => (
          <div key={key} className={`rounded-xl p-4 border text-center ${
            key === 'Hadir' ? 'bg-emerald-50 border-emerald-200' :
            key === 'Sakit' ? 'bg-yellow-50 border-yellow-200' :
            key === 'Izin' ? 'bg-blue-50 border-blue-200' :
            'bg-red-50 border-red-200'
          }`}>
            <div className="text-2xl font-bold text-slate-800">{val}</div>
            <div className="text-xs text-slate-500 mt-0.5">{key}</div>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="flex items-center gap-3">
        <Filter size={16} className="text-slate-400" />
        <select
          value={filterBulan}
          onChange={(e) => setFilterBulan(Number(e.target.value))}
          className="px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm text-slate-700"
        >
          {bulanOptions.map((nama, i) => (
            <option key={i} value={i}>{nama}</option>
          ))}
        </select>
        <select
          value={filterTahun}
          onChange={(e) => setFilterTahun(Number(e.target.value))}
          className="px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-sm text-slate-700"
        >
          {tahunOptions.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-slate-400" />
        </div>
      ) : records.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-slate-400">
          <AlertCircle size={32} />
          <span className="text-sm">Belum ada data absensi untuk bulan ini</span>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-slate-50">
                <th className="text-left px-5 py-3 font-medium text-slate-500">Tanggal</th>
                <th className="text-left px-5 py-3 font-medium text-slate-500">Status</th>
                <th className="text-left px-5 py-3 font-medium text-slate-500">Jam Masuk</th>
                <th className="text-left px-5 py-3 font-medium text-slate-500">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {records.map((r) => {
                const tgl = r.tanggal ? new Date(r.tanggal + 'T00:00:00').toLocaleDateString('id-ID', {
                  weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                }) : '-'
                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 text-slate-700">{tgl}</td>
                    <td className="px-5 py-3">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusColors[r.status] || ''}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-500">{r.jamMasuk || '-'}</td>
                    <td className="px-5 py-3 text-slate-500">{r.keterangan || '-'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
