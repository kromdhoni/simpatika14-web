import { useState, useEffect, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import type { Kuis } from '../kuis/types'

interface Siswa {
  id: string
  nis?: string
  nama: string
  kelasId: string
  kelasNama?: string
}

const STORAGE_SISWA_KEY = 'cbt_siswa_identity'

export default function SiswaExamListPage() {
  const [step, setStep] = useState<'login' | 'list'>('login')
  const [nis, setNis] = useState('')
  const [nama, setNama] = useState('')
  const [loginError, setLoginError] = useState('')
  const [siswaData, setSiswaData] = useState<Siswa | null>(null)
  const [examList, setExamList] = useState<(Kuis & { status: 'belum' | 'sedang' | 'selesai' })[]>([])
  const [loading, setLoading] = useState(false)

  // Check for stored session on mount
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(STORAGE_SISWA_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (parsed.nis && parsed.nama && parsed.kelasId) {
          setNis(parsed.nis)
          setNama(parsed.nama)
          setSiswaData(parsed)
          loadExams(parsed.nis, parsed.kelasId)
          setStep('list')
        }
      }
    } catch {
      // ignore
    }
  }, [])

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    if (!nis.trim() || !nama.trim()) return
    setLoginError('')
    setLoading(true)

    try {
      // Lookup siswa by NIS
      const q1 = query(collection(db, 'siswa'), where('id', '==', nis.trim()))
      let snap = await getDocs(q1)
      if (snap.empty) {
        const q2 = query(collection(db, 'siswa'), where('nis', '==', nis.trim()))
        snap = await getDocs(q2)
      }

      if (snap.empty) {
        setLoginError('NIS tidak ditemukan.')
        setLoading(false)
        return
      }

      const doc = snap.docs[0]
      const data = doc.data() as Siswa

      if (data.nama?.toLowerCase() !== nama.trim().toLowerCase()) {
        setLoginError('Nama tidak sesuai dengan NIS.')
        setLoading(false)
        return
      }

      const identity = {
        id: doc.id,
        nis: nis.trim(),
        nama: data.nama,
        kelasId: data.kelasId,
        kelasNama: data.kelasNama || '',
      }

      setSiswaData(identity)
      sessionStorage.setItem(STORAGE_SISWA_KEY, JSON.stringify(identity))
      await loadExams(identity.nis!, identity.kelasId)
      setStep('list')
    } catch {
      setLoginError('Gagal memuat data. Coba lagi.')
    }
    setLoading(false)
  }

  async function loadExams(siswaNis: string, kelasId: string) {
    try {
      const kuisSnap = await getDocs(
        query(collection(db, 'kuis'), where('mode', '==', 'ujian')),
      )
      // Filter multi-class: dokumen baru pakai kelasList, lama pakai kelasId
      const kuisList = kuisSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Kuis, 'id'>) } as Kuis))
        .filter((k) => {
          if (k.kelasList && k.kelasList.length > 0) {
            return k.kelasList.includes(kelasId)
          }
          return k.kelasId === kelasId
        })

      // Check attempt status for each exam
      const withStatus = await Promise.all(
        kuisList.map(async (k) => {
          const attemptSnap = await getDocs(
            query(collection(db, 'kuis', k.id, 'attempt'), where('nis', '==', siswaNis)),
          )
          let status: 'belum' | 'sedang' | 'selesai' = 'belum'
          if (!attemptSnap.empty) {
            const lastAttempt = attemptSnap.docs[attemptSnap.docs.length - 1]
            const data = lastAttempt.data()
            status = data.status === 'sedang' ? 'sedang' : 'selesai'
          }
          return { ...k, status }
        }),
      )

      setExamList(withStatus)
    } catch {
      setExamList([])
    }
  }

  function handleLogout() {
    sessionStorage.removeItem(STORAGE_SISWA_KEY)
    setSiswaData(null)
    setExamList([])
    setStep('login')
    setNis('')
    setNama('')
  }

  /* ── Login Screen ── */
  if (step === 'login') {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-sm bg-white dark:bg-zinc-800 rounded-2xl shadow-lg p-6">
          <h1 className="text-xl font-bold text-center mb-1">Ujian Online</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 text-center mb-6">
            Masuk untuk melihat daftar ujian
          </p>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-sm text-slate-600 dark:text-zinc-300">NIS</label>
              <input
                required
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
                placeholder="Nomor Induk Siswa"
              />
            </div>
            <div>
              <label className="text-sm text-slate-600 dark:text-zinc-300">Nama Lengkap</label>
              <input
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
                placeholder="Sesuai data sekolah"
              />
            </div>
            {loginError && <p className="text-sm text-red-500">{loginError}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand-600 text-white py-2.5 rounded-lg font-medium hover:bg-brand-700 disabled:opacity-50"
            >
              {loading ? 'Memuat...' : 'Masuk'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  /* ── Exam List ── */
  return (
    <div className="max-w-3xl mx-auto p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold">Daftar Ujian</h1>
          <p className="text-sm text-slate-500">
            {siswaData?.nama} — {siswaData?.kelasNama || 'Kelas'}
          </p>
        </div>
        <button
          onClick={handleLogout}
          className="text-sm text-slate-500 hover:text-slate-700 underline"
        >
          Ganti Siswa
        </button>
      </div>

      {/* Exam cards */}
      {examList.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-slate-400">Belum ada ujian untuk kelas Anda.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {examList.map((exam) => (
            <div
              key={exam.id}
              className="bg-white dark:bg-zinc-800 rounded-xl p-4 border border-slate-200 dark:border-zinc-700"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold">{exam.judul}</h3>
                  {exam.deskripsi && (
                    <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
                      {exam.deskripsi}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 mt-2">
                    {exam.durasiMenit && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                        ⏱ {exam.durasiMenit} menit
                      </span>
                    )}
                    {exam.passingSkor && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                        ✓ Lulus {exam.passingSkor}%
                      </span>
                    )}
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        exam.status === 'selesai'
                          ? 'bg-slate-100 text-slate-600'
                          : exam.status === 'sedang'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-purple-100 text-purple-700'
                      }`}
                    >
                      {exam.status === 'selesai'
                        ? 'Selesai'
                        : exam.status === 'sedang'
                        ? 'Sedang Dikerjakan'
                        : 'Belum Dikerjakan'}
                    </span>
                  </div>
                </div>
                <Link
                  to={`/kuis/${exam.id}/kerjakan`}
                  className={`shrink-0 ml-4 px-4 py-2 rounded-lg text-sm font-medium ${
                    exam.status === 'selesai'
                      ? 'border border-slate-200 text-slate-400 pointer-events-none'
                      : 'bg-brand-600 text-white hover:bg-brand-700'
                  }`}
                  onClick={(e) => {
                    if (exam.status === 'selesai') e.preventDefault()
                  }}
                >
                  {exam.status === 'selesai' ? 'Lihat Hasil' : exam.status === 'sedang' ? 'Lanjutkan' : 'Mulai'}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
