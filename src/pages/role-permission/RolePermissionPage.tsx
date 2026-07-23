import { useState } from 'react'
import { doc, updateDoc, collection, setDoc, getDocs, Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { logActivity } from '../../lib/activityLog'
import { CheckCircle, XCircle } from 'lucide-react'
import type { Role } from '../../lib/types'

const ROLE_OPTIONS: Role[] = ['KEPSEK', 'GURU', 'WALIKELAS', 'TU', 'BK']

/** Definisi permission untuk setiap role */
const PERMISSION_DEFS: { key: string; label: string; description: string }[] = [
  { key: 'dashboard', label: 'Dashboard', description: 'Melihat dashboard utama' },
  { key: 'data_guru', label: 'Data Guru', description: 'Mengelola data guru (CRUD)' },
  { key: 'data_siswa', label: 'Data Siswa', description: 'Mengelola data siswa (CRUD)' },
  { key: 'data_kelas', label: 'Data Kelas', description: 'Mengelola data kelas (CRUD)' },
  { key: 'mapel', label: 'Mata Pelajaran', description: 'Mengelola mata pelajaran (CRUD)' },
  { key: 'jadwal', label: 'Jadwal', description: 'Mengelola jadwal pelajaran' },
  { key: 'kalender_akademik', label: 'Kalender Akademik', description: 'Mengelola kalender akademik' },
  { key: 'absensi', label: 'Absensi', description: 'Mengelola absensi siswa' },
  { key: 'nilai', label: 'Nilai', description: 'Mengelola nilai siswa' },
  { key: 'tugas', label: 'Tugas', description: 'Mengelola tugas' },
  { key: 'pengumuman', label: 'Pengumuman', description: 'Mengelola pengumuman' },
  { key: 'jurnal', label: 'Jurnal', description: 'Mengelola jurnal mengajar' },
  { key: 'kuis', label: 'Kuis', description: 'Mengelola kuis' },
  { key: 'dokumen', label: 'Dokumen', description: 'Mengelola dokumen' },
  { key: 'laporan', label: 'Laporan', description: 'Melihat laporan & statistik' },
  { key: 'export_data', label: 'Export Data', description: 'Mengekspor data ke CSV/JSON' },
  { key: 'pengaturan', label: 'Pengaturan', description: 'Mengubah pengaturan sekolah' },
  { key: 'manage_users', label: 'Manajemen Pengguna', description: 'Mengelola akun pengguna' },
  { key: 'manage_roles', label: 'Role & Permission', description: 'Mengatur hak akses role' },
  { key: 'backup', label: 'Backup Database', description: 'Melakukan backup database' },
  { key: 'import_data', label: 'Import Data', description: 'Mengimpor data dari CSV' },
  { key: 'log_aktivitas', label: 'Log Aktivitas', description: 'Melihat log aktivitas' },
]

/** Default permissions per role */
const DEFAULT_PERMS: Record<Role, string[]> = {
  KEPSEK: PERMISSION_DEFS.map((p) => p.key),
  TU: [
    'dashboard', 'data_guru', 'data_siswa', 'data_kelas', 'mapel',
    'jadwal', 'kalender_akademik', 'absensi', 'pengumuman', 'laporan', 'export_data',
    'pengaturan', 'manage_users', 'import_data',
  ],
  WALIKELAS: [
    'dashboard', 'data_siswa', 'absensi', 'nilai', 'tugas',
    'pengumuman', 'jurnal', 'laporan',
  ],
  GURU: [
    'dashboard', 'absensi', 'nilai', 'tugas', 'jurnal', 'kuis', 'laporan',
  ],
  SISWA: [
    'dashboard_siswa', 'absensi_siswa', 'nilai_siswa', 'jadwal_siswa', 'profil_siswa',
  ],
  BK: [
    'bk_dashboard', 'bk_pelanggaran', 'bk_konseling', 'bk_karir',
    'bk_angket', 'bk_homevisit',
  ],
}

export default function RolePermissionPage() {
  const [activeRole, setActiveRole] = useState<Role>('GURU')
  const [permissions, setPermissions] = useState<Record<string, string[]>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  // Load permissions from Firestore
  useState(() => {
    ;(async () => {
      try {
        const snap = await getDocs(collection(db, 'rolePermissions'))
        if (snap.empty) {
          // Init defaults
          setPermissions({ ...DEFAULT_PERMS })
        } else {
          const data: Record<string, string[]> = {}
          snap.forEach((d) => {
            data[d.id] = d.data().permissions || []
          })
          // Merge with default for any missing roles
          for (const [role, perms] of Object.entries(DEFAULT_PERMS)) {
            if (!data[role]) data[role] = perms
          }
          setPermissions(data)
        }
      } catch {
        setPermissions({ ...DEFAULT_PERMS })
      } finally {
        setLoading(false)
      }
    })()
  })

  const currentPerms = permissions[activeRole] || []
  const isDefault = activeRole in DEFAULT_PERMS

  function togglePerm(key: string) {
    setPermissions((prev) => {
      const rolePerms = [...(prev[activeRole] || [])]
      const idx = rolePerms.indexOf(key)
      if (idx >= 0) rolePerms.splice(idx, 1)
      else rolePerms.push(key)
      return { ...prev, [activeRole]: rolePerms }
    })
    setSaved(false)
  }

  function selectAll() {
    setPermissions((prev) => ({
      ...prev,
      [activeRole]: PERMISSION_DEFS.map((p) => p.key),
    }))
    setSaved(false)
  }

  function deselectAll() {
    setPermissions((prev) => ({ ...prev, [activeRole]: [] }))
    setSaved(false)
  }

  async function handleSave() {
    const docRef = doc(db, 'rolePermissions', activeRole)
    setSaving(true)
    try {
      await updateDoc(docRef, { permissions: currentPerms, updatedAt: Timestamp.now() })
      await logActivity('update_role_permissions', `Update permissions untuk role ${activeRole}`)
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (err: any) {
      // If doc doesn't exist, create it
      try {
        await setDoc(docRef, { permissions: currentPerms, createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
        setSaved(true)
        setTimeout(() => setSaved(false), 3000)
      } catch (e2: any) {
        alert('Gagal menyimpan: ' + (e2?.message || 'error'))
      }
    } finally {
      setSaving(false)
    }
  }

  // Additional custom roles
  const customRoles = Object.keys(permissions).filter((r) => !(r in DEFAULT_PERMS))

  if (loading) {
    return <div className="page-enter"><p className="text-sm text-slate-400 py-8 text-center">Memuat...</p></div>
  }

  return (
    <div className="page-enter space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Role & Permission</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Atur hak akses setiap role pengguna</p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 bg-brand-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-brand-700 disabled:opacity-50 transition-colors">
            {saving ? '⏳ Menyimpan...' : '💾 Simpan'}
          </button>
        </div>
      </div>

      {saved && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-300 dark:border-green-800 rounded-lg p-3 text-sm text-green-700 dark:text-green-300 flex items-center gap-2">
          <CheckCircle size={16} /> Permission berhasil disimpan.
        </div>
      )}

      {/* Role Tabs */}
      <div className="flex flex-wrap gap-2">
        {[...ROLE_OPTIONS, ...customRoles].map((role) => (
          <button key={role}
            onClick={() => setActiveRole(role as Role)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              activeRole === role
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-600'
            }`}
          >
            <span className="inline mr-1.5">🔒</span>
            {role}
          </button>
        ))}
      </div>

      {/* Role Description */}
      <p className="text-sm text-slate-500 dark:text-zinc-400">
        Mengelola hak akses untuk role <strong className="text-slate-700 dark:text-zinc-200">{activeRole}</strong>
        {isDefault ? ' (default sistem)' : ' (custom)'}
      </p>

      {/* Toggle All */}
      <div className="flex gap-3">
        <button onClick={selectAll} className="text-xs text-brand-600 hover:text-brand-700 font-medium">✅ Pilih Semua</button>
        <button onClick={deselectAll} className="text-xs text-slate-500 hover:text-slate-700 font-medium">❌ Hapus Semua</button>
      </div>

      {/* Permission Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
        {PERMISSION_DEFS.map((perm) => {
          const enabled = currentPerms.includes(perm.key)
          return (
            <button
              key={perm.key}
              onClick={() => togglePerm(perm.key)}
              className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                enabled
                  ? 'bg-brand-50 dark:bg-brand-900/20 border-brand-300 dark:border-brand-700'
                  : 'bg-white dark:bg-zinc-800 border-line dark:border-zinc-600 opacity-70 hover:opacity-100'
              }`}
            >
              <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                enabled ? 'bg-brand-600 text-white' : 'bg-slate-200 dark:bg-zinc-600 text-slate-400'
              }`}>
                {enabled ? <CheckCircle size={14} /> : <XCircle size={14} />}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium">{perm.label}</div>
                <div className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">{perm.description}</div>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
