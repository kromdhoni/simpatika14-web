import { useEffect, useState, useCallback, useRef, type FormEvent } from 'react'
import { useParams, Link } from 'react-router-dom'
import { addDoc, collection, doc, getDoc, getDocs, query, where, Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import type { Kuis, Soal } from './types'
import { autoGrade } from '../../lib/autoGrade'

/* ─── Sub-components ─── */

function ExamTimer({ endTime, onTimeUp }: { endTime: number; onTimeUp: () => void }) {
  const firedRef = useRef(false)
  const [remaining, setRemaining] = useState(Math.max(0, endTime - Date.now()))

  useEffect(() => {
    const id = setInterval(() => {
      const r = Math.max(0, endTime - Date.now())
      setRemaining(r)
      if (r <= 0 && !firedRef.current) {
        firedRef.current = true
        onTimeUp()
      }
    }, 1000)
    return () => clearInterval(id)
  }, [endTime, onTimeUp])

  const mins = Math.floor(remaining / 60000)
  const secs = Math.floor((remaining % 60000) / 1000)
  const isUrgent = mins < 5

  return (
    <div
      className={`text-2xl font-mono font-bold tabular-nums ${
        isUrgent ? 'text-red-500 animate-pulse' : 'text-slate-700 dark:text-zinc-300'
      }`}
    >
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
    </div>
  )
}

function QuestionPalette({
  total,
  currentIndex,
  jawaban,
  onSelect,
}: {
  total: number
  currentIndex: number
  jawaban: Record<string, { status: string }>
  onSelect: (i: number) => void
}) {
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onSelect(i)}
          className={`w-8 h-8 rounded text-xs font-medium transition-colors ${
            i === currentIndex
              ? 'ring-2 ring-brand-500 bg-brand-50 dark:bg-brand-900/30'
              : ''
          } ${
            jawaban[String(i)]?.status === 'dijawab'
              ? 'bg-green-500 text-white'
              : jawaban[String(i)]?.status === 'ragu'
              ? 'bg-amber-400 text-white'
              : 'bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300'
          }`}
        >
          {i + 1}
        </button>
      ))}
    </div>
  )
}

/* ─── State diagram: 'nis' → 'exam' → 'results' ─── */
type ExamStage = 'nis' | 'exam' | 'results' | 'loading' | 'error'

const STORAGE_KEY_PREFIX = 'cbt_session_'

export default function ExamTakingPage() {
  const { kuisId } = useParams<{ kuisId: string }>()
  const [stage, setStage] = useState<ExamStage>('loading')
  const [errorMsg, setErrorMsg] = useState('')

  /* Exam data */
  const [kuis, setKuis] = useState<Kuis | null>(null)
  const [soalList, setSoalList] = useState<Soal[]>([])

  /* Student identity */
  const [nis, setNis] = useState('')
  const [nama, setNama] = useState('')
  const [loginError, setLoginError] = useState('')

  /* Exam runtime */
  const [currentIndex, setCurrentIndex] = useState(0)
  const [jawaban, setJawaban] = useState<Record<string, { jawaban: string; status: string }>>({})
  const [startTime, setStartTime] = useState<Date | null>(null)
  const [endTime, setEndTime] = useState<number>(0)
  const [submitConfirm, setSubmitConfirm] = useState(false)

  /* Results */
  const [gradeResult, setGradeResult] = useState<{
    skorAkhir: number
    totalBobot: number
    terjawab: number
    totalSoal: number
    lulus: boolean
  } | null>(null)

  /* ── Fetch kuis & soal ── */
  useEffect(() => {
    if (!kuisId) {
      setStage('error')
      setErrorMsg('ID ujian tidak ditemukan.')
      return
    }
    const load = async () => {
      try {
        const kuisSnap = await getDoc(doc(db, 'kuis', kuisId))
        if (!kuisSnap.exists()) {
          setStage('error')
          setErrorMsg('Ujian tidak ditemukan.')
          return
        }
        const kuisData = { id: kuisSnap.id, ...(kuisSnap.data() as Omit<Kuis, 'id'>) }
        setKuis(kuisData)

        const soalQuery = query(collection(db, 'kuis', kuisId, 'soal'))
        const soalSnap = await getDocs(soalQuery)
        const soalItems = soalSnap.docs.map(
          (d) => ({ ...(d.data() as Soal), id: d.id }) as Soal,
        )
        setSoalList(soalItems)

        // Check if there's a stored session
        const stored = sessionStorage.getItem(STORAGE_KEY_PREFIX + kuisId)
        if (stored) {
          try {
            const parsed = JSON.parse(stored)
            if (parsed.stage === 'exam' && parsed.nis) {
              setNis(parsed.nis)
              setNama(parsed.nama)
              setJawaban(parsed.jawaban || {})
              setCurrentIndex(parsed.currentIndex || 0)
              setStartTime(new Date(parsed.startTime))
              setEndTime(parsed.endTime)
              setStage('exam')
              return
            }
          } catch {
            // corrupt session, ignore
          }
        }

        // Go to NIS screen
        setStage('nis')
      } catch (err) {
        setStage('error')
        setErrorMsg('Gagal memuat data ujian. Periksa koneksi.')
      }
    }
    load()
  }, [kuisId])

  /* ── Handle NIS entry ── */
  async function handleNisSubmit(e: FormEvent) {
    e.preventDefault()
    if (!nis.trim() || !nama.trim()) return
    setLoginError('')

    try {
      // Verify NIS exists in siswa collection
      const siswaQuery = query(collection(db, 'siswa'), where('id', '==', nis.trim()))
      const snap = await getDocs(siswaQuery)
      if (snap.empty) {
        // Try nis field
        const nisQuery = query(collection(db, 'siswa'), where('nis', '==', nis.trim()))
        const snap2 = await getDocs(nisQuery)
        if (snap2.empty) {
          setLoginError('NIS tidak ditemukan. Periksa kembali.')
          return
        }
        const s = snap2.docs[0].data()
        if (s.nama?.toLowerCase() !== nama.trim().toLowerCase()) {
          setLoginError('Nama tidak sesuai dengan NIS.')
          return
        }
      } else {
        const s = snap.docs[0].data()
        if (s.nama?.toLowerCase() !== nama.trim().toLowerCase()) {
          setLoginError('Nama tidak sesuai dengan NIS.')
          return
        }
      }

      // Start exam
      const now = new Date()
      const durationMs = (kuis?.durasiMenit || 60) * 60 * 1000
      const end = now.getTime() + durationMs

      setStartTime(now)
      setEndTime(end)
      setJawaban({})
      setCurrentIndex(0)
      setStage('exam')

      // Save to sessionStorage for resume
      sessionStorage.setItem(
        STORAGE_KEY_PREFIX + kuisId,
        JSON.stringify({
          stage: 'exam',
          nis: nis.trim(),
          nama: nama.trim(),
          startTime: now.toISOString(),
          endTime: end,
          jawaban: {},
          currentIndex: 0,
        }),
      )
    } catch {
      setLoginError('Gagal memverifikasi data. Coba lagi.')
    }
  }

  /* ── Answer handlers ── */
  function handleAnswer(j: string) {
    const idx = String(currentIndex)
    setJawaban((prev) => ({
      ...prev,
      [idx]: { jawaban: j, status: 'dijawab' },
    }))
  }

  function toggleRagu() {
    const idx = String(currentIndex)
    setJawaban((prev) => {
      const cur = prev[idx]
      if (!cur?.status || cur.status === 'kosong') {
        return { ...prev, [idx]: { jawaban: '', status: 'ragu' } }
      }
      if (cur.status === 'ragu') {
        return cur.jawaban
          ? { ...prev, [idx]: { ...cur, status: 'dijawab' } }
          : { ...prev, [idx]: { ...cur, status: 'kosong' } }
      }
      return { ...prev, [idx]: { ...cur, status: 'ragu' } }
    })
  }

  /* ── Navigation ── */
  function goTo(index: number) {
    if (index >= 0 && index < soalList.length) {
      setCurrentIndex(index)
    }
  }

  // Save state to sessionStorage whenever jawaban changes
  useEffect(() => {
    if (stage !== 'exam' || !kuisId) return
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY_PREFIX + kuisId)
      if (stored) {
        const parsed = JSON.parse(stored)
        parsed.jawaban = jawaban
        parsed.currentIndex = currentIndex
        sessionStorage.setItem(STORAGE_KEY_PREFIX + kuisId, JSON.stringify(parsed))
      }
    } catch {
      // ignore
    }
  }, [jawaban, currentIndex, stage, kuisId])

  /* ── Submit ── */
  const handleSubmit = useCallback(async () => {
    if (!kuisId || !kuis || !nis) return

    const result = autoGrade(soalList, Object.fromEntries(
      Object.entries(jawaban).map(([k, v]) => [soalList[Number(k)]?.id, v]),
    ))

    try {
      await addDoc(collection(db, 'kuis', kuisId, 'attempt'), {
        siswaId: nis,
        siswaNama: nama,
        nis,
        jawaban: Object.fromEntries(
          Object.entries(jawaban).map(([k, v]) => [
            soalList[Number(k)]?.id,
            v,
          ]),
        ),
        skor: result.skorAkhir,
        totalSoal: soalList.length,
        terjawab: result.terjawab,
        waktuMulai: startTime?.toISOString(),
        waktuSelesai: new Date().toISOString(),
        status: 'selesai',
      })

      // Auto-create nilai entry for ujian mode with passing score
      if (kuis.mode === 'ujian' && kuis.passingSkor && result.skorAkhir >= kuis.passingSkor) {
        await addDoc(collection(db, 'nilai'), {
          siswaId: nis,
          siswaNama: nama,
          kelasId: kuis.kelasId,
          mapelId: kuis.mapel || '',
          semester: '1',
          tugas: result.skorAkhir,
          uts: 0,
          uas: 0,
          akhir: result.skorAkhir,
          grade:
            result.skorAkhir >= 85 ? 'A' : result.skorAkhir >= 70 ? 'B' : result.skorAkhir >= 55 ? 'C' : 'D',
          createdByUid: 'system-cbt',
          createdAt: Timestamp.now(),
        })
      }

      setGradeResult({
        skorAkhir: result.skorAkhir,
        totalBobot: result.totalBobot,
        terjawab: result.terjawab,
        totalSoal: soalList.length,
        lulus: kuis.passingSkor ? result.skorAkhir >= kuis.passingSkor : true,
      })
      setStage('results')

      // Clear session
      sessionStorage.removeItem(STORAGE_KEY_PREFIX + kuisId)
    } catch {
      setErrorMsg('Gagal menyimpan jawaban. Coba lagi.')
    }
  }, [kuisId, kuis, nis, nama, startTime, jawaban, soalList])

  const handleTimeUp = useCallback(() => {
    handleSubmit()
  }, [handleSubmit])

  /* ── Render stages ── */

  if (stage === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-slate-500">Memuat ujian...</p>
      </div>
    )
  }

  if (stage === 'error') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <p className="text-red-500 font-medium">{errorMsg}</p>
        <Link to="/siswa/kuis" className="text-brand-600 text-sm underline">
          Kembali ke Daftar Ujian
        </Link>
      </div>
    )
  }

  /* NIS Entry Screen */
  if (stage === 'nis') {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-sm bg-white dark:bg-zinc-800 rounded-2xl shadow-lg p-6">
          <h1 className="text-xl font-bold text-center mb-1">{kuis?.judul}</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 text-center mb-6">
            Masukkan data diri untuk memulai ujian
          </p>
          <form onSubmit={handleNisSubmit} className="space-y-4">
            <div>
              <label className="text-sm text-slate-600 dark:text-zinc-300">NIS</label>
              <input
                required
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
                placeholder="Masukkan NIS"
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
              className="w-full bg-brand-600 text-white py-2.5 rounded-lg font-medium hover:bg-brand-700"
            >
              Mulai Ujian
            </button>
          </form>
        </div>
      </div>
    )
  }

  /* Exam in progress */
  if (stage === 'exam' && kuis) {
    const currentJawaban = jawaban[String(currentIndex)]
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-900">
        {/* Top bar: timer + controls */}
        <div className="sticky top-0 bg-white dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 z-10">
          <div className="max-w-4xl mx-auto px-4 py-2 flex items-center justify-between">
            <div className="text-sm font-medium truncate max-w-[200px]">{kuis.judul}</div>
            <ExamTimer endTime={endTime} onTimeUp={handleTimeUp} />
            <button
              onClick={() => setSubmitConfirm(true)}
              className="bg-brand-600 text-white text-sm px-4 py-1.5 rounded-lg font-medium"
            >
              Kumpulkan
            </button>
          </div>
        </div>

        <div className="max-w-4xl mx-auto p-4 flex gap-6">
          {/* Main question area */}
          <div className="flex-1">
            <div className="bg-white dark:bg-zinc-800 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-zinc-700">
              <p className="text-sm text-slate-400 mb-1">
                Soal {currentIndex + 1} dari {soalList.length}
              </p>
              <h3 className="text-lg font-semibold mb-4">{soalList[currentIndex]?.pertanyaan}</h3>

              {soalList[currentIndex]?.tipe === 'pg' ? (
                <div className="space-y-2">
                  {(['A', 'B', 'C', 'D'] as const)
                    .filter((o) => soalList[currentIndex]?.[`opsi${o}` as 'opsiA'])
                    .map((opt) => (
                      <label
                        key={opt}
                        className={`block p-3 rounded-xl border cursor-pointer transition-colors ${
                          currentJawaban?.jawaban === opt
                            ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20 dark:border-brand-700'
                            : 'border-slate-200 dark:border-zinc-600 hover:border-slate-300 dark:hover:border-zinc-500'
                        }`}
                      >
                        <input
                          type="radio"
                          name="jawaban"
                          value={opt}
                          checked={currentJawaban?.jawaban === opt}
                          onChange={() => handleAnswer(opt)}
                          className="sr-only"
                        />
                        <span className="text-sm">
                          <span className="font-medium">{opt}.</span>{' '}
                          {soalList[currentIndex]?.[`opsi${opt}` as 'opsiA']}
                        </span>
                      </label>
                    ))}
                </div>
              ) : (
                <textarea
                  className="w-full border border-slate-200 dark:border-zinc-600 rounded-xl p-3 text-sm bg-transparent"
                  rows={5}
                  value={currentJawaban?.jawaban || ''}
                  onChange={(e) => handleAnswer(e.target.value)}
                  placeholder="Tulis jawaban essay di sini..."
                />
              )}

              {/* Action buttons */}
              <div className="flex items-center justify-between mt-6">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => goTo(currentIndex - 1)}
                    disabled={currentIndex === 0}
                    className="px-4 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-zinc-600 disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
                  >
                    ← Sebelumnya
                  </button>
                  <button
                    type="button"
                    onClick={() => goTo(currentIndex + 1)}
                    disabled={currentIndex >= soalList.length - 1}
                    className="px-4 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-zinc-600 disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors"
                  >
                    Selanjutnya →
                  </button>
                </div>
                <button
                  type="button"
                  onClick={toggleRagu}
                  className={`text-sm px-3 py-1.5 rounded-lg border ${
                    currentJawaban?.status === 'ragu'
                      ? 'bg-amber-100 border-amber-300 text-amber-700'
                      : 'border-slate-200 dark:border-zinc-600 text-slate-500 hover:bg-slate-50'
                  } transition-colors`}
                >
                  {currentJawaban?.status === 'ragu' ? '✓ Ragu-ragu' : '❓ Ragu-ragu'}
                </button>
              </div>
            </div>
          </div>

          {/* Sidebar: question palette */}
          <div className="w-48 shrink-0 hidden md:block">
            <div className="sticky top-20 bg-white dark:bg-zinc-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-zinc-700">
              <p className="text-xs text-slate-400 mb-2 text-center font-medium">
                Daftar Soal
              </p>
              <QuestionPalette
                total={soalList.length}
                currentIndex={currentIndex}
                jawaban={jawaban}
                onSelect={goTo}
              />
              <div className="flex flex-wrap gap-2 mt-3 text-xs text-slate-400">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-green-500 inline-block" /> Terjawab
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-amber-400 inline-block" /> Ragu
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-slate-200 inline-block" /> Belum
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Submit confirmation dialog */}
        {submitConfirm && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-zinc-800 rounded-2xl p-6 max-w-sm w-full shadow-xl">
              <h3 className="font-bold text-lg mb-2">Kumpulkan Jawaban?</h3>
              <p className="text-sm text-slate-500 dark:text-zinc-400 mb-1">
                Soal terjawab: {Object.values(jawaban).filter((j) => j.status === 'dijawab').length} /{' '}
                {soalList.length}
              </p>
              <p className="text-sm text-slate-500 dark:text-zinc-400 mb-4">
                Soal yang masih ragu/kosong tidak akan dinilai.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setSubmitConfirm(false)}
                  className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-zinc-600 text-sm"
                >
                  Lanjut Mengerjakan
                </button>
                <button
                  onClick={() => {
                    setSubmitConfirm(false)
                    handleSubmit()
                  }}
                  className="flex-1 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium"
                >
                  Kumpulkan
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  /* Results screen */
  if (stage === 'results' && gradeResult) {
    const showResults = kuis?.tampilkanHasil !== false

    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-md bg-white dark:bg-zinc-800 rounded-2xl shadow-lg p-8 text-center">
          {showResults ? (
            <>
              <div className="text-6xl mb-4">{gradeResult.lulus ? '🎉' : '😔'}</div>
              <h1 className="text-2xl font-bold mb-1">
                {gradeResult.lulus ? 'Selamat!' : 'Belum Berhasil'}
              </h1>
              <p className="text-slate-500 dark:text-zinc-400 mb-6">{kuis?.judul}</p>

              <div className="text-5xl font-bold text-brand-600 mb-2">
                {gradeResult.skorAkhir}
                <span className="text-lg text-slate-400 font-normal">/100</span>
              </div>
              {kuis?.passingSkor && (
                <p className="text-sm text-slate-500 mb-6">
                  Nilai lulus: {kuis.passingSkor} —{' '}
                  <span className={gradeResult.lulus ? 'text-green-600 font-medium' : 'text-red-500 font-medium'}>
                    {gradeResult.lulus ? 'LULUS' : 'TIDAK LULUS'}
                  </span>
                </p>
              )}

              <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
                <div className="bg-slate-50 dark:bg-zinc-700/50 rounded-lg p-3">
                  <p className="text-slate-400">Terjawab</p>
                  <p className="text-lg font-semibold">
                    {gradeResult.terjawab}/{gradeResult.totalSoal}
                  </p>
                </div>
                <div className="bg-slate-50 dark:bg-zinc-700/50 rounded-lg p-3">
                  <p className="text-slate-400">Nilai</p>
                  <p className="text-lg font-semibold">{gradeResult.skorAkhir}</p>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="text-6xl mb-4">✅</div>
              <h1 className="text-2xl font-bold mb-1">Jawaban Terkirim</h1>
              <p className="text-slate-500 dark:text-zinc-400 mb-6">
                Jawaban Anda telah berhasil dikumpulkan.
              </p>
            </>
          )}

          <Link
            to="/siswa/kuis"
            className="inline-block w-full py-2.5 rounded-lg bg-brand-600 text-white font-medium hover:bg-brand-700"
          >
            Kembali ke Daftar Ujian
          </Link>
        </div>
      </div>
    )
  }

  return null
}
