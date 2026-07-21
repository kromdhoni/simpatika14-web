import { useEffect, useState } from 'react'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'
import { useSiswaProfile } from '../../hooks/useSiswaProfile'
import { FileCheck, Loader2, AlertCircle } from 'lucide-react'

interface NilaiRecord {
  id: string
  mapel: string
  tugas?: number
  uh?: number
  uts?: number
  pas?: number
  rataRata?: number
  semester?: string
  tahunAjaran?: string
}

export default function SiswaNilaiPage() {
  const user = useAuthStore((s) => s.user)
  const { profile, loading: profileLoading } = useSiswaProfile()
  const nis = (user?.email ?? '').split('@')[0]

  const [records, setRecords] = useState<NilaiRecord[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!nis) return
    setLoading(true)

    getDocs(
      query(
        collection(db, 'nilai'),
        where('siswaId', '==', nis),
      ),
    )
      .then((snap) => {
        const data = snap.docs.map((d) => {
          const raw = d.data()
          const tugas = raw.tugas ?? 0
          const uh = raw.uh ?? 0
          const uts = raw.uts ?? 0
          const pas = raw.pas ?? 0
          const rata = raw.rataRata ?? (tugas + uh + uts + pas) / 4
          return {
            id: d.id,
            mapel: raw.mapel || raw.mataPelajaran || '-',
            tugas,
            uh,
            uts,
            pas,
            rataRata: Math.round(rata * 10) / 10,
            semester: raw.semester,
            tahunAjaran: raw.tahunAjaran,
          } as NilaiRecord
        })
        setRecords(data)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [nis])

  const rataKeseluruhan = records.length > 0
    ? Math.round((records.reduce((sum, r) => sum + (r.rataRata || 0), 0) / records.length) * 10) / 10
    : 0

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
          <FileCheck size={24} />
          Nilai
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          {profile?.nama || user?.nama} — NIS {nis}
        </p>
      </div>

      {/* Ringkasan */}
      {records.length > 0 && (
        <div className="bg-white rounded-2xl p-5 border border-[#E5E7EB] shadow-sm">
          <div className="text-center">
            <div className="text-sm text-slate-500">Rata-rata Keseluruhan</div>
            <div className="text-3xl font-bold text-[#166534] mt-1">{rataKeseluruhan}</div>
          </div>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-slate-400" />
        </div>
      ) : records.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-slate-400">
          <AlertCircle size={32} />
          <span className="text-sm">Belum ada data nilai</span>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-slate-50">
                <th className="text-left px-5 py-3 font-medium text-slate-500">Mata Pelajaran</th>
                <th className="text-center px-3 py-3 font-medium text-slate-500">Tugas</th>
                <th className="text-center px-3 py-3 font-medium text-slate-500">UH</th>
                <th className="text-center px-3 py-3 font-medium text-slate-500">UTS</th>
                <th className="text-center px-3 py-3 font-medium text-slate-500">PAS</th>
                <th className="text-center px-3 py-3 font-medium text-slate-500">Rata-rata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {records.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-medium text-slate-700">{r.mapel}</td>
                  <td className="px-3 py-3 text-center text-slate-600">{r.tugas ?? '-'}</td>
                  <td className="px-3 py-3 text-center text-slate-600">{r.uh ?? '-'}</td>
                  <td className="px-3 py-3 text-center text-slate-600">{r.uts ?? '-'}</td>
                  <td className="px-3 py-3 text-center text-slate-600">{r.pas ?? '-'}</td>
                  <td className={`px-3 py-3 text-center font-bold ${
                    (r.rataRata || 0) >= 75 ? 'text-emerald-600' : 'text-red-500'
                  }`}>
                    {r.rataRata ?? '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
