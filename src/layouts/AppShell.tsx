import { useState, useEffect, useRef, useCallback } from 'react'
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { signOut } from 'firebase/auth'
import {
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  Users,
  School,
  CalendarDays,
  ClipboardCheck,
  FileCheck,
  ClipboardList,
  Laptop,
  FileText,
  Building2,
  Package,
  DoorOpen,
  Handshake,
  Megaphone,
  MessageSquare,
  Calendar,
  BarChart3,
  Download,
  Settings,
  Shield,
  HardDrive,
  Upload,
  Printer,
  Activity,
  ChevronDown,
  LogOut,
  Search,
  Bell,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Info,
  AlertTriangle,
  CheckCircle2,
  HeartHandshake,
  Home,
  type LucideIcon,
} from 'lucide-react'
import { auth } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import { usePermission } from '../lib/usePermission'
import { getCurrentTahunAjaran } from '../lib/tahunAjaran'
import { getCurrentSemester, getSemesterLabel } from '../lib/semester'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { Role } from '../lib/types'

/* ========== Types ========== */

interface SubItem {
  label: string
  to: string
  icon: LucideIcon
  roles?: Role[]
  comingSoon?: boolean
  permKey?: string
}

interface SidebarCategory {
  id: string
  label: string
  icon: LucideIcon
  items: SubItem[]
}

interface NotifItem {
  id: number
  icon: LucideIcon
  iconColor: string
  iconBg: string
  title: string
  desc: string
  time: string
  unread: boolean
}

/* ========== Navigation Data ========== */

const NAV_CATEGORIES: SidebarCategory[] = [
  {
    id: 'dashboard',
    label: '',
    icon: LayoutDashboard,
    items: [{ label: 'Dashboard', to: '/', icon: LayoutDashboard }],
  },
  {
    id: 'akademik',
    label: 'Akademik',
    icon: BookOpen,
    items: [
      { label: 'Guru', to: '/guru', icon: GraduationCap, permKey: 'data_guru' },
      { label: 'Siswa', to: '/siswa', icon: Users, permKey: 'data_siswa' },
      { label: 'Kelas', to: '/kelas', icon: School, permKey: 'data_kelas' },
      { label: 'Mata Pelajaran', to: '/mata-pelajaran', icon: BookOpen, permKey: 'mapel' },
      { label: 'Jadwal', to: '/jadwal', icon: CalendarDays, permKey: 'jadwal' },
      { label: 'Kalender Akademik', to: '/kalender-akademik', icon: CalendarDays, permKey: 'kalender_akademik' },
    ],
  },
  {
    id: 'pembelajaran',
    label: 'Pembelajaran',
    icon: ClipboardCheck,
    items: [
      { label: 'Absensi', to: '/absensi', icon: ClipboardCheck, permKey: 'absensi' },
      { label: 'Nilai', to: '/nilai', icon: FileCheck, permKey: 'nilai' },
      { label: 'Cetak Rapor', to: '/rapor', icon: Printer, permKey: 'nilai' },
      { label: 'Tugas', to: '/tugas', icon: ClipboardList, permKey: 'tugas' },
      { label: 'Modul Ajar', to: '/modul-ajar', icon: FileText, comingSoon: true },
    ],
  },
  {
    id: 'cbt',
    label: 'Ujian CBT',
    icon: Laptop,
    items: [
      { label: 'CBT / Ujian', to: '/kuis', icon: Laptop, permKey: 'kuis' },
    ],
  },
  {
    id: 'sarana',
    label: 'Sarana & Prasarana',
    icon: Building2,
    items: [
      { label: 'Inventaris', to: '/inventaris', icon: Package, permKey: 'inventaris' },
      { label: 'Ruangan', to: '/ruangan', icon: DoorOpen, comingSoon: true },
      { label: 'Peminjaman', to: '/peminjaman', icon: Handshake, comingSoon: true },
    ],
  },
  {
    id: 'bk',
    label: 'Bimbingan Konseling',
    icon: HeartHandshake,
    items: [
      { label: 'Dashboard BK', to: '/bk/dashboard', icon: LayoutDashboard, permKey: 'bk_dashboard' },
      { label: 'Pelanggaran', to: '/bk/pelanggaran', icon: AlertTriangle, permKey: 'bk_pelanggaran' },
      { label: 'Konseling', to: '/bk/konseling', icon: MessageSquare, permKey: 'bk_konseling' },
      { label: 'Bimbingan Karir', to: '/bk/karir', icon: GraduationCap, permKey: 'bk_karir' },
      { label: 'Angket', to: '/bk/angket', icon: ClipboardList, permKey: 'bk_angket' },
      { label: 'Home Visit', to: '/bk/homevisit', icon: Home, permKey: 'bk_homevisit' },
      { label: 'Laporan BK', to: '/bk/laporan', icon: FileText, permKey: 'bk_dashboard' },
    ],
  },
  {
    id: 'komunikasi',
    label: 'Komunikasi',
    icon: Megaphone,
    items: [
      { label: 'Pengumuman', to: '/pengumuman', icon: Megaphone, permKey: 'pengumuman' },
      { label: 'Pesan', to: '#', icon: MessageSquare, comingSoon: true },
      { label: 'Kalender Akademik', to: '/kalender-akademik', icon: Calendar, comingSoon: true },
    ],
  },
  {
    id: 'laporan',
    label: 'Laporan',
    icon: FileText,
    items: [
      { label: 'Rekap Absensi', to: '/laporan/absensi', icon: ClipboardCheck, permKey: 'laporan' },
      { label: 'Rekap Nilai', to: '/laporan/nilai', icon: FileCheck, permKey: 'laporan' },
      { label: 'Statistik', to: '/laporan/statistik', icon: BarChart3, permKey: 'laporan' },
      { label: 'Export Data', to: '/laporan/export', icon: Download, permKey: 'export_data' },
    ],
  },
  {
    id: 'sistem',
    label: 'Sistem',
    icon: Settings,
    items: [
      { label: 'Pengguna', to: '/pengguna', icon: Users, permKey: 'manage_users' },
      { label: 'Role & Permission', to: '/role-permission', icon: Shield, permKey: 'manage_roles' },
      { label: 'Pengaturan', to: '/pengaturan', icon: Settings, permKey: 'pengaturan' },
      { label: 'Backup', to: '/backup', icon: HardDrive, permKey: 'backup' },
      { label: 'Import Data', to: '/import-master', icon: Upload, permKey: 'import_data' },
      { label: 'Log Aktivitas', to: '/log-aktivitas', icon: Activity, permKey: 'log_aktivitas' },
      { label: 'Akun Guru', to: '/admin/akun-guru', icon: Users, permKey: 'backup' },
      { label: 'Akun Siswa', to: '/admin/akun-siswa', icon: Users, permKey: 'backup' },
    ],
  },
]

/* ========== Dummy Notifications ========== */

const DUMMY_NOTIFS: NotifItem[] = [
  {
    id: 1,
    icon: Info,
    iconColor: 'text-blue-600',
    iconBg: 'bg-blue-100',
    title: 'Pembaruan Sistem',
    desc: 'Sistem akan diperbarui pada pukul 22:00 WIB',
    time: '10 menit',
    unread: true,
  },
  {
    id: 2,
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
    iconBg: 'bg-amber-100',
    title: 'Absensi Belum Lengkap',
    desc: '5 guru belum mengisi absensi hari ini',
    time: '1 jam',
    unread: true,
  },
  {
    id: 3,
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
    iconBg: 'bg-emerald-100',
    title: 'Data Tersimpan',
    desc: 'Backup data otomatis berhasil',
    time: '3 jam',
    unread: false,
  },
]

/* ========== Helpers ========== */

function getActiveCategoryId(path: string): string | null {
  for (const cat of NAV_CATEGORIES) {
    for (const item of cat.items) {
      if (item.to === '#') continue
      if (item.to === '/' && path === '/') return cat.id
      if (item.to !== '/' && path.startsWith(item.to)) return cat.id
    }
  }
  return null
}

function itemIsActive(path: string, currentPath: string): boolean {
  if (path === '#') return false
  if (path === '/') return currentPath === '/'
  return currentPath.startsWith(path)
}

function formatDate() {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu']
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  const d = new Date()
  return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`
}

function formatTime() {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

/* ========== Main Component ========== */

export default function AppShell() {
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const location = useLocation()
  const { hasPermission } = usePermission()

  // Filter nav items based on permissions
  const visibleNav = NAV_CATEGORIES
    .map((cat) => ({
      ...cat,
      items: cat.items.filter((item) => {
        if (!item.permKey) return true
        return hasPermission(item.permKey)
      }),
    }))
    .filter((cat) => cat.items.length > 0)

  const [clock, setClock] = useState(formatTime())
  const [dateStr] = useState(formatDate())
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 768)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [expandedCats, setExpandedCats] = useState<Set<string>>(() => {
    const active = getActiveCategoryId(location.pathname)
    return new Set(active ? [active] : [])
  })

  // Load global tahun ajaran & semester dari Firestore
  const [globalTahun, setGlobalTahun] = useState(getCurrentTahunAjaran())
  const [globalSemester, setGlobalSemester] = useState(getCurrentSemester())

  useEffect(() => {
    getDoc(doc(db, 'pengaturan', 'tahunAjaran'))
      .then((snap) => {
        if (snap.exists()) setGlobalTahun(snap.data().value)
      })
      .catch(() => {})
    getDoc(doc(db, 'pengaturan', 'semester'))
      .then((snap) => {
        if (snap.exists()) setGlobalSemester(snap.data().value)
      })
      .catch(() => {})
  }, [])
  const profileRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = setInterval(() => setClock(formatTime()), 1000)
    return () => clearInterval(timer)
  }, [])

  // Click outside handler untuk dropdown
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // Auto-expand active category on route change
  useEffect(() => {
    const active = getActiveCategoryId(location.pathname)
    if (active) {
      setExpandedCats((prev) => {
        const next = new Set(prev)
        next.add(active)
        return next
      })
    }
  }, [location.pathname])

  const toggleCategory = useCallback((id: string) => {
    setExpandedCats((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  async function handleLogout() {
    if (confirm('Keluar dari akun?')) {
      await signOut(auth)
      navigate('/login')
    }
  }

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev)
  }, [])

  const closeSidebar = useCallback(() => {
    setSidebarOpen(window.innerWidth < 768 ? false : true)
  }, [])

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* ===== SIDEBAR ===== */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-40 bg-[#0D2818] flex flex-col transition-all duration-300
          ${sidebarOpen
            ? 'translate-x-0 w-[280px] md:w-[280px] md:sticky'
            : '-translate-x-full w-[280px] md:translate-x-0 md:w-0 md:overflow-hidden md:p-0 md:sticky'
          }
        `}
      >
        {/* Logo & Branding */}
        <div className={`flex items-center justify-between px-5 pt-5 pb-4 ${!sidebarOpen ? 'md:hidden' : ''}`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center overflow-hidden">
              <img
                src="/logo-sekolah.png"
                alt="Logo"
                className="w-8 h-8 object-contain opacity-90"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none'
                }}
              />
            </div>
            <div>
              <div className="font-bold text-white text-lg tracking-tight leading-tight">
                SIMPATIKA<span className="text-emerald-400">14</span>
              </div>
              <div className="text-[10px] text-emerald-300/70 leading-tight mt-0.5">
                Sistem Informasi Guru Terpadu
              </div>
            </div>
          </div>
          <button
            className="md:hidden text-white/50 hover:text-white"
            onClick={closeSidebar}
          >
            <X size={20} />
          </button>
          <button
            className="hidden md:flex text-white/30 hover:text-white/70 transition-colors"
            onClick={() => setSidebarOpen(false)}
            title="Minimalkan sidebar"
          >
            <ChevronLeft size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className={`flex-1 overflow-y-auto px-3 pb-4 space-y-1 ${!sidebarOpen ? 'md:hidden' : ''}`}>
          {visibleNav.map((cat) => {
            const isSingle = cat.items.length === 1
            const isExpanded = expandedCats.has(cat.id)
            const isActiveCat = getActiveCategoryId(location.pathname) === cat.id

            if (isSingle) {
              const item = cat.items[0]
              if (item.to === '#') return null
              return (
                <NavLink
                  key={cat.id}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={closeSidebar}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 ${
                      isActive
                        ? 'bg-emerald-600/30 text-white font-medium shadow-sm ring-1 ring-emerald-500/30'
                        : 'text-emerald-200/70 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <item.icon size={18} strokeWidth={2} />
                  <span>{item.label}</span>
                </NavLink>
              )
            }

            return (
              <div key={cat.id}>
                {/* Category Header */}
                <button
                  onClick={() => toggleCategory(cat.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all duration-150 ${
                    isActiveCat
                      ? 'text-emerald-300 bg-emerald-600/20'
                      : 'text-emerald-400/50 hover:text-emerald-300 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <cat.icon size={15} strokeWidth={2} />
                    <span>{cat.label}</span>
                  </div>
                  <ChevronDown
                    size={14}
                    strokeWidth={2}
                    className={`transition-transform duration-200 ${
                      isExpanded ? 'rotate-180' : ''
                    } ${isActiveCat ? 'text-emerald-300' : 'text-emerald-500/40'}`}
                  />
                </button>

                {/* Sub-items */}
                <div
                  className={`overflow-hidden transition-all duration-200 ease-in-out ${
                    isExpanded ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
                  }`}
                >
                  <div className="ml-2 pl-2 border-l border-emerald-700/30 space-y-0.5 mt-0.5 mb-1">
                    {cat.items.map((item) => {
                      const active = itemIsActive(item.to, location.pathname)
                      const disabled = item.comingSoon || item.to === '#'
                      return (
                        <button
                          key={item.to}
                          disabled={disabled}
                          onClick={() => {
                            if (disabled) return
                            closeSidebar()
                            navigate(item.to)
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all duration-150 ${
                            active && !disabled
                              ? 'bg-emerald-600/30 text-white font-medium'
                              : disabled
                                ? 'text-emerald-600/40 cursor-not-allowed'
                                : 'text-emerald-200/70 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <item.icon size={16} strokeWidth={1.5}
                            className={disabled ? 'opacity-40' : ''}
                          />
                          <span className={disabled ? 'opacity-40' : ''}>
                            {item.label}
                          </span>
                          {disabled && (
                            <span className="ml-auto text-[9px] bg-emerald-800/40 text-emerald-400/60 px-1.5 py-0.5 rounded-full">
                              Segera
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )
          })}
        </nav>

        {/* Sidebar Footer - hidden when collapsed */}
        <div className={`px-3 py-4 border-t border-emerald-800/30 space-y-2 ${!sidebarOpen ? 'md:hidden' : ''}`}>
          {/* Academic Year */}
          <div className="px-3 py-2.5 rounded-xl bg-emerald-900/30 ring-1 ring-emerald-700/20">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] text-emerald-400/60 uppercase tracking-wider">Tahun Ajaran</div>
                <div className="text-sm text-white font-semibold">{globalTahun}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-emerald-400/60 uppercase tracking-wider">Semester</div>
                <div className="text-sm text-emerald-300 font-medium">{getSemesterLabel(globalSemester)}</div>
              </div>
            </div>
          </div>

          {/* Profile Card */}
          {user && (
            <div className="px-3 py-2.5 rounded-xl bg-emerald-900/30 ring-1 ring-emerald-700/20 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-600/40 text-white flex items-center justify-center text-sm font-bold shrink-0 ring-2 ring-emerald-500/30">
                {user.nama?.charAt(0)?.toUpperCase() || 'A'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm text-white font-medium truncate">{user.nama}</div>
                <div className="text-[10px] text-emerald-300/60 truncate">{user.email}</div>
                <div className="text-[10px] text-emerald-400/50">{user.role}</div>
              </div>
            </div>
          )}

          {/* Logout */}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-red-300/70 hover:bg-red-900/20 hover:text-red-300 transition-all duration-150"
          >
            <LogOut size={16} strokeWidth={2} />
            Keluar
          </button>
        </div>

        {/* Tombol expand saat collapsed (desktop) */}
        {!sidebarOpen && (
          <button
            className="hidden md:flex absolute -right-3 top-20 w-6 h-6 bg-white border border-[#E5E7EB] rounded-full shadow-sm items-center justify-center text-slate-400 hover:text-slate-600 hover:shadow transition-all z-50"
            onClick={() => setSidebarOpen(true)}
            title="Perluas sidebar"
          >
            <ChevronRight size={14} />
          </button>
        )}
      </aside>

      {/* Overlay untuk mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ===== MAIN CONTENT ===== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* ===== TOP NAV ===== */}
        <header className="bg-white border-b border-[#E5E7EB] sticky top-0 z-20">
          <div className="flex items-center justify-between px-4 lg:px-6 h-16">
            {/* Left: hamburger */}
            <div className="flex items-center gap-3">
              <button
                className="text-slate-600 hover:text-slate-900 transition-colors"
                onClick={toggleSidebar}
              >
                {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>

            {/* Center: Search */}
            <div className="hidden sm:flex relative flex-1 max-w-md mx-4">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari menu, data, guru, siswa..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#166534]/20 focus:border-[#166534] transition-all"
              />
            </div>

            {/* Right: Notif + Clock + Profile */}
            <div className="flex items-center gap-4">
              {/* Notification */}
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => setNotifOpen(!notifOpen)}
                  className="relative text-slate-500 hover:text-slate-800 transition-colors p-1"
                >
                  <Bell size={20} />
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#EF4444] text-white text-[9px] font-bold rounded-full flex items-center justify-center shadow-sm">
                    {DUMMY_NOTIFS.filter((n) => n.unread).length}
                  </span>
                </button>

                {/* Notif Dropdown */}
                {notifOpen && (
                  <div className="absolute right-0 top-full mt-2 w-80 md:w-96 bg-white rounded-2xl shadow-lg border border-[#E5E7EB] z-50 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E7EB]">
                      <h3 className="font-semibold text-sm text-[#0F172A]">Notifikasi</h3>
                      <span className="text-[10px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                        {DUMMY_NOTIFS.filter((n) => n.unread).length} baru
                      </span>
                    </div>
                    <div className="max-h-72 overflow-y-auto">
                      {DUMMY_NOTIFS.map((notif) => (
                        <button
                          key={notif.id}
                          className={`w-full text-left flex items-start gap-3 px-4 py-3 hover:bg-slate-50 transition-colors ${
                            notif.unread ? 'bg-blue-50/50' : ''
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-full ${notif.iconBg} flex items-center justify-center shrink-0 mt-0.5`}>
                            <notif.icon size={14} className={notif.iconColor} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-sm ${notif.unread ? 'font-semibold text-[#0F172A]' : 'font-medium text-slate-700'}`}>
                                {notif.title}
                              </span>
                              {notif.unread && (
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{notif.desc}</p>
                            <span className="text-[10px] text-slate-400 mt-1">{notif.time} yang lalu</span>
                          </div>
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => { setNotifOpen(false); navigate('/notifikasi'); }}
                      className="w-full text-center text-sm text-[#166534] font-medium py-3 border-t border-[#E5E7EB] hover:bg-slate-50 transition-colors"
                    >
                      Lihat Semua Notifikasi
                    </button>
                  </div>
                )}
              </div>

              {/* Divider */}
              <div className="hidden sm:block h-6 w-px bg-[#E5E7EB]" />

              {/* Clock */}
              <div className="hidden sm:flex flex-col items-end leading-tight">
                <span className="text-xs text-slate-500">{dateStr}</span>
                <span className="text-sm font-semibold text-slate-700 tabular-nums">{clock} WIB</span>
              </div>

              {/* Divider */}
              <div className="h-6 w-px bg-[#E5E7EB]" />

              {/* Profile dropdown */}
              <div className="relative" ref={profileRef}>
                <button
                  onClick={() => setProfileOpen(!profileOpen)}
                  className="flex items-center gap-2.5 text-sm text-slate-700 hover:text-slate-900 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-[#166534] text-white flex items-center justify-center text-xs font-bold shadow-sm">
                    {user?.nama?.charAt(0)?.toUpperCase() || 'A'}
                  </div>
                  <div className="hidden lg:flex flex-col items-start leading-tight">
                    <span className="font-medium text-xs text-slate-700">{user?.nama || 'Admin'}</span>
                    <span className="text-[10px] text-slate-400">{user?.role || '-'}</span>
                  </div>
                  <ChevronDown
                    size={14}
                    className={`text-slate-400 transition-transform duration-200 ${profileOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl shadow-lg border border-[#E5E7EB] py-2 z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#E5E7EB]">
                      <div className="font-medium text-sm text-[#0F172A]">{user?.nama}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{user?.email}</div>
                      <span className="inline-block mt-1.5 text-[10px] font-medium bg-[#166534]/10 text-[#166534] px-2 py-0.5 rounded-full">
                        {user?.role}
                      </span>
                    </div>
                    <button
                      onClick={() => { setProfileOpen(false); navigate('/pengaturan'); }}
                      className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Pengaturan
                    </button>
                    <button
                      onClick={() => { setProfileOpen(false); handleLogout(); }}
                      className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      Keluar
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6 pb-20 lg:pb-6 page-enter">
          <Outlet />
        </main>

        {/* Bottom nav (mobile) */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-[#E5E7EB] flex justify-around py-1.5 px-2 z-30 safe-area-bottom">
          {[
            { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
            { to: '/absensi', icon: ClipboardCheck, label: 'Absensi' },
            { to: '/guru', icon: GraduationCap, label: 'Guru' },
            { to: '/siswa', icon: Users, label: 'Siswa' },
            { to: '/pengaturan', icon: Settings, label: 'Lainnya' },
          ].map((item) => {
            const A = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={closeSidebar}
              >
                {({ isActive }: { isActive: boolean }) => (
                  <>
                    <span
                      className={`flex flex-col items-center text-[10px] gap-0.5 px-3 py-1 rounded-xl transition-all ${
                        isActive
                          ? 'text-[#166534] font-medium'
                          : 'text-slate-400'
                      }`}
                    >
                      <A size={18} strokeWidth={isActive ? 2.5 : 2} />
                      {item.label}
                    </span>
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
