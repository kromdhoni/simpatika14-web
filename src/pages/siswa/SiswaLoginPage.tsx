import { useState } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { signInWithEmailAndPassword } from 'firebase/auth'
import { auth } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'
import { LogIn, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react'

export default function SiswaLoginPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()

  // Jika sudah login sebagai SISWA, redirect ke dashboard
  if (user && user.role === 'SISWA') {
    return <Navigate to="/siswa/dashboard" replace />
  }

  const [nis, setNis] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!nis.trim() || !password.trim()) {
      setError('Masukkan NIS dan Password')
      return
    }

    setError('')
    setLoading(true)

    try {
      // Firebase Auth login menggunakan email sintetis {NIS}@ypm14.com
      const email = `${nis.trim()}@ypm14.com`
      await signInWithEmailAndPassword(auth, email, password)
      navigate('/siswa/dashboard')
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || ''
      if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setError('NIS atau Password salah')
      } else if (code === 'auth/invalid-email') {
        setError('Format NIS tidak valid')
      } else if (code === 'auth/too-many-requests') {
        setError('Terlalu banyak percobaan. Coba lagi nanti')
      } else {
        setError('Gagal masuk. Periksa koneksi dan coba lagi')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0D2818] via-[#0D2818] to-emerald-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo & Title */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center mx-auto mb-4">
            <img
              src="/logo-sekolah.png"
              alt="Logo"
              className="w-12 h-12 object-contain opacity-90"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none'
              }}
            />
          </div>
          <h1 className="text-2xl font-bold text-white mb-1">
            Portal Siswa
          </h1>
          <p className="text-emerald-300/60 text-sm">
            Masuk dengan NIS dan Password
          </p>
        </div>

        {/* Login Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl shadow-2xl p-6 space-y-5"
        >
          {/* Error */}
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* NIS */}
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
              NIS
            </label>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={10}
              value={nis}
              onChange={(e) => setNis(e.target.value.replace(/\D/g, ''))}
              placeholder="Masukkan NIS"
              className="w-full px-4 py-2.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-[#0F172A] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#166534]/20 focus:border-[#166534] transition-all"
              autoFocus
              disabled={loading}
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-[#0F172A] mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full px-4 py-2.5 pr-10 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-[#0F172A] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#166534]/20 focus:border-[#166534] transition-all"
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading || !nis.trim() || !password.trim()}
            className="w-full flex items-center justify-center gap-2 bg-[#166534] hover:bg-[#14532D] disabled:bg-[#166534]/50 text-white font-medium py-2.5 px-4 rounded-xl transition-all duration-150 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#166534]/30"
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Memproses...
              </>
            ) : (
              <>
                <LogIn size={18} />
                Masuk
              </>
            )}
          </button>

          {/* Back */}
          <div className="text-center">
            <a
              href="/login"
              className="text-sm text-slate-500 hover:text-slate-700 transition-colors"
            >
              ← Kembali ke halaman login guru
            </a>
          </div>
        </form>
      </div>
    </div>
  )
}
