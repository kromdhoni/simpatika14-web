import { useState, useEffect, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { signInWithEmailAndPassword } from 'firebase/auth'
import { auth } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'

const VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260314_131748_f2ca2a28-fed7-44c8-b9a9-bd9acdd5ec31.mp4'

export default function LoginPage() {
  const navigate = useNavigate()
  const setAuthUser = useAuthStore((s) => s.setUser)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [debugMsg, setDebugMsg] = useState('')
  const [timedOut, setTimedOut] = useState(false)

  // Kalau loading >20 detik, kasih pesan timeout
  useEffect(() => {
    if (loading) {
      setTimedOut(false)
      const t = setTimeout(() => setTimedOut(true), 20000)
      return () => clearTimeout(t)
    } else {
      setTimedOut(false)
    }
  }, [loading])

  // Debug auto-hide setelah 15 detik
  useEffect(() => {
    if (debugMsg) {
      const t = setTimeout(() => setDebugMsg(''), 15000)
      return () => clearTimeout(t)
    }
  }, [debugMsg])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setDebugMsg('')
    setLoading(true)

    try {
      const cred = await signInWithEmailAndPassword(auth, email, password)
      setDebugMsg('✅ Login sukses — mengalihkan...')
      // Set user segera di store (tanpa nunggu onAuthStateChanged resolve)
      setAuthUser({
        uid: cred.user.uid,
        email: cred.user.email ?? '',
        nama: cred.user.displayName ?? cred.user.email ?? '',
        role: 'GURU',
      })
      setTimeout(() => {
        navigate('/', { replace: true })
      }, 100)
    } catch (err: any) {
      const code = err?.code ?? ''
      const msg = err?.message ?? ''
      setDebugMsg('❌ Error: ' + code + ' | ' + (msg || 'no message'))
      setError(
        code.includes('invalid-credential') ||
        code.includes('user-not-found') ||
        code.includes('wrong-password')
          ? 'Email atau password salah.'
          : msg || 'Gagal masuk. Cek koneksi internet.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden bg-[#001a33]">
      <video
        autoPlay
        loop
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover z-0"
      >
        <source src={VIDEO_URL} type="video/mp4" />
      </video>
      <div className="absolute inset-0 z-[1] bg-black/50" />

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-sm bg-white/95 backdrop-blur-sm rounded-2xl border-t-2 border-accent-500 shadow-2xl p-8 animate-fade-rise">
          <div className="flex justify-center mb-4">
            <div className="w-20 h-20 overflow-hidden flex items-center justify-center">
              <img
                src="/logo-sekolah.png"
                alt="Logo SMK YPM 14"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
          <div className="text-center mb-6">
            <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight">
              Simpatika<span className="text-accent-500">14</span>
            </h1>
            <p className="text-[10px] text-zinc-500 mt-1 whitespace-nowrap">
              Sistem Informasi Manajemen Presensi &amp; Aktivitas Guru
            </p>
            <p className="text-[10px] text-zinc-400 font-medium tracking-wider mt-1 uppercase">
              SMK YPM 14 SUMOBITO
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="text-sm font-medium text-zinc-700">Email</label>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="admin@ypm14.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full mt-1 px-4 py-2.5 rounded-xl border border-zinc-300 bg-zinc-50/50 text-zinc-800 placeholder:text-zinc-400 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-zinc-700">Password</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full mt-1 px-4 py-2.5 rounded-xl border border-zinc-300 bg-zinc-50/50 text-zinc-800 placeholder:text-zinc-400 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
              />
            </div>

            {debugMsg && (
              <p className="text-xs text-zinc-500 bg-zinc-100 border border-zinc-200 rounded-xl px-3 py-2 break-all">
                {debugMsg}
              </p>
            )}

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
                {error}
              </p>
            )}

            {timedOut && (
              <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
                ⏱ Login memakan waktu terlalu lama. Periksa koneksi internet atau{' '}
                <button
                  type="button"
                  onClick={() => {
                    setTimedOut(false)
                    setLoading(false)
                  }}
                  className="underline font-medium"
                >
                  coba lagi
                </button>
                .
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand-600 hover:bg-brand-700 active:scale-[0.98] text-white font-medium py-2.5 rounded-xl transition-all duration-150 disabled:opacity-60"
            >
              {loading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>
        </div>
        <footer className="mt-6">
          <p className="text-xs text-zinc-400/70">
            PROAKTIF 2026 · SMK YPM 14 Sumobito
          </p>
        </footer>
      </div>
    </div>
  )
}
