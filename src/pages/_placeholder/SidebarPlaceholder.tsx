import { useLocation } from 'react-router-dom'

const TITLE_MAP: Record<string, string> = {
  'cbt': 'CBT / Ujian',
  'modul-ajar': 'Modul Ajar',
  // 'inventaris' sudah tidak pakai placeholder
  'ruangan': 'Ruangan',
  'peminjaman': 'Peminjaman',
  'kalender-akademik': 'Kalender Akademik',
  'pengguna': 'Pengguna',
  'role-permission': 'Role & Permission',
  'backup': 'Backup Data',
  'log-aktivitas': 'Log Aktivitas',
}

export default function SidebarPlaceholder() {
  const path = useLocation().pathname.replace(/^\//, '')
  const title = TITLE_MAP[path] || path.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      <div className="w-20 h-20 rounded-2xl bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center mb-5">
        <svg className="w-10 h-10 text-brand-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <h1 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">{title}</h1>
      <p className="text-sm text-slate-400 max-w-xs">
        Halaman ini sedang dalam pengembangan. Modul akan segera tersedia pada update berikutnya.
      </p>
    </div>
  )
}
