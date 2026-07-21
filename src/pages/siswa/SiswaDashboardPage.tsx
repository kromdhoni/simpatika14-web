import { useState, useEffect } from 'react'
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useSiswaProfile } from '../../hooks/useSiswaProfile'
import { BookOpen, Calendar, Clock, ChevronRight, Loader2, AlertCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

interface TugasItem {
  id: string
  judul: string
  deskripsi: string
  mapel: string
  deadline: string
  kelasId: string
  createdAt?: { toDate: () => Date }
}

function getDeadlineStatus(deadline: string): {
  label: string
  color: string
  bg: string
} {
  if (!deadline) return { label: 'Tanpa deadline', color: 'text-slate-500', bg: 'bg-slate-100' }
  const now = new Date()
  const deadlineDate = new Date(deadline)
  const diff = deadlineDate.getTime() - now.getTime()
  const daysLeft = Math.ceil(diff / (1000 * 60 * 60 * 24))

  if (diff < 0) return { label: 'Terlewat', color: 'text-red-600', bg: 'bg-red-100' }
  if (daysLeft <= 1) return { label: `${daysLeft} hari lagi`, color: 'text-orange-600', bg: 'bg-orange-100' }
  if (daysLeft <= 3) return { label: `${daysLeft} hari lagi`, color: 'text-amber-600', bg: 'bg-amber-100' }
  return { label: `${daysLeft} hari lagi`, color: 'text-emerald-600', bg: 'bg-emerald-100' }
}

export default function SiswaDashboardPage() {
  const navigate = useNavigate()
  const { profile, loading: profileLoading } = useSiswaProfile()
  const [pengumuman, setPengumuman] = useState<any[]>([])
  const [jadwalHariIni, setJadwalHariIni] = useState<any[]>([])
  const [statusAbsensi, setStatusAbsensi] = useState<string>('')
  const [tugasList, setTugasList] = useState<TugasItem[]>([])
  const [loadingTugas, setLoadingTugas] = useState(true)
  const [loading, setLoading] = useState(true)

  const hariIndo = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu']
  const hariIni = hariIndo[new Date().getDay()]
  const tglIni = new Date().toISOString().split('T')[0]
  const nis = (profile?.nis || '').toString()

  useEffect(() => {
    if (profileLoading) return

    const fetchAll = async () => {
      try {
        // Pengumuman
        const snapPengumuman = await getDocs(
          query(collection(db, 'pengumuman'), orderBy('createdAt', 'desc'))
        )
        setPengumuman(snapPengumuman.docs.slice(0, 5).map((d) => ({ id: d.id, ...d.data() })))

        // Jadwal hari ini
        if (profile?.kelasId) {
          const snapJadwal = await getDocs(
            query(
              collection(db, 'jadwal'),
              where('kelasId', '==', profile.kelasId),
              where('hari', '==', hariIni),
              orderBy('jamMulai'),
            )
          )
          setJadwalHariIni(snapJadwal.docs.map((d) => d.data()))
        }

        // Absensi hari ini
        if (nis && tglIni) {
          const snapAbsen = await getDocs(
            query(
              collection(db, 'absensi'),
              where('nis', '==', nis),
              where('tanggal', '==', tglIni)
            )
          )
          if (!snapAbsen.empty) {
            setStatusAbsensi(snapAbsen.docs[0].data().status || '')
          }
        }

        // Tugas untuk kelas siswa
        if (profile?.kelasId) {
          const snapTugas = await getDocs(
            query(
              collection(db, 'tugas'),
              where('kelasId', '==', profile.kelasId),
              orderBy('createdAt', 'desc')
            )
          )
          setTugasList(snapTugas.docs.slice(0, 5).map((d) => ({ id: d.id, ...d.data() } as TugasItem)))
        }
      } catch (e) {
        console.error('Dashboard fetch error:', e)
      }
      setLoadingTugas(false)
      setLoading(false)
    }
    fetchAll()
  }, [profileLoading, profile?.kelasId, nis, tglIni, hariIni])

  if (profileLoading || loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">
          Halo, {profile?.nama || 'Siswa'}!
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          Selamat datang di Portal Siswa — {hariIni}, {new Date().toLocaleDateString('id-ID')}
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Absensi Hari Ini */}
        <div className="bg-white rounded-2xl p-5 border border-[#E5E7EB] shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <BookOpen size={20} className="text-emerald-700" />
            </div>
            <div>
              <div className="text-sm text-slate-500">Absensi Hari Ini</div>
              <div className="text-lg font-bold">
                {statusAbsensi ? (
                  <span className={
                    statusAbsensi === 'Hadir' ? 'text-emerald-600' :
                    statusAbsensi === 'Sakit' ? 'text-yellow-600' :
                    statusAbsensi === 'Izin' ? 'text-blue-600' :
                    'text-red-600'
                  }>
                    {statusAbsensi}
                  </span>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Jadwal Hari Ini */}
        <div className="bg-white rounded-2xl p-5 border border-[#E5E7EB] shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
              <Calendar size={20} className="text-blue-700" />
            </div>
            <div>
              <div className="text-sm text-slate-500">Jadwal Hari Ini</div>
              <div className="text-lg font-bold text-slate-800">
                {jadwalHariIni.length} Pelajaran
              </div>
            </div>
          </div>
        </div>

        {/* Tugas */}
        <div
          className="bg-white rounded-2xl p-5 border border-[#E5E7EB] shadow-sm cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => navigate('/siswa/tugas')}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              tugasList.filter(t => {
                if (!t.deadline) return false
                return new Date(t.deadline).getTime() > Date.now()
              }).length > 0 ? 'bg-orange-100' : 'bg-slate-100'
            }`}>
              <BookOpen size={20} className={
                tugasList.filter(t => {
                  if (!t.deadline) return false
                  return new Date(t.deadline).getTime() > Date.now()
                }).length > 0 ? 'text-orange-700' : 'text-slate-500'
              } />
            </div>
            <div>
              <div className="text-sm text-slate-500">Tugas Aktif</div>
              <div className="text-lg font-bold text-slate-800">
                {tugasList.filter(t => {
                  if (!t.deadline) return true
                  return new Date(t.deadline).getTime() > Date.now()
                }).length} Tugas
              </div>
            </div>
          </div>
        </div>

        {/* NIS / Kelas */}
        <div className="bg-white rounded-2xl p-5 border border-[#E5E7EB] shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
              <Clock size={20} className="text-purple-700" />
            </div>
            <div>
              <div className="text-sm text-slate-500">NIS / Kelas</div>
              <div className="text-lg font-bold text-slate-800">
                {nis}
                {profile?.kelasNama ? ` — ${profile.kelasNama}` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Jadwal Hari Ini */}
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="font-semibold text-[#0F172A] flex items-center gap-2">
              <Calendar size={18} />
              Jadwal — {hariIni}
            </h2>
          </div>
          {jadwalHariIni.length === 0 ? (
            <div className="px-5 py-8 text-center text-slate-400 text-sm">
              Tidak ada jadwal hari ini
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {jadwalHariIni.map((item: any, i: number) => (
                <div key={i} className="px-5 py-3 flex items-center gap-4">
                  <div className="text-xs font-medium text-slate-500 w-24 shrink-0">
                    {item.jamMulai}
                  </div>
                  <div className="flex-1">
                    <div className="font-medium text-[#0F172A]">{item.mapel}</div>
                    <div className="text-xs text-slate-400">{item.guruNama}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tugas Terbaru */}
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="font-semibold text-[#0F172A] flex items-center gap-2">
              <BookOpen size={18} />
              Tugas Terbaru
            </h2>
            <button
              onClick={() => navigate('/siswa/tugas')}
              className="text-xs text-[#166534] font-medium hover:underline flex items-center gap-1"
            >
              Lihat Semua <ChevronRight size={14} />
            </button>
          </div>
          {loadingTugas ? (
            <div className="px-5 py-8 text-center text-slate-400 text-sm">
              <Loader2 size={16} className="inline animate-spin mr-1" /> Memuat tugas...
            </div>
          ) : tugasList.length === 0 ? (
            <div className="px-5 py-8 text-center text-slate-400 text-sm">
              <BookOpen size={24} className="mx-auto mb-2 opacity-50" />
              Belum ada tugas untuk kelas ini
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {tugasList.map((tugas) => {
                const deadline = getDeadlineStatus(tugas.deadline)
                return (
                  <div
                    key={tugas.id}
                    className="px-5 py-3 hover:bg-slate-50 transition-colors cursor-pointer"
                    onClick={() => navigate('/siswa/tugas')}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm text-[#0F172A] truncate">
                          {tugas.judul}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {tugas.mapel}
                        </div>
                      </div>
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full shrink-0 ${deadline.bg} ${deadline.color}`}>
                        {deadline.label}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Pengumuman */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB]">
          <h2 className="font-semibold text-[#0F172A] flex items-center gap-2">
            <AlertCircle size={18} />
            Pengumuman Terbaru
          </h2>
        </div>
        {pengumuman.length === 0 ? (
          <div className="px-5 py-8 text-center text-slate-400 text-sm">
            Belum ada pengumuman
          </div>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {pengumuman.map((item: any) => (
              <div key={item.id} className="px-5 py-4">
                <div className="font-medium text-[#0F172A]">{item.judul}</div>
                <div className="text-sm text-slate-500 mt-1 line-clamp-2">{item.isi}</div>
                <div className="text-xs text-slate-400 mt-1">
                  {item.createdAt ? new Date(item.createdAt.toDate()).toLocaleDateString('id-ID') : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
