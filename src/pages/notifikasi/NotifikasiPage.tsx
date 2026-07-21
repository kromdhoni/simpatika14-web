import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { doc, updateDoc, deleteDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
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
  Loader2,
} from 'lucide-react'

interface Notifikasi {
  id: string
  judul: string
  isi: string
  tanggal: string
  dibaca: boolean
  kategori?: string
  waktu?: string
}

const CATEGORY_COLORS: Record<string, string> = {
  sistem: 'bg-blue-100 text-blue-700',
  akademik: 'bg-purple-100 text-purple-700',
  absensi: 'bg-amber-100 text-amber-700',
  pengumuman: 'bg-orange-100 text-orange-700',
  umum: 'bg-slate-100 text-slate-700',
}

const CATEGORY_ICONS: Record<string, typeof Info> = {
  sistem: Info,
  akademik: Calendar,
  absensi: ClipboardCheck,
  pengumuman: Megaphone,
  umum: Info,
}

const CATEGORY_COLORS_ICON: Record<string, string> = {
  sistem: 'text-blue-600 bg-blue-100',
  akademik: 'text-purple-600 bg-purple-100',
  absensi: 'text-amber-600 bg-amber-100',
  pengumuman: 'text-orange-600 bg-orange-100',
  umum: 'text-slate-600 bg-slate-100',
}

const EXAMPLE_NOTIFS: Notifikasi[] = [
  {
    id: '_example_1',
    judul: 'Pembaruan Sistem',
    isi: 'Aplikasi SIMPATIKA14 akan diperbarui pada pukul 22:00 WIB malam ini. Proses estimasi 30 menit.',
    tanggal: '12 Jul 2026',
    waktu: '10 menit',
    dibaca: false,
    kategori: 'sistem',
  },
  {
    id: '_example_2',
    judul: 'Absensi Belum Lengkap',
    isi: 'Terdapat 5 guru yang belum mengisi absensi hari ini. Silakan diingatkan.',
    tanggal: '12 Jul 2026',
    waktu: '1 jam',
    dibaca: false,
    kategori: 'absensi',
  },
  {
    id: '_example_3',
    judul: 'Backup Data Berhasil',
    isi: 'Backup otomatis database Firestore telah selesai. Total 2.3 MB data tersimpan.',
    tanggal: '12 Jul 2026',
    waktu: '3 jam',
    dibaca: true,
    kategori: 'sistem',
  },
  {
    id: '_example_4',
    judul: 'Jadwal Ujian Semester',
    isi: 'Ujian Semester Ganjil akan dimulai pada 2 Agustus 2026. Semua guru diminta mengumpulkan soal maksimal H-7.',
    tanggal: '11 Jul 2026',
    waktu: '1 hari',
    dibaca: false,
    kategori: 'akademik',
  },
  {
    id: '_example_5',
    judul: 'Data Siswa Baru',
    isi: '37 siswa baru telah diimpor ke sistem. Silakan cek dan verifikasi data di menu Siswa.',
    tanggal: '9 Jul 2026',
    waktu: '3 hari',
    dibaca: true,
    kategori: 'akademik',
  },
]

function timeAgo(tanggal: string, waktu?: string): string {
  if (waktu) return waktu + ' yang lalu'
  if (!tanggal) return ''
  return tanggal
}

export default function NotifikasiPage() {
  const navigate = useNavigate()
  const { data: firestoreNotifs, loading } = useCollection<Notifikasi>('notifikasi')
  const [filter, setFilter] = useState('semua')
  const [localNotifs, setLocalNotifs] = useState<Notifikasi[]>([])

  // Gunakan data Firestore, fallback ke contoh jika kosong
  const notifs = firestoreNotifs.length > 0 ? firestoreNotifs : (localNotifs.length > 0 ? localNotifs : EXAMPLE_NOTIFS)

  const unreadCount = notifs.filter((n) => !n.dibaca).length

  async function markAllRead() {
    for (const n of notifs) {
      if (!n.dibaca) {
        try {
          await updateDoc(doc(db, 'notifikasi', n.id), { dibaca: true })
        } catch {
          // Fallback untuk data contoh
          setLocalNotifs((prev) => prev.map((x) => (x.id === n.id ? { ...x, dibaca: true } : x)))
        }
      }
    }
  }

  async function toggleRead(n: Notifikasi) {
    try {
      await updateDoc(doc(db, 'notifikasi', n.id), { dibaca: !n.dibaca })
    } catch {
      // Fallback data contoh
      setLocalNotifs((prev) => prev.map((x) => (x.id === n.id ? { ...x, dibaca: !x.dibaca } : x)))
    }
  }

  async function handleDelete(n: Notifikasi) {
    if (!confirm(`Hapus notifikasi "${n.judul}"?`)) return
    try {
      await deleteDoc(doc(db, 'notifikasi', n.id))
    } catch {
      setLocalNotifs((prev) => prev.filter((x) => x.id !== n.id))
    }
  }

  const filtered = filter === 'semua' ? notifs : notifs.filter((n) => n.kategori === filter)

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
            {loading
              ? 'Memuat...'
              : unreadCount > 0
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
          { key: 'umum', label: 'Umum' },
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

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={24} className="animate-spin text-slate-400" />
        </div>
      )}

      {/* Notif List */}
      {!loading && filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm py-16 text-center">
          <Bell size={40} className="mx-auto text-slate-300 mb-3" />
          <h3 className="font-medium text-slate-500">Tidak ada notifikasi</h3>
          <p className="text-sm text-slate-400 mt-1">Semua sudah dibaca atau belum ada notifikasi baru</p>
        </div>
      ) : !loading ? (
        <div className="space-y-2">
          {filtered.map((notif) => {
            const catColor = CATEGORY_COLORS[notif.kategori || 'umum'] || 'bg-slate-100 text-slate-700'
            const IconComp = CATEGORY_ICONS[notif.kategori || 'umum'] || Info
            const iconStyle = CATEGORY_COLORS_ICON[notif.kategori || 'umum'] || 'text-slate-600 bg-slate-100'

            return (
              <div
                key={notif.id}
                className={`bg-white rounded-2xl border shadow-sm p-4 transition-all hover:shadow-md ${
                  !notif.dibaca
                    ? 'border-l-4 border-l-blue-500 border-[#E5E7EB]'
                    : 'border-[#E5E7EB] opacity-75'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Icon */}
                  <div className={`w-10 h-10 rounded-full ${iconStyle} flex items-center justify-center shrink-0 mt-0.5`}>
                    <IconComp size={18} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className={`text-sm ${!notif.dibaca ? 'font-bold text-[#0F172A]' : 'font-semibold text-slate-700'}`}>
                          {notif.judul}
                        </span>
                        <span className={`ml-2 text-[10px] px-1.5 py-0.5 rounded-full font-medium ${catColor}`}>
                          {notif.kategori || 'umum'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => toggleRead(notif)}
                          className={`p-1 transition-colors ${
                            notif.dibaca ? 'text-slate-300' : 'text-slate-400 hover:text-blue-600'
                          }`}
                          title={notif.dibaca ? 'Tandai belum dibaca' : 'Tandai dibaca'}
                        >
                          <CheckCheck size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(notif)}
                          className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                          title="Hapus"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">{notif.isi}</p>
                    <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-400">
                      <span>{notif.tanggal}</span>
                      {notif.waktu && (
                        <>
                          <span>•</span>
                          <span>{timeAgo(notif.tanggal, notif.waktu)}</span>
                        </>
                      )}
                      {!notif.dibaca && (
                        <>
                          <span>•</span>
                          <span className="text-blue-500 font-medium">Baru</span>
                        </>
                      )}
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
