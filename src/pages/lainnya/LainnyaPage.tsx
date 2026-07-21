import { Link, useNavigate } from 'react-router-dom'
import { signOut } from 'firebase/auth'
import {
  GraduationCap,
  Users,
  School,
  NotebookPen,
  Megaphone,
  Wallet,
  Bell,
  FileQuestion,
  FileText,
  UserCog,
  Settings,
  LogOut,
  type LucideIcon,
} from 'lucide-react'
import { auth } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'
import type { Role } from '../../lib/types'

interface ExtraItem {
  to: string
  label: string
  icon: LucideIcon
  roles?: Role[]
}

const EXTRA_ITEMS: ExtraItem[] = [
  { to: '/guru', label: 'Data Guru', icon: GraduationCap },
  { to: '/siswa', label: 'Data Siswa', icon: Users },
  { to: '/kelas', label: 'Data Kelas', icon: School },
  { to: '/jurnal', label: 'Jurnal Mengajar', icon: NotebookPen },
  { to: '/pengumuman', label: 'Pengumuman', icon: Megaphone },
  { to: '/keuangan', label: 'Keuangan', icon: Wallet, roles: ['KEPSEK', 'TU'] },
  { to: '/notifikasi', label: 'Notifikasi', icon: Bell },
  { to: '/kuis', label: 'Kuis', icon: FileQuestion },
  { to: '/dokumen', label: 'Dokumen', icon: FileText },
  { to: '/admin/akun', label: 'Manajemen Akun', icon: UserCog, roles: ['KEPSEK', 'TU'] },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings },
]

export default function LainnyaPage() {
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const items = EXTRA_ITEMS.filter((item) => !item.roles || (user?.role && item.roles.includes(user.role)))

  async function handleLogout() {
    if (confirm('Keluar dari akun?')) {
      await signOut(auth)
      navigate('/login')
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-display font-bold mb-1">Lainnya</h1>
      {user && (
        <p className="text-sm text-slate-500 dark:text-zinc-400 mb-4">
          {user.nama} · {user.role}
        </p>
      )}
      <div className="space-y-2">
        {items.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="flex items-center gap-3 bg-white dark:bg-zinc-800 rounded-lg p-3 border border-line dark:border-zinc-700"
          >
            <item.icon size={18} strokeWidth={2} className="text-brand-600" />
            {item.label}
          </Link>
        ))}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 bg-white dark:bg-zinc-800 rounded-lg p-3 border border-danger-500/30 dark:border-danger-500/40 text-danger-500"
        >
          <LogOut size={18} strokeWidth={2} />
          Keluar
        </button>
      </div>
    </div>
  )
}
