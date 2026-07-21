import { useEffect, useState, useRef, useCallback } from 'react'
import { collection, getDocs, doc, updateDoc, writeBatch, getDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { Users, Loader2, Plus, Key, RefreshCw, AlertCircle, CheckCircle, Copy, Eye, EyeOff, XCircle, PauseCircle, Play, Download } from 'lucide-react'
import * as XLSX from 'xlsx'

interface SiswaData {
  nis: string
  nama: string
  kelasId?: string
  kelasNama?: string
  authUid?: string
}

interface BatchProgress {
  status: 'idle' | 'running' | 'paused' | 'done'
  done: number
  total: number
  success: number
  failed: number
  current: string
  errors: string[]
  /** batchId unik untuk mengontrol stop/pause */
  batchId: number
}

function generatePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  let pwd = ''
  for (let i = 0; i < 8; i++) {
    pwd += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return pwd + '!'
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export default function SiswaManageAkunPage() {
  const [siswaList, setSiswaList] = useState<SiswaData[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [passwordMap, setPasswordMap] = useState<Record<string, string>>({})
  const [showPw, setShowPw] = useState<Record<string, boolean>>({})

  // Progres batch
  const [progress, setProgress] = useState<BatchProgress>({
    status: 'idle',
    done: 0,
    total: 0,
    success: 0,
    failed: 0,
    current: '',
    errors: [],
    batchId: 0,
  })

  // Ref untuk kontrol stop/pause
  const pausedRef = useRef(false)
  const stoppedRef = useRef(false)

  const API_KEY = import.meta.env.VITE_FIREBASE_API_KEY

  async function loadSiswa() {
    setLoading(true)
    try {
      const snap = await getDocs(collection(db, 'siswa'))
      const list = snap.docs.map((d) => ({ nis: d.id, ...d.data() } as SiswaData))
      list.sort((a, b) => (a.nama || '').localeCompare(b.nama || ''))
      setSiswaList(list)
    } catch {
      setMsg({ type: 'error', text: 'Gagal memuat data siswa' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSiswa()
  }, [])

  function exportToExcel() {
    const data = siswaList.map((s) => ({
      NIS: s.nis,
      Nama: s.nama,
      Kelas: s.kelasNama || s.kelasId || '-',
      'Email Login': `${s.nis}@ypm14.com`,
      Password: passwordMap[s.nis] || (s.authUid ? '(reset)' : '-'),
      'Status Akun': s.authUid ? 'Aktif' : 'Belum dibuat',
    }))

    const wb = XLSX.utils.book_new()

    // Sheet 1: daftar akun
    const ws = XLSX.utils.json_to_sheet(data)

    // Lebar kolom
    ws['!cols'] = [
      { wch: 10 },
      { wch: 30 },
      { wch: 15 },
      { wch: 22 },
      { wch: 16 },
      { wch: 14 },
    ]

    // Baris petunjuk di bawah header
    const petunjuk = [
      [],
      [],
      ['PETUNJUK LOGIN SISWA'],
      ['1. Buka https://simpatika14.web.app'],
      ['2. Klik "Masuk Siswa" atau buka /siswa/masuk'],
      ['3. Masukkan NIS (4 digit) dan Password dari kolom di atas'],
      ['4. Email login otomatis: {NIS}@ypm14.com'],
    ]
    XLSX.utils.sheet_add_aoa(ws, petunjuk, { origin: -1 })

    XLSX.utils.book_append_sheet(wb, ws, 'Akun Siswa')
    XLSX.writeFile(wb, `Data_Akun_Siswa_${new Date().toISOString().split('T')[0]}.xlsx`)
  }

  // ---- Single account creation ----

  async function createAccount(nis: string, nama: string) {
    setProcessing(nis)
    setMsg(null)
    const password = generatePassword()

    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: `${nis}@ypm14.com`,
            password,
            returnSecureToken: true,
          }),
        },
      )

      const data = await res.json()

      if (!res.ok) {
        const errMsg = data.error?.message || 'Gagal membuat akun'
        if (errMsg.includes('EMAIL_EXISTS')) {
          setMsg({ type: 'error', text: `Siswa ${nis} (${nama}) sudah memiliki akun` })
        } else {
          setMsg({ type: 'error', text: `${errMsg} — ${nis}` })
        }
        setProcessing(null)
        return
      }

      const uid: string = data.localId

      await updateDoc(doc(db, 'siswa', nis), { authUid: uid })
      await updateDoc(doc(db, 'users', uid), {
        uid,
        email: `${nis}@ypm14.com`,
        nama,
        role: 'SISWA',
        nis,
      }).catch(async () => {
        const batch = writeBatch(db)
        batch.set(doc(db, 'users', uid), {
          uid,
          email: `${nis}@ypm14.com`,
          nama,
          role: 'SISWA',
          nis,
          createdAt: new Date().toISOString(),
        })
        await batch.commit()
      })

      setPasswordMap((prev) => ({ ...prev, [nis]: password }))
      setMsg({ type: 'success', text: `Akun ${nis} (${nama}) berhasil dibuat!` })
      loadSiswa()
    } catch {
      setMsg({ type: 'error', text: `Gagal membuat akun ${nis}` })
    } finally {
      setProcessing(null)
    }
  }

  // ---- Batch account creation ----

  const pauseBatch = useCallback(() => {
    pausedRef.current = true
    setProgress((p) => ({ ...p, status: 'paused' }))
  }, [])

  const resumeBatch = useCallback(() => {
    pausedRef.current = false
    setProgress((p) => ({ ...p, status: 'running' }))
  }, [])

  const stopBatch = useCallback(() => {
    stoppedRef.current = true
    pausedRef.current = false
    setProgress((p) => ({ ...p, status: 'paused' }))
  }, [])

  async function createAllAccounts() {
    const withoutAccount = siswaList.filter((s) => !s.authUid)
    if (withoutAccount.length === 0) {
      setMsg({ type: 'success', text: 'Semua siswa sudah memiliki akun' })
      return
    }

    if (!confirm(`Buat akun untuk ${withoutAccount.length} siswa sekaligus?`)) return

    // Reset control flags
    stoppedRef.current = false
    pausedRef.current = false

    const batchId = Date.now()
    let success = 0
    let failed = 0
    const errors: string[] = []

    setProgress({
      status: 'running',
      done: 0,
      total: withoutAccount.length,
      success: 0,
      failed: 0,
      current: 'Memulai...',
      errors: [],
      batchId,
    })
    setMsg(null)
    setPasswordMap({})

    for (let i = 0; i < withoutAccount.length; i++) {
      const siswa = withoutAccount[i]

      // Cek stop
      if (stoppedRef.current) break

      // Handle pause — loop tunggu sampai resume
      while (pausedRef.current && !stoppedRef.current) {
        await delay(500)
      }
      if (stoppedRef.current) break

      // Update progres
      setProgress({
        status: 'running',
        done: i,
        total: withoutAccount.length,
        success,
        failed,
        current: `${siswa.nis} — ${siswa.nama}`,
        errors,
        batchId,
      })

      // Coba buat akun dengan retry untuk rate limit
      let created = false
      let lastError = ''
      const password = generatePassword()

      for (let attempt = 0; attempt < 3; attempt++) {
        if (stoppedRef.current) break
        while (pausedRef.current && !stoppedRef.current) await delay(500)
        if (stoppedRef.current) break

        if (attempt > 0) {
          // Rate limited — tunggu makin lama tiap percobaan
          const waitSec = 10 * attempt // 10s, 20s
          setProgress((p) => ({
            ...p,
            current: `${siswa.nis} — ${siswa.nama} (rate limit, tunggu ${waitSec}dtk...)`,
          }))
          await delay(waitSec * 1000)
        }

        try {
          const res = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: `${siswa.nis}@ypm14.com`,
                password,
                returnSecureToken: true,
              }),
            },
          )

          const data = await res.json()
          if (!res.ok) {
            const em = data.error?.message || 'Unknown error'
            lastError = em

            // TOO_MANY_ATTEMPTS — retry
            if (em.includes('TOO_MANY_ATTEMPTS_TRY_LATER')) {
              continue
            }
            // ERROR_EXISTS — skip, bukan error
            if (em.includes('EMAIL_EXISTS')) {
              // Akun sudah ada, catat authUid dari lookup
              // sayangnya kita ga bisa dapet uid dari sini
              created = true
              success++
              break
            }
            // Error lain — skip
            lastError = em
            break
          }

          // Sukses!
          const uid: string = data.localId
          await updateDoc(doc(db, 'siswa', siswa.nis), { authUid: uid })

          const userRef = doc(db, 'users', uid)
          const userSnap = await getDoc(userRef)
          if (!userSnap.exists()) {
            const batch = writeBatch(db)
            batch.set(userRef, {
              uid,
              email: `${siswa.nis}@ypm14.com`,
              nama: siswa.nama,
              role: 'SISWA',
              nis: siswa.nis,
              createdAt: new Date().toISOString(),
            })
            await batch.commit()
          }

          setPasswordMap((prev) => ({ ...prev, [siswa.nis]: password }))
          created = true
          success++
          break
        } catch (err) {
          lastError = err instanceof Error ? err.message : 'Unknown error'
          // Network error? retry
          continue
        }
      }

      if (!created) {
        failed++
        errors.push(`${siswa.nis}: ${lastError}`)
      }

      // Jeda 2dtk antar request (amankan rate limit)
      await delay(2000)
    }

    // Final
    setProgress({
      status: 'done',
      done: withoutAccount.length,
      total: withoutAccount.length,
      success,
      failed,
      current: 'Selesai',
      errors,
      batchId,
    })
    setMsg({
      type: failed === 0 ? 'success' : failed > success ? 'error' : 'success',
      text: `${success} akun berhasil dibuat. ${failed > 0 ? `${failed} gagal.` : 'Semua berhasil!'}`,
    })
    loadSiswa()
  }

  // ---- Reset password ----

  async function resetPassword(nis: string) {
    if (!confirm(`Reset password untuk siswa ${nis}?`)) return
    setProcessing(nis)
    setMsg(null)
    const password = generatePassword()

    try {
      const siswaSnap = await getDoc(doc(db, 'siswa', nis))
      if (!siswaSnap.exists()) throw new Error('Siswa tidak ditemukan')
      const authUid = siswaSnap.data().authUid

      if (!authUid) {
        setMsg({ type: 'error', text: `${nis} belum memiliki akun. Buat akun dulu.` })
        setProcessing(null)
        return
      }

      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requestType: 'PASSWORD_RESET',
            email: `${nis}@ypm14.com`,
          }),
        },
      )

      const data = await res.json()
      if (!res.ok) throw new Error(data.error?.message || 'Gagal reset')

      setPasswordMap((prev) => ({ ...prev, [nis]: 'Link reset dikirim ke email' }))
      setMsg({ type: 'success', text: `Link reset password telah dikirim ke ${nis}@ypm14.com` })
    } catch {
      setMsg({ type: 'error', text: `Gagal reset password ${nis}` })
    } finally {
      setProcessing(null)
    }
  }

  const withAccount = siswaList.filter((s) => s.authUid)
  const withoutAccount = siswaList.filter((s) => !s.authUid)

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 lg:p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] flex items-center gap-2">
            <Users size={24} />
            Kelola Akun Siswa
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {siswaList.length} siswa — {withAccount.length} sudah punya akun — {withoutAccount.length} belum
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadSiswa}
            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
          <button
            onClick={exportToExcel}
            disabled={siswaList.length === 0}
            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm text-emerald-600 hover:bg-emerald-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download size={16} />
            Export Excel
          </button>
          {progress.status === 'running' ? (
            <div className="flex items-center gap-2">
              <button
                onClick={pauseBatch}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium"
              >
                <PauseCircle size={16} />
                Jeda
              </button>
              <button
                onClick={stopBatch}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-medium"
              >
                <XCircle size={16} />
                Hentikan
              </button>
            </div>
          ) : progress.status === 'paused' ? (
            <div className="flex items-center gap-2">
              <button
                onClick={resumeBatch}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium"
              >
                <Play size={16} />
                Lanjutkan
              </button>
              <button
                onClick={stopBatch}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-medium"
              >
                <XCircle size={16} />
                Hentikan
              </button>
            </div>
          ) : (
            <button
              onClick={createAllAccounts}
              disabled={withoutAccount.length === 0 || progress.status !== 'idle'}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] disabled:bg-[#166534]/50 text-white text-sm font-medium disabled:cursor-not-allowed"
            >
              {progress.status !== 'idle' ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Buat Semua Akun ({withoutAccount.length})
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {progress.status !== 'idle' && (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              {progress.status === 'running' && <Loader2 size={16} className="animate-spin text-[#166534]" />}
              {progress.status === 'paused' && <PauseCircle size={16} className="text-amber-500" />}
              {progress.status === 'done' && <CheckCircle size={16} className="text-emerald-600" />}
              <span className="font-semibold text-[#0F172A] text-sm">
                {progress.status === 'done'
                  ? 'Selesai'
                  : progress.status === 'paused'
                    ? 'Dijeda'
                    : 'Memproses...'}
              </span>
            </div>
            <span className="text-sm text-slate-500 tabular-nums">
              {progress.done} / {progress.total}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                progress.failed > 0
                  ? 'bg-amber-500'
                  : 'bg-[#166534]'
              }`}
              style={{
                width: `${progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0}%`,
              }}
            />
          </div>

          {/* Detail */}
          <div className="flex items-center justify-between mt-2 text-xs text-slate-500">
            <span className="truncate max-w-[60%]">
              {progress.current && <span className="font-mono text-slate-600">{progress.current}</span>}
            </span>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-emerald-600 font-medium">✓ {progress.success}</span>
              {progress.failed > 0 && <span className="text-red-500 font-medium">✗ {progress.failed}</span>}
              <span className="text-slate-400">| {progress.total}</span>
            </div>
          </div>

          {/* Error detail */}
          {progress.errors.length > 0 && (
            <details className="mt-3">
              <summary className="text-xs text-red-500 cursor-pointer hover:text-red-600">
                {progress.errors.length} error — klik untuk detail
              </summary>
              <div className="mt-2 max-h-32 overflow-y-auto space-y-1">
                {progress.errors.map((e, i) => (
                  <div key={i} className="text-xs text-red-600 bg-red-50 rounded px-2 py-1 font-mono">
                    {e}
                  </div>
                ))}
              </div>
            </details>
          )}

          {/* Password display saat batch selesai */}
          {progress.status === 'done' && Object.keys(passwordMap).length > 0 && (
            <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-3">
              <h3 className="font-semibold text-amber-800 text-xs mb-2">
                Password Baru ({Object.keys(passwordMap).length} akun)
              </h3>
              <div className="max-h-40 overflow-y-auto space-y-1.5">
                {Object.entries(passwordMap).map(([nis, pw]) => (
                  <div key={nis} className="flex items-center justify-between bg-white rounded-lg px-3 py-1.5 border border-amber-100">
                    <span className="text-xs font-medium text-amber-900">{nis}:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono bg-amber-50 px-2 py-0.5 rounded">
                        {showPw[nis] ? pw : '••••••••'}
                      </span>
                      <button
                        onClick={() => setShowPw((prev) => ({ ...prev, [nis]: !prev[nis] }))}
                        className="text-slate-400 hover:text-slate-600"
                      >
                        {showPw[nis] ? <EyeOff size={12} /> : <Eye size={12} />}
                      </button>
                      <button
                        onClick={() => navigator.clipboard.writeText(pw)}
                        className="text-slate-400 hover:text-slate-600"
                        title="Salin password"
                      >
                        <Copy size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Messages */}
      {msg && progress.status !== 'running' && (
        <div className={`flex items-start gap-2.5 p-4 rounded-xl text-sm ${
          msg.type === 'success'
            ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
            : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          {msg.type === 'success' ? <CheckCircle size={16} className="shrink-0 mt-0.5" /> : <AlertCircle size={16} className="shrink-0 mt-0.5" />}
          <span>{msg.text}</span>
          {passwordMap && Object.keys(passwordMap).length > 0 && (
            <button onClick={() => setMsg(null)} className="ml-auto text-xs underline">Tutup</button>
          )}
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={24} className="animate-spin text-slate-400" />
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-slate-50">
                <th className="text-left px-5 py-3 font-medium text-slate-500">NIS</th>
                <th className="text-left px-5 py-3 font-medium text-slate-500">Nama</th>
                <th className="text-left px-5 py-3 font-medium text-slate-500">Kelas</th>
                <th className="text-left px-5 py-3 font-medium text-slate-500">Status</th>
                <th className="text-right px-5 py-3 font-medium text-slate-500">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {siswaList.map((siswa) => {
                const hasAccount = !!siswa.authUid
                return (
                  <tr key={siswa.nis} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-slate-700">{siswa.nis}</td>
                    <td className="px-5 py-3 font-medium text-slate-700">{siswa.nama}</td>
                    <td className="px-5 py-3 text-slate-500">{siswa.kelasNama || siswa.kelasId || '-'}</td>
                    <td className="px-5 py-3">
                      {hasAccount ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200">
                          <CheckCircle size={12} /> Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500 border border-slate-200">
                          Belum dibuat
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {hasAccount ? (
                        <button
                          onClick={() => resetPassword(siswa.nis)}
                          disabled={processing === siswa.nis}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {processing === siswa.nis ? <Loader2 size={12} className="animate-spin" /> : <Key size={12} />}
                          Reset PW
                        </button>
                      ) : (
                        <button
                          onClick={() => createAccount(siswa.nis, siswa.nama)}
                          disabled={processing === siswa.nis || progress.status === 'running'}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#166534] text-white text-xs hover:bg-[#14532D] disabled:opacity-50"
                        >
                          {processing === siswa.nis ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                          Buat Akun
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}

              {siswaList.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-400">
                    Belum ada data siswa. Import data siswa dulu.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
