import { useState, useEffect, useRef } from 'react'
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { signOut } from 'firebase/auth'
import {
  LayoutDashboard,
  ClipboardCheck,
  FileCheck,
  CalendarDays,
  User,
  BookOpen,
  LogOut,
  Menu,
  X,
  type LucideIcon,
} from 'lucide-react'
import { auth } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'

/* ========== Navigation ========== */

interface NavItem {
  label: string
  to: string
  icon: LucideIcon
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/siswa/dashboard', icon: LayoutDashboard },
  { label: 'Absensi', to: '/siswa/absensi', icon: ClipboardCheck },
  { label: 'Tugas', to: '/siswa/tugas', icon: BookOpen },
  { label: 'Nilai', to: '/siswa/nilai', icon: FileCheck },
  { label: 'Jadwal', to: '/siswa/jadwal', icon: CalendarDays },
  { label: 'Profil', to: '/siswa/profil', icon: User },
]

/* ========== Helpers ========== */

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

export default function SiswaAppShell() {
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const location = useLocation()

  const [clock, setClock] = useState(formatTime())
  const [dateStr] = useState(formatDate())
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = setInterval(() => setClock(formatTime()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  async function handleLogout() {
    if (confirm('Keluar dari akun?')) {
      await signOut(auth)
      navigate('/siswa/masuk')
    }
  }

  const closeSidebar = () => setSidebarOpen(false)

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* ===== SIDEBAR ===== */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-40 w-[280px] bg-[#0D2818] flex flex-col transition-transform duration-300
          md:sticky md:translate-x-0
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Logo & Branding */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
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
                Portal Siswa
              </div>
            </div>
          </div>
          <button
            className="md:hidden text-white/50 hover:text-white"
            onClick={closeSidebar}
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-0.5">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/siswa/dashboard'}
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
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="px-3 py-4 border-t border-emerald-800/30 space-y-2">
          {/* Profile Card */}
          {user && (
            <div className="px-3 py-2.5 rounded-xl bg-emerald-900/30 ring-1 ring-emerald-700/20 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-600/40 text-white flex items-center justify-center text-sm font-bold shrink-0 ring-2 ring-emerald-500/30">
                {user.nama?.charAt(0)?.toUpperCase() || 'S'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm text-white font-medium truncate">{user.nama}</div>
                <div className="text-[10px] text-emerald-300/60 truncate">{user.email}</div>
                <div className="text-[10px] text-emerald-400/50">Siswa</div>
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
      </aside>

      {/* Overlay mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden backdrop-blur-sm"
          onClick={closeSidebar}
        />
      )}

      {/* ===== MAIN CONTENT ===== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* ===== TOP NAV ===== */}
        <header className="bg-white border-b border-[#E5E7EB] sticky top-0 z-20">
          <div className="flex items-center justify-between px-4 lg:px-6 h-16">
            <button
              className="text-slate-600 hover:text-slate-900 transition-colors"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <Menu size={22} />
            </button>

            <div className="flex items-center gap-4">
              <div className="text-right hidden sm:block">
                <div className="text-xs text-slate-500">{dateStr}</div>
                <div className="text-lg font-bold text-slate-700">{clock}</div>
              </div>
            </div>
          </div>
        </header>

        {/* ===== PAGE CONTENT ===== */}
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
