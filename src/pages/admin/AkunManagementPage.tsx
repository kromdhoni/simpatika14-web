import { useEffect, useState, type FormEvent } from 'react'
import { httpsCallable } from 'firebase/functions'
import { functions } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'
import type { Role } from '../../lib/types'
import Modal from '../../components/Modal'

// Halaman ini memanggil Cloud Functions (functions/index.js): createStaffAccount,
// listStaffAccounts, setStaffRole, setStaffDisabled. TIDAK akan berfungsi sampai
// Cloud Functions di-deploy (lihat komentar di functions/index.js untuk caranya) —
// selama itu, tombol di bawah akan menampilkan pesan error yang jelas, bukan diam-diam gagal.

interface StaffAccount {
  uid: string
  email: string
  nama: string
  role: string
  disabled: boolean
}

const ROLE_OPTIONS: Role[] = ['KEPSEK', 'GURU', 'WALIKELAS', 'TU', 'BK']

export default function AkunManagementPage() {
  const currentUser = useAuthStore((s) => s.user)
  const [accounts, setAccounts] = useState<StaffAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({ email: '', password: '', nama: '', role: 'GURU' as Role })
  const [submitting, setSubmitting] = useState(false)

  async function loadAccounts() {
    setLoading(true)
    setError(null)
    try {
      const fn = httpsCallable(functions, 'listStaffAccounts')
      const result = await fn()
      setAccounts(result.data as StaffAccount[])
    } catch (err: any) {
      setError(
        err?.code === 'functions/not-found' || err?.message?.includes('not-found')
          ? 'Cloud Function belum di-deploy. Jalankan `firebase deploy --only functions` dulu (lihat functions/index.js).'
          : `Gagal memuat akun: ${err?.message ?? err}`,
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAccounts()
  }, [])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const fn = httpsCallable(functions, 'createStaffAccount')
      await fn(form)
      setModalOpen(false)
      setForm({ email: '', password: '', nama: '', role: 'GURU' })
      await loadAccounts()
    } catch (err: any) {
      setError(`Gagal membuat akun: ${err?.message ?? err}`)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleChangeRole(uid: string, role: string) {
    try {
      const fn = httpsCallable(functions, 'setStaffRole')
      await fn({ uid, role })
      await loadAccounts()
    } catch (err: any) {
      alert(`Gagal ubah role: ${err?.message ?? err}`)
    }
  }

  async function handleToggleDisabled(account: StaffAccount) {
    const action = account.disabled ? 'aktifkan' : 'nonaktifkan'
    if (!confirm(`Yakin ${action} akun "${account.nama}"?`)) return
    try {
      const fn = httpsCallable(functions, 'setStaffDisabled')
      await fn({ uid: account.uid, disabled: !account.disabled })
      await loadAccounts()
    } catch (err: any) {
      alert(`Gagal ubah status: ${err?.message ?? err}`)
    }
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-display font-bold">Manajemen Akun Staff</h1>
        <button onClick={() => setModalOpen(true)} className="bg-brand-600 text-white text-sm px-3 py-1.5 rounded-lg">
          + Buat Akun
        </button>
      </div>

      {error && (
        <div className="bg-amber-50 dark:bg-zinc-800 border border-amber-300 dark:border-amber-800 rounded-lg p-3 mb-4 text-sm text-amber-800 dark:text-amber-300">
          {error}
        </div>
      )}
      {loading && <p className="text-sm text-slate-400">Memuat...</p>}

      <div className="space-y-2">
        {accounts.map((acc) => (
          <div
            key={acc.uid}
            className={`bg-white dark:bg-zinc-800 rounded-lg p-3 border ${
              acc.disabled ? 'border-red-300 dark:border-danger-500/40 opacity-60' : 'border-slate-200 dark:border-zinc-700'
            }`}
          >
            <div className="flex justify-between items-start gap-2">
              <div className="min-w-0">
                <p className="font-medium text-sm truncate">{acc.nama || '(tanpa nama)'}</p>
                <p className="text-xs text-slate-500 truncate">{acc.email}</p>
                {acc.disabled && <p className="text-xs text-danger-500 mt-0.5">Nonaktif</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={acc.role}
                  onChange={(e) => handleChangeRole(acc.uid, e.target.value)}
                  disabled={acc.uid === currentUser?.uid}
                  className="text-xs px-2 py-1 rounded border border-line dark:border-zinc-600 bg-transparent disabled:opacity-50"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <button
                  onClick={() => handleToggleDisabled(acc)}
                  disabled={acc.uid === currentUser?.uid}
                  className="text-xs text-danger-500 disabled:opacity-50"
                >
                  {acc.disabled ? 'Aktifkan' : 'Nonaktifkan'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} title="Buat Akun Staff Baru" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Nama</label>
            <input
              required
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Password Awal</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-brand-600 text-white py-2 rounded-lg font-medium disabled:opacity-50"
          >
            {submitting ? 'Membuat...' : 'Buat Akun'}
          </button>
        </form>
      </Modal>
    </div>
  )
}
