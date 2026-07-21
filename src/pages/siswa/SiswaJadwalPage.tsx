import { useEffect, useState } from 'react'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useSiswaProfile } from '../../hooks/useSiswaProfile'
import { CalendarDays, Loader2, AlertCircle } from 'lucide-react'

interface JadwalItem {
  id: string
  hari: string
  jamMulai: string
  jamSelesai: string
  mapel: string
  guruNama: string
  ruangan?: string
}

const HARI_URUTAN: Record<string, number> = {
  Senin: 1, Selasa: 2, Rabu: 3, Kamis: 4, "Jum'at": 5, Sabtu: 6, Minggu: 7,
}

export default function SiswaJadwalPage() {
  const { profile, loading: profileLoading } = useSiswaProfile()

  const [jadwal, setJadwal] = useState<JadwalItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.kelasId) return
    setLoading(true)

    getDocs(
      query(
        collection(db, 'jadwal'),
        where('kelasId', '==', profile.kelasId),
      ),
    )
      .then((snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() } as JadwalItem))
        // Sort by day order, then by time
        data.sort((a, b) => {
          const dayDiff = (HARI_URUTAN[a.hari] || 99) - (HARI_URUTAN[b.hari] || 99)
          if (dayDiff !== 0) return dayDiff
          return (a.jamMulai || '').localeCompare(b.jamMulai || '')
        })
        setJadwal(data)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [profile?.kelasId])

  // Group by day
  const grouped: Record<string, JadwalItem[]> = {}
  for (const item of jadwal) {
    if (!grouped[item.hari]) grouped[item.hari] = []
    grouped[item.hari].push(item)
  }

  const dayOrder = Object.keys(grouped).sort(
    (a, b) => (HARI_URUTAN[a] || 99) - (HARI_URUTAN[b] || 99),
  )

  if (profileLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-slate-400" />
      </div>
    )
  }

  if (!profile?.kelasId) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-slate-400">
        <AlertCircle size={32} />
        <span className="text-sm">Data kelas tidak ditemukan. Hubungi admin.</span>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A] flex items-center gap-2">
          <CalendarDays size={24} />
          Jadwal Pelajaran
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          {profile.nama} — {profile.kelasNama || profile.kelasId}
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-slate-400" />
        </div>
      ) : dayOrder.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-slate-400">
          <AlertCircle size={32} />
          <span className="text-sm">Belum ada jadwal untuk kelas ini</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {dayOrder.map((hari) => (
            <div key={hari} className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm overflow-hidden">
              <div className={`px-4 py-3 font-semibold text-sm ${
                hari === 'Sabtu' || hari === 'Minggu'
                  ? 'bg-red-50 text-red-600 border-b border-red-100'
                  : 'bg-[#0D2818] text-white'
              }`}>
                {hari}
              </div>
              <div className="divide-y divide-[#E5E7EB]">
                {grouped[hari].map((item) => (
                  <div key={item.id} className="px-4 py-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-medium text-[#0F172A] text-sm">{item.mapel}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{item.guruNama}</div>
                      </div>
                      <div className="text-xs text-slate-500 whitespace-nowrap ml-2">
                        {item.jamMulai} — {item.jamSelesai}
                      </div>
                    </div>
                    {item.ruangan && (
                      <div className="text-xs text-slate-400 mt-1">Ruangan: {item.ruangan}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
