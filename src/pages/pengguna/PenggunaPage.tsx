import { useState, useEffect, type FormEvent } from 'react'
import {
  collection, addDoc, getDocs, deleteDoc, doc, updateDoc, query, orderBy, Timestamp,
} from 'firebase/firestore'
import { createUserWithEmailAndPassword } from 'firebase/auth'
import { db, auth } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'
import { logActivity } from '../../lib/activityLog'
import { exportToCsv } from '../../lib/exportCsv'
import { Plus, Pencil, Trash2, Search, Ban, CheckCircle } from 'lucide-react'
import Modal from '../../components/Modal'
import type { Role } from '../../lib/types'

interface AppUser {
  id: string
  uid: string
  email: string
  nama: string
  role: Role
  disabled: boolean
  createdAt: Timestamp
}

const ROLE_OPTIONS: Role[] = ['KEPSEK', 'GURU', 'WALIKELAS', 'TU']

export default function PenggunaPage() {
  const currentUser = useAuthStore((s) => s.user)
  const [users, setUsers] = useState<AppUser[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState({ email: '', password: '', nama: '', role: 'GURU' as Role })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function loadUsers() {
    setLoading(true)
    try {
      const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'))
      const snap = await getDocs(q)
      setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AppUser)))
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat data pengguna')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadUsers() }, [])

  const filtered = users.filter(
    (u) =>
      u.nama?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase())
  )

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!form.nama.trim() || !form.email.trim()) return
    setSaving(true)
    setError(null)

    try {
      if (editId) {
        // Edit existing user (update doc)
        const docRef = doc(db, 'users', editId)
        await updateDoc(docRef, { nama: form.nama, role: form.role })
        await logActivity('update_user', `Update user ${form.nama} → role ${form.role}`)
      } else {
        // Create new user — register in Firebase Auth first
        if (!form.password || form.password.length < 6) {
          setError('Password minimal 6 karakter')
          setSaving(false)
          return
        }
        const cred = await createUserWithEmailAndPassword(auth, form.email, form.password)
        const uid = cred.user.uid
        // Save to Firestore users collection
        await addDoc(collection(db, 'users'), {
          uid,
          email: form.email,
          nama: form.nama,
          role: form.role,
          disabled: false,
          createdAt: Timestamp.now(),
        })
        await logActivity('create_user', `Buat user ${form.nama} (${form.email}) role ${form.role}`)
      }

      setModalOpen(false)
      setForm({ email: '', password: '', nama: '', role: 'GURU' })
      setEditId(null)
      await loadUsers()
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan pengguna')
    } finally {
      setSaving(false)
    }
  }

  function handleEdit(user: AppUser) {
    setEditId(user.id)
    setForm({ email: user.email, password: '', nama: user.nama, role: user.role })
    setModalOpen(true)
  }

  async function handleDelete(user: AppUser) {
    if (!confirm(`Hapus pengguna "${user.nama}"?\nData akan dihapus dari database.`)) return
    try {
      await deleteDoc(doc(db, 'users', user.id))
      await logActivity('delete_user', `Hapus user ${user.nama} (${user.email})`)
      await loadUsers()
    } catch (err: any) {
      alert('Gagal menghapus: ' + (err?.message || 'error'))
    }
  }

  async function handleToggleDisabled(user: AppUser) {
    const action = user.disabled ? 'aktifkan' : 'nonaktifkan'
    if (!confirm(`${action === 'aktifkan' ? 'Aktifkan' : 'Nonaktifkan'} pengguna "${user.nama}"?`)) return
    try {
      await updateDoc(doc(db, 'users', user.id), { disabled: !user.disabled })
      await logActivity('toggle_user', `${user.disabled ? 'Aktifkan' : 'Nonaktifkan'} user ${user.nama}`)
      await loadUsers()
    } catch (err: any) {
      alert('Gagal: ' + (err?.message || 'error'))
    }
  }

  const handleExport = () => {
    exportToCsv('pengguna.csv', users.map((u) => ({
      nama: u.nama,
      email: u.email,
      role: u.role,
      status: u.disabled ? 'Nonaktif' : 'Aktif',
      createdAt: u.createdAt?.toDate?.()?.toISOString?.() || '-',
    })))
  }

  return (
    <div className="page-enter space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Pengguna</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Kelola akun pengguna sistem</p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleExport}
            className="flex items-center gap-2 text-sm border border-line px-4 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors">
            ⬇️ Export
          </button>
          <button onClick={() => { setEditId(null); setForm({ email: '', password: '', nama: '', role: 'GURU' }); setError(null); setModalOpen(true) }}
            className="flex items-center gap-2 bg-brand-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors">
            <Plus size={16} /> Tambah Pengguna
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text" placeholder="Cari nama atau email..."
          value={search} onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-line bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-300 dark:border-red-800 rounded-lg p-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* User List */}
      {loading ? (
        <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-16 bg-slate-100 dark:bg-zinc-700 rounded-xl animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-slate-400 py-8 text-center">
          {search ? 'Tidak ada hasil pencarian.' : 'Belum ada pengguna. Klik "Tambah Pengguna" untuk memulai.'}
        </p>
      ) : (
        <div className="space-y-2">
          {filtered.map((u) => (
            <div key={u.id}
              className={`flex items-center justify-between p-4 rounded-xl border ${
                u.disabled ? 'border-red-200 dark:border-red-800/40 bg-red-50/50 dark:bg-red-900/10 opacity-70' : 'border-line bg-white dark:bg-zinc-800'
              }`}
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-brand-100 dark:bg-brand-900/50 text-brand-600 dark:text-brand-400 flex items-center justify-center font-bold shrink-0">
                  {u.nama?.charAt(0)?.toUpperCase() || '?'}
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{u.nama}</p>
                  <p className="text-xs text-slate-500 truncate">{u.email}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                      u.role === 'KEPSEK' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' :
                      u.role === 'TU' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' :
                      u.role === 'WALIKELAS' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' :
                      'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                    }`}>{u.role}</span>
                    {u.disabled && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">Nonaktif</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => handleToggleDisabled(u)}
                  disabled={u.uid === currentUser?.uid}
                  className="p-2 text-slate-400 hover:text-amber-500 disabled:opacity-30 transition-colors"
                  title={u.disabled ? 'Aktifkan' : 'Nonaktifkan'}
                >
                  {u.disabled ? <CheckCircle size={16} /> : <Ban size={16} />}
                </button>
                <button onClick={() => handleEdit(u)}
                  disabled={u.uid === currentUser?.uid}
                  className="p-2 text-slate-400 hover:text-brand-600 disabled:opacity-30 transition-colors"
                  title="Edit"
                >
                  <Pencil size={16} />
                </button>
                <button onClick={() => handleDelete(u)}
                  disabled={u.uid === currentUser?.uid}
                  className="p-2 text-slate-400 hover:text-red-500 disabled:opacity-30 transition-colors"
                  title="Hapus"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Create/Edit */}
      <Modal open={modalOpen} title={editId ? 'Edit Pengguna' : 'Tambah Pengguna Baru'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">Nama Lengkap</label>
            <input required value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">Email</label>
            <input type="email" required value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              disabled={!!editId}
              className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm disabled:opacity-50"
            />
          </div>
          {!editId && (
            <div>
              <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">Password</label>
              <input type="password" required minLength={6} value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
              />
              <p className="text-[10px] text-slate-400 mt-1">Minimal 6 karakter</p>
            </div>
          )}
          <div>
            <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">Role</label>
            <select value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
              className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
            >
              {ROLE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <button type="submit" disabled={saving}
            className="w-full bg-brand-600 text-white py-2.5 rounded-lg font-medium text-sm hover:bg-brand-700 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Menyimpan...' : editId ? 'Simpan Perubahan' : 'Buat Pengguna'}
          </button>
        </form>
      </Modal>
    </div>
  )
}
