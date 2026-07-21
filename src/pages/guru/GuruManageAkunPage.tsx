import { useEffect, useState, useRef } from 'react'
import { collection, getDocs, doc, updateDoc, setDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import {
  Users,
  Loader2,
  Plus,
  Key,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Copy,
  Eye,
  EyeOff,
  XCircle,
  PauseCircle,
  Play,
  Download,
} from 'lucide-react'
import * as XLSX from 'xlsx'

interface GuruData {
  id: string
  nama: string
  email?: string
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

/** Buat slug pendek dari nama guru: 'kromdhoni' dari 'Akhmad Kamaluddin Romdhoni, S.S.T.' */
function createEmailSlug(nama: string): string {
  const parts = nama.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'guru'

  // Huruf pertama nama depan (lowercase)
  const firstInitial = parts[0][0].toLowerCase()

  // Cari kata terakhir yang bukan gelar/singkatan (ABBREV., S.T., M.Kom, dll)
  let lastName = ''
  for (let i = parts.length - 1; i >= 0; i--) {
    const raw = parts[i]
    // Skip jika semuanya huruf kapital + titik (gelar)
    const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
    if (cleaned.length >= 3 && !/^[A-Z.]+$/.test(raw.replace(/[a-z]/g, ''))) {
      lastName = cleaned
      break
    }
  }
  if (!lastName) {
    lastName = parts[parts.length - 1].replace(/[^a-z0-9]/gi, '').toLowerCase() || 'guru'
  }

  return `${firstInitial}${lastName}`
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Buat email login guru: slug pendek @guru.ypm, contoh: kromdhoni@guru.ypm */
function getGuruEmail(guru: GuruData, usedEmails?: Set<string>): string {
  const slug = createEmailSlug(guru.nama)
  let email = `${slug}@guru.ypm`

  // Hindari duplikat slug — tambah angka jika perlu
  if (usedEmails) {
    let counter = 2
    const base = slug
    while (usedEmails.has(email)) {
      email = `${base}${counter}@guru.ypm`
      counter++
    }
    usedEmails.add(email)
  }

  return email
}

const API_KEY = import.meta.env.VITE_FIREBASE_API_KEY

export default function GuruManageAkunPage() {
  const [guruList, setGuruList] = useState<GuruData[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [passwordMap, setPasswordMap] = useState<Record<string, string>>({})
  const [showPw, setShowPw] = useState<Record<string, boolean>>({})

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

  const pausedRef = useRef(false)
  const stoppedRef = useRef(false)

  async function loadGuru() {
    setLoading(true)
    try {
      const snap = await getDocs(collection(db, 'guru'))
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as GuruData))
      list.sort((a, b) => (a.nama || '').localeCompare(b.nama || ''))
      setGuruList(list)
    } catch {
      setMsg({ type: 'error', text: 'Gagal memuat data guru' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadGuru()
  }, [])

  function exportToExcel() {
    const data = guruList.map((g) => ({
      Nama: g.nama,
      'Email Login': getGuruEmail(g),
      Password: passwordMap[g.nama] || (g.authUid ? '(reset)' : '-'),
      'Status Akun': g.authUid ? 'Aktif' : 'Belum dibuat',
    }))

    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet(data)

    ws['!cols'] = [
      { wch: 35 },
      { wch: 30 },
      { wch: 16 },
      { wch: 14 },
    ]

    // Baris petunjuk
    const petunjuk = [
      [],
      [],
      ['PETUNJUK LOGIN GURU'],
      ['1. Buka https://simpatika14.web.app'],
      ['2. Login dengan Email dan Password dari kolom di atas'],
      ['3. Jika lupa password, hubungi admin untuk reset'],
    ]
    XLSX.utils.sheet_add_aoa(ws, petunjuk, { origin: -1 })

    XLSX.utils.book_append_sheet(wb, ws, 'Akun Guru')
    XLSX.writeFile(wb, `Data_Akun_Guru_${new Date().toISOString().split('T')[0]}.xlsx`)
  }

  // ---- Single account creation ----
  async function createAccount(guruId: string) {
    const guru = guruList.find((g) => g.id === guruId)
    if (!guru) return

    setProcessing(guruId)
    setMsg(null)

    try {
      const email = getGuruEmail(guru)
      const password = generatePassword()

      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            returnSecureToken: true,
          }),
        },
      )

      const data = await res.json()
      if (!res.ok) throw new Error(data.error?.message || 'Gagal buat akun')

      const uid = data.localId

      // Simpan authUid ke guru/{id}
      await updateDoc(doc(db, 'guru', guruId), { authUid: uid })

      // Simpan role GURU ke users/{uid}
      await setDoc(doc(db, 'users', uid), {
        role: 'GURU',
        nama: guru.nama,
        email: email,
        createdAt: new Date().toISOString(),
      })

      setPasswordMap((prev) => ({ ...prev, [guru.nama]: password }))
      setMsg({ type: 'success', text: `Akun ${guru.nama} berhasil dibuat — Email: ${email}` })
      setGuruList((prev) =>
        prev.map((g) => (g.id === guruId ? { ...g, authUid: uid } : g)),
      )
    } catch (e: any) {
      setMsg({ type: 'error', text: `Gagal: ${e.message || 'Error'}` })
    } finally {
      setProcessing(null)
    }
  }

  // ---- Batch creation ----
  async function createAllAccounts() {
    const without = guruList.filter((g) => !g.authUid)
    if (without.length === 0) return

    const batchId = Date.now()
    stoppedRef.current = false
    pausedRef.current = false

    const usedEmails = new Set<string>()

    setProgress({
      status: 'running',
      done: 0,
      total: without.length,
      success: 0,
      failed: 0,
      current: '',
      errors: [],
      batchId,
    })

    for (let i = 0; i < without.length; i++) {
      if (stoppedRef.current || progress.batchId !== batchId) break

      while (pausedRef.current && !stoppedRef.current) {
        await delay(500)
      }
      if (stoppedRef.current || progress.batchId !== batchId) break

      const guru = without[i]

      setProgress((prev) => ({
        ...prev,
        current: `${guru.nama} (${i + 1}/${without.length})`,
      }))

      let retries = 0
      const maxRetries = 3
      let success = false

      while (retries <= maxRetries && !success) {
        try {
          const email = getGuruEmail(guru, usedEmails)
          const password = generatePassword()

          const res = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email,
                password,
                returnSecureToken: true,
              }),
            },
          )

          const data = await res.json()

          if (!res.ok) {
            const errMsg = data.error?.message || ''
            if (errMsg.includes('TOO_MANY_ATTEMPTS')) {
              retries++
              if (retries <= maxRetries) {
                const waitSec = retries === 1 ? 10 : retries === 2 ? 20 : 30
                setProgress((prev) => ({
                  ...prev,
                  current: `${guru.nama} — rate limit, tunggu ${waitSec}d (percobaan ${retries}/${maxRetries})`,
                }))
                await delay(waitSec * 1000)
                continue
              }
            }
            throw new Error(errMsg || 'Gagal')
          }

          const uid = data.localId
          await updateDoc(doc(db, 'guru', guru.id), { authUid: uid })
          await setDoc(doc(db, 'users', uid), {
            role: 'GURU',
            nama: guru.nama,
            email: email,
            createdAt: new Date().toISOString(),
          })

          setPasswordMap((prev) => ({ ...prev, [guru.nama]: password }))
          setGuruList((prev) =>
            prev.map((g) => (g.id === guru.id ? { ...g, authUid: uid } : g)),
          )

          success = true
        } catch (e: any) {
          retries++
          if (retries > maxRetries) {
            setProgress((prev) => ({
              ...prev,
              failed: prev.failed + 1,
              errors: [...prev.errors, `${guru.nama}: ${e.message || 'Error'}`],
            }))
          } else {
            await delay(2000)
          }
        }
      }

      if (success) {
        setProgress((prev) => ({ ...prev, success: prev.success + 1 }))
      }

      setProgress((prev) => ({ ...prev, done: prev.done + 1 }))

      // Delay antar akun
      if (i < without.length - 1) {
        await delay(1500)
      }
    }

    setProgress((prev) => ({
      ...prev,
      status: stoppedRef.current ? 'idle' : 'done',
      current: '',
    }))
  }

  function pauseBatch() {
    pausedRef.current = true
    setProgress((prev) => ({ ...prev, status: 'paused' }))
  }

  function resumeBatch() {
    pausedRef.current = false
    setProgress((prev) => ({ ...prev, status: 'running' }))
  }

  function stopBatch() {
    stoppedRef.current = true
    pausedRef.current = false
  }

  // ---- Reset password ----
  async function resetPassword(guruId: string) {
    const guru = guruList.find((g) => g.id === guruId)
    if (!guru || !guru.authUid) return

    setProcessing(guruId)
    setMsg(null)

    try {
      const email = getGuruEmail(guru)

      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requestType: 'PASSWORD_RESET',
            email,
          }),
        },
      )

      const data = await res.json()
      if (!res.ok) throw new Error(data.error?.message || 'Gagal reset')

      setMsg({ type: 'success', text: `Link reset password telah dikirim ke ${email}` })
    } catch {
      setMsg({ type: 'error', text: `Gagal reset password ${guru.nama}` })
    } finally {
      setProcessing(null)
    }
  }

  const withAccount = guruList.filter((g) => g.authUid)
  const withoutAccount = guruList.filter((g) => !g.authUid)

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 lg:p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] flex items-center gap-2">
            <Users size={24} />
            Kelola Akun Guru
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {guruList.length} guru — {withAccount.length} sudah punya akun — {withoutAccount.length} belum
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadGuru}
            className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[#E5E7EB] text-sm text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
          <button
            onClick={exportToExcel}
            disabled={guruList.length === 0}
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

          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                progress.failed > 0 ? 'bg-amber-500' : 'bg-[#166534]'
              }`}
              style={{
                width: `${progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0}%`,
              }}
            />
          </div>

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

          {progress.status === 'done' && Object.keys(passwordMap).length > 0 && (
            <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-3">
              <h3 className="font-semibold text-amber-800 text-xs mb-2">
                Password Baru ({Object.keys(passwordMap).length} akun)
              </h3>
              <div className="max-h-40 overflow-y-auto space-y-1.5">
                {Object.entries(passwordMap).map(([nama, pw]) => (
                  <div key={nama} className="flex items-center justify-between bg-white rounded-lg px-3 py-1.5 border border-amber-100">
                    <span className="text-xs font-medium text-amber-900">{nama}:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono bg-amber-50 px-2 py-0.5 rounded">
                        {showPw[nama] ? pw : '••••••••'}
                      </span>
                      <button
                        onClick={() => setShowPw((prev) => ({ ...prev, [nama]: !prev[nama] }))}
                        className="text-slate-400 hover:text-slate-600"
                      >
                        {showPw[nama] ? <EyeOff size={12} /> : <Eye size={12} />}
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
        <div
          className={`flex items-start gap-2.5 p-4 rounded-xl text-sm ${
            msg.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
              : 'bg-red-50 border border-red-200 text-red-700'
          }`}
        >
          {msg.type === 'success' ? (
            <CheckCircle size={16} className="shrink-0 mt-0.5" />
          ) : (
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
          )}
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="ml-auto text-xs underline">
            Tutup
          </button>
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
                <th className="text-left px-5 py-3 font-medium text-slate-500">Nama</th>
                <th className="text-left px-5 py-3 font-medium text-slate-500">Email Login</th>
                <th className="text-left px-5 py-3 font-medium text-slate-500">Status</th>
                <th className="text-right px-5 py-3 font-medium text-slate-500">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {guruList.map((guru) => {
                const hasAccount = !!guru.authUid
                const email = getGuruEmail(guru)
                return (
                  <tr key={guru.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-700">{guru.nama}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">{email}</td>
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
                          onClick={() => resetPassword(guru.id)}
                          disabled={processing === guru.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {processing === guru.id ? <Loader2 size={12} className="animate-spin" /> : <Key size={12} />}
                          Reset PW
                        </button>
                      ) : (
                        <button
                          onClick={() => createAccount(guru.id)}
                          disabled={processing === guru.id || progress.status === 'running'}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#166534] text-white text-xs hover:bg-[#14532D] disabled:opacity-50"
                        >
                          {processing === guru.id ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                          Buat Akun
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}

              {guruList.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-slate-400">
                    Belum ada data guru. Tambah data guru dulu.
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
