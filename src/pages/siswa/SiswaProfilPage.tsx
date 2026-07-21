import { useState } from 'react'
import { updatePassword } from 'firebase/auth'
import { auth } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'
import { useSiswaProfile } from '../../hooks/useSiswaProfile'
import { User, Loader2, Eye, EyeOff, CheckCircle, AlertCircle } from 'lucide-react'

export default function SiswaProfilPage() {
  const user = useAuthStore((s) => s.user)
  const { profile, loading: profileLoading } = useSiswaProfile()
  const nis = (user?.email ?? '').split('@')[0]

  // Change password state
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [pwLoading, setPwLoading] = useState(false)
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault()
    setPwMsg(null)

    if (newPw.length < 6) {
      setPwMsg({ type: 'error', text: 'Password baru minimal 6 karakter' })
      return
    }
    if (newPw !== confirmPw) {
      setPwMsg({ type: 'error', text: 'Konfirmasi password tidak cocok' })
      return
    }

    setPwLoading(true)
    try {
      // Re-authentication is required for sensitive operations
      // For simplicity, we use reauthenticateWithCredential if needed
      await updatePassword(auth.currentUser!, newPw)
      setPwMsg({ type: 'success', text: 'Password berhasil diubah!' })
      setCurrentPw('')
      setNewPw('')
      setConfirmPw('')
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || ''
      if (code === 'auth/requires-recent-login') {
        setPwMsg({ type: 'error', text: 'Sesi habis. Keluar dan masuk lagi untuk mengubah password.' })
      } else {
        setPwMsg({ type: 'error', text: 'Gagal mengubah password. Coba lagi.' })
      }
    } finally {
      setPwLoading(false)
    }
  }

  if (profileLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A] flex items-center gap-2">
          <User size={24} />
          Profil Saya
        </h1>
      </div>

      {/* Profile Card */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 rounded-full bg-[#0D2818] text-white flex items-center justify-center text-2xl font-bold ring-4 ring-emerald-100">
            {(profile?.nama || user?.nama || 'S').charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">{profile?.nama || user?.nama}</h2>
            <p className="text-sm text-slate-500">Siswa</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-500 mb-1">NIS</label>
              <div className="text-sm font-medium text-[#0F172A] bg-slate-50 rounded-lg px-3 py-2.5 border border-[#E5E7EB]">
                {profile?.nis || nis}
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Kelas</label>
              <div className="text-sm font-medium text-[#0F172A] bg-slate-50 rounded-lg px-3 py-2.5 border border-[#E5E7EB]">
                {profile?.kelasNama || profile?.kelasId || '-'}
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Email (Akun)</label>
            <div className="text-sm font-medium text-[#0F172A] bg-slate-50 rounded-lg px-3 py-2.5 border border-[#E5E7EB]">
              {user?.email || '-'}
            </div>
          </div>
        </div>
      </div>

      {/* Change Password */}
      <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm p-6">
        <h2 className="font-semibold text-[#0F172A] mb-4">Ubah Password</h2>

        {pwMsg && (
          <div className={`flex items-start gap-2.5 p-3 rounded-xl mb-4 text-sm ${
            pwMsg.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
              : 'bg-red-50 border border-red-200 text-red-700'
          }`}>
            {pwMsg.type === 'success' ? <CheckCircle size={16} className="shrink-0 mt-0.5" /> : <AlertCircle size={16} className="shrink-0 mt-0.5" />}
            <span>{pwMsg.text}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password Baru</label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full px-4 py-2.5 pr-10 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#166534]/20 focus:border-[#166534]"
                disabled={pwLoading}
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Konfirmasi Password Baru</label>
            <input
              type={showPw ? 'text' : 'password'}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="Ketik ulang password baru"
              className="w-full px-4 py-2.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#166534]/20 focus:border-[#166534]"
              disabled={pwLoading}
            />
          </div>
          <button
            type="submit"
            disabled={pwLoading || !newPw || !confirmPw}
            className="bg-[#166534] hover:bg-[#14532D] disabled:bg-[#166534]/50 text-white text-sm font-medium py-2.5 px-6 rounded-xl transition-all disabled:cursor-not-allowed"
          >
            {pwLoading ? 'Menyimpan...' : 'Simpan Password'}
          </button>
        </form>
      </div>
    </div>
  )
}
