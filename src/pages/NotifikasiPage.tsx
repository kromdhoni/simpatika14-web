import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell,
  Info,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  FileText,
  Users,
  ClipboardCheck,
  Megaphone,
  Trash2,
  CheckCheck,
} from 'lucide-react'

interface NotifItem {
  id: number
  icon: typeof Info
  iconColor: string
  iconBg: string
  title: string
  desc: string
  time: string
  date: string
  unread: boolean
  category: 'sistem' | 'akademik' | 'absensi' | 'pengumuman'
}

const ALL_NOTIFS: NotifItem[] = [
  {
    id: 1,
    icon: Info,
    iconColor: 'text-blue-600',
    iconBg: 'bg-blue-100',
    title: 'Pembaruan Sistem',
    desc: 'Aplikasi SIMPATIKA14 akan diperbarui pada pukul 22:00 WIB malam ini. Proses estimasi 30 menit. Harap tidak mengakses sistem selama pemeliharaan.',
    time: '10 menit',
    date: '12 Jul 2026',
    unread: true,
    category: 'sistem',
  },
  {
    id: 2,
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
    iconBg: 'bg-amber-100',
    title: 'Absensi Belum Lengkap',
    desc: 'Terdapat 5 guru yang belum mengisi absensi hari ini: Budi Santoso, Siti Aisyah, Ahmad Fauzi, Dewi Lestari, Rudi Hermawan.',
    time: '1 jam',
    date: '12 Jul 2026',
    unread: true,
    category: 'absensi',
  },
  {
    id: 3,
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
    iconBg: 'bg-emerald-100',
    title: 'Backup Data Berhasil',
    desc: 'Backup otomatis database Firestore telah selesai. Total 2.3 MB data tersimpan.',
    time: '3 jam',
    date: '12 Jul 2026',
    unread: false,
    category: 'sistem',
  },
  {
    id: 4,
    icon: Calendar,
    iconColor: 'text-purple-600',
    iconBg: 'bg-purple-100',
    title: 'Jadwal Ujian Semester',
    desc: 'Ujian Semester Ganjil akan dimulai pada 2 Agustus 2026. Semua guru diminta mengumpulkan soal maksimal H-7.',
    time: '1 hari',
    date: '11 Jul 2026',
    unread: true,
    category: 'akademik',
  },
  {
    id: 5,
    icon: Megaphone,
    iconColor: 'text-orange-600',
    iconBg: 'bg-orange-100',
    title: 'Pengumuman: Hari Guru',
    desc: 'Peringatan Hari Guru Nasional akan diadakan pada 25 November 2026. Acara akan dimulai pukul 07:30 di Aula Sekolah.',
    time: '2 hari',
    date: '10 Jul 2026',
    unread: false,
    category: 'pengumuman',
  },
  {
    id: 6,
    icon: Users,
    iconColor: 'text-cyan-600',
    iconBg: 'bg-cyan-100',
    title: 'Data Siswa Baru',
    desc: '37 siswa baru telah diimpor ke sistem. Silakan cek dan verifikasi data di menu Siswa.',
    time: '3 hari',
    date: '9 Jul 2026',
    unread: false,
    category: 'akademik',
  },
]

const CATEGORY_COLORS: Record<string, string> = {
  sistem: 'bg-blue-100 text-blue-700',
  akademik: 'bg-purple-100 text-purple-700',
  absensi: 'bg-amber-100 text-amber-700',
  pengumuman: 'bg-orange-100 text-orange-700',
}

export default function NotifikasiPage() {
  const navigate = useNavigate()
  const [notifs, setNotifs] = useState<NotifItem[]>(ALL_NOTIFS)
  const [filter, setFilter] = useState<string>('semua')

  const unreadCount = notifs.filter((n) => n.unread).length

  const markAllRead = () => {
    setNotifs((prev) => prev.map((n) => ({ ...n, unread: false })))
  }

  const markRead = (id: number) => {
    setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)))
  }

  const deleteNotif = (id: number) => {
    setNotifs((prev) => prev.filter((n) => n.id !== id))
  }

  const filtered = filter === 'semua' ? notifs : notifs.filter((n) => n.category === filter)

  return (
    <div className="space-y-6 max-w-4xl mx-auto p-4 lg:p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] flex items-center gap-2">
            <Bell size={24} />
            Notifikasi
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {unreadCount > 0
              ? `${unreadCount} notifikasi belum dibaca`
              : 'Semua notifikasi sudah dibaca'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-colors"
          >
            <CheckCheck size={16} />
            Tandai Semua Dibaca
          </button>
        )}
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { key: 'semua', label: 'Semua' },
          { key: 'sistem', label: 'Sistem' },
          { key: 'akademik', label: 'Akademik' },
          { key: 'absensi', label: 'Absensi' },
          { key: 'pengumuman', label: 'Pengumuman' },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              filter === f.key
                ? 'bg-[#166534] text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Notif List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm py-16 text-center">
          <Bell size={40} className="mx-auto text-slate-300 mb-3" />
          <h3 className="font-medium text-slate-500">Tidak ada notifikasi</h3>
          <p className="text-sm text-slate-400 mt-1">Semua sudah dibaca atau belum ada notifikasi baru</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((notif) => (
            <div
              key={notif.id}
              className={`bg-white rounded-2xl border shadow-sm p-4 transition-all hover:shadow-md ${
                notif.unread
                  ? 'border-l-4 border-l-blue-500 border-[#E5E7EB]'
                  : 'border-[#E5E7EB] opacity-75'
              }`}
            >
              <div className="flex items-start gap-3">
                {/* Icon */}
                <div className={`w-10 h-10 rounded-full ${notif.iconBg} flex items-center justify-center shrink-0 mt-0.5`}>
                  <notif.icon size={18} className={notif.iconColor} />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className={`text-sm ${notif.unread ? 'font-bold text-[#0F172A]' : 'font-semibold text-slate-700'}`}>
                        {notif.title}
                      </span>
                      <span className={`ml-2 text-[10px] px-1.5 py-0.5 rounded-full font-medium ${CATEGORY_COLORS[notif.category]}`}>
                        {notif.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {notif.unread && (
                        <button
                          onClick={() => markRead(notif.id)}
                          className="p-1 text-slate-400 hover:text-blue-600 transition-colors"
                          title="Tandai dibaca"
                        >
                          <CheckCheck size={14} />
                        </button>
                      )}
                      <button
                        onClick={() => deleteNotif(notif.id)}
                        className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                        title="Hapus"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">{notif.desc}</p>
                  <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-400">
                    <span>{notif.date}</span>
                    <span>•</span>
                    <span>{notif.time} yang lalu</span>
                    {notif.unread && (
                      <>
                        <span>•</span>
                        <span className="text-blue-500 font-medium">Baru</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
