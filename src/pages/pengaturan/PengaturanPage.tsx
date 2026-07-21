import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { signOut } from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'
import { useTheme, type ThemePref } from '../../lib/useTheme'
import { enablePushNotifications } from '../../lib/messaging'
import { getCurrentTahunAjaran, getTahunAjaranOptions } from '../../lib/tahunAjaran'
import { getCurrentSemester, getSemesterLabel, getSemesterOptions, getSemesterSelectOptions } from '../../lib/semester'
import { Bell, LogOut, Save, Building2 } from 'lucide-react'

const THEME_OPTIONS: { value: ThemePref; labelKey: string }[] = [
  { value: 'light', labelKey: 'Terang' },
  { value: 'dark', labelKey: 'Gelap' },
  { value: 'system', labelKey: 'Sistem' },
]

const LANG_OPTIONS = [
  { value: 'id', label: 'Bahasa Indonesia' },
  { value: 'en', label: 'English' },
  { value: 'jv', label: 'Basa Jawa' },
]

// Default data sekolah
const DEFAULT_SEKOLAH = {
  nama: 'SMK YPM 14 Sumobito',
  alamat: 'Sumobito, Jombang',
  npsn: '',
  akreditasi: '',
  kepalaSekolah: '',
  telepon: '',
  email: 'admin@ypm14.com',
  website: '',
  visi: '',
  misi: '',
}

export default function PengaturanPage() {
  const { theme, setTheme } = useTheme()
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const [pushStatus, setPushStatus] = useState<string | null>(null)

  // Tahun Ajaran
  const TAHUN_OPTIONS = getTahunAjaranOptions()
  const [globalTahun, setGlobalTahun] = useState('')
  const [savingTa, setSavingTa] = useState(false)
  const [taMsg, setTaMsg] = useState('')

  // Semester
  const SEMESTER_OPTIONS = getSemesterSelectOptions()
  const [globalSemester, setGlobalSemester] = useState('ganjil')
  const [savingSemester, setSavingSemester] = useState(false)
  const [semesterMsg, setSemesterMsg] = useState('')

  // Load global semester dari Firestore
  useEffect(() => {
    getDoc(doc(db, 'pengaturan', 'semester'))
      .then((snap) => {
        if (snap.exists()) {
          setGlobalSemester(snap.data().value)
        } else {
          setGlobalSemester(getCurrentSemester())
        }
      })
      .catch(() => setGlobalSemester(getCurrentSemester()))
  }, [])

  // Load global tahun ajaran dari Firestore
  useEffect(() => {
    getDoc(doc(db, 'pengaturan', 'tahunAjaran'))
      .then((snap) => {
        if (snap.exists()) {
          setGlobalTahun(snap.data().value)
        } else {
          setGlobalTahun(getCurrentTahunAjaran())
        }
      })
      .catch(() => setGlobalTahun(getCurrentTahunAjaran()))
  }, [])

  async function handleSaveTahun() {
    setSavingTa(true)
    setTaMsg('')
    try {
      await setDoc(doc(db, 'pengaturan', 'tahunAjaran'), { value: globalTahun })
      setTaMsg('✅ Tahun ajaran berhasil disimpan.')
    } catch {
      setTaMsg('❌ Gagal menyimpan. Coba lagi.')
    } finally {
      setSavingTa(false)
      setTimeout(() => setTaMsg(''), 3000)
    }
  }

  async function handleSaveSemester() {
    setSavingSemester(true)
    setSemesterMsg('')
    try {
      await setDoc(doc(db, 'pengaturan', 'semester'), { value: globalSemester })
      setSemesterMsg('✅ Semester berhasil disimpan.')
    } catch {
      setSemesterMsg('❌ Gagal menyimpan. Coba lagi.')
    } finally {
      setSavingSemester(false)
      setTimeout(() => setSemesterMsg(''), 3000)
    }
  }

  // Data Sekolah
  const [sekolahForm, setSekolahForm] = useState({ ...DEFAULT_SEKOLAH })
  const [savingSekolah, setSavingSekolah] = useState(false)
  const [sekolahMsg, setSekolahMsg] = useState('')

  useEffect(() => {
    getDoc(doc(db, 'pengaturan', 'sekolah'))
      .then((snap) => {
        if (snap.exists()) {
          setSekolahForm({ ...DEFAULT_SEKOLAH, ...snap.data() })
        }
      })
      .catch(() => {})
  }, [])

  async function handleSaveSekolah() {
    setSavingSekolah(true)
    setSekolahMsg('')
    try {
      await setDoc(doc(db, 'pengaturan', 'sekolah'), sekolahForm)
      setSekolahMsg('✅ Data sekolah berhasil disimpan.')
    } catch {
      setSekolahMsg('❌ Gagal menyimpan. Coba lagi.')
    } finally {
      setSavingSekolah(false)
      setTimeout(() => setSekolahMsg(''), 3000)
    }
  }

  function updateSekolah(field: string, value: string) {
    setSekolahForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleEnablePush() {
    if (!user) return
    const result = await enablePushNotifications(user.uid)
    const messages: Record<string, string> = {
      granted: '✅ Notifikasi push aktif.',
      denied: '❌ Izin notifikasi ditolak.',
      unsupported: '⚠️ Browser tidak mendukung notifikasi push.',
      'no-vapid-key': '⚠️ Belum dikonfigurasi (VAPID key belum diisi).',
    }
    setPushStatus(messages[result])
  }

  function changeLang(lang: string) {
    localStorage.setItem('simpatik14-lang', lang)
    window.location.reload()
  }

  async function handleLogout() {
    if (confirm('Keluar dari akun?')) {
      await signOut(auth)
      navigate('/login')
    }
  }

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-display font-bold mb-6">Pengaturan</h1>

      {/* Akun */}
      <section className="mb-6">
        <h2 className="font-medium text-sm text-slate-500 dark:text-zinc-400 mb-2">Akun</h2>
        <div className="bg-white dark:bg-zinc-800 rounded-lg p-3 border border-slate-200 dark:border-zinc-700">
          <p className="font-medium">{user?.nama}</p>
          <p className="text-sm text-slate-500 dark:text-zinc-400">{user?.email}</p>
          <p className="text-xs text-slate-400 mt-1">{user?.role}</p>
        </div>
      </section>

      {/* Semester Aktif */}
      <section className="mb-6">
        <h2 className="font-medium text-sm text-slate-500 dark:text-zinc-400 mb-1">Semester Aktif</h2>
        <p className="text-xs text-slate-400 mb-2">
          Semester global yang digunakan sebagai default di seluruh modul.
        </p>
        <div className="flex gap-2">
          <select
            value={globalSemester}
            onChange={(e) => setGlobalSemester(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
          >
            {SEMESTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <button
            onClick={handleSaveSemester}
            disabled={savingSemester}
            className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-1.5 disabled:opacity-60"
          >
            <Save size={14} />
            {savingSemester ? '...' : 'Simpan'}
          </button>
        </div>
        {semesterMsg && <p className="text-xs mt-1">{semesterMsg}</p>}
      </section>

      {/* Tahun Ajaran */}
      <section className="mb-6">
        <h2 className="font-medium text-sm text-slate-500 dark:text-zinc-400 mb-1">Tahun Ajaran Aktif</h2>
        <p className="text-xs text-slate-400 mb-2">
          Tahun ajaran global yang digunakan sebagai default di seluruh modul. Kelas juga bisa di-override per kelas.
        </p>
        <div className="flex gap-2">
          <select
            value={globalTahun}
            onChange={(e) => setGlobalTahun(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
          >
            {TAHUN_OPTIONS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <button
            onClick={handleSaveTahun}
            disabled={savingTa}
            className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-1.5 disabled:opacity-60"
          >
            <Save size={14} />
            {savingTa ? '...' : 'Simpan'}
          </button>
        </div>
        {taMsg && <p className="text-xs mt-1">{taMsg}</p>}
      </section>

      {/* Data Sekolah */}
      <section className="mb-6">
        <h2 className="font-medium text-sm text-slate-500 dark:text-zinc-400 mb-1">
          <Building2 size={14} className="inline mr-1" />
          Data Sekolah
        </h2>
        <p className="text-xs text-slate-400 mb-3">
          Edit data sekolah yang ditampilkan di dashboard.
        </p>
        <div className="bg-white dark:bg-zinc-800 rounded-lg border border-slate-200 dark:border-zinc-700 p-4 space-y-3">
          {[
            { label: 'Nama Sekolah', field: 'nama' },
            { label: 'Alamat', field: 'alamat' },
            { label: 'NPSN', field: 'npsn' },
            { label: 'Akreditasi', field: 'akreditasi' },
            { label: 'Kepala Sekolah', field: 'kepalaSekolah' },
            { label: 'Telepon', field: 'telepon' },
            { label: 'Email', field: 'email' },
            { label: 'Website', field: 'website' },
          ].map(({ label, field }) => (
            <div key={field}>
              <label className="text-xs text-slate-500 dark:text-zinc-400 mb-0.5 block">{label}</label>
              <input
                type="text"
                value={(sekolahForm as any)[field]}
                onChange={(e) => updateSekolah(field, e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm focus:ring-1 focus:ring-brand-500 focus:border-brand-500 outline-none"
              />
            </div>
          ))}
          <div>
            <label className="text-xs text-slate-500 dark:text-zinc-400 mb-0.5 block">Visi</label>
            <textarea
              value={sekolahForm.visi}
              onChange={(e) => updateSekolah('visi', e.target.value)}
              rows={2}
              className="w-full px-3 py-1.5 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm focus:ring-1 focus:ring-brand-500 focus:border-brand-500 outline-none resize-none"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 dark:text-zinc-400 mb-0.5 block">Misi</label>
            <textarea
              value={sekolahForm.misi}
              onChange={(e) => updateSekolah('misi', e.target.value)}
              rows={2}
              className="w-full px-3 py-1.5 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm focus:ring-1 focus:ring-brand-500 focus:border-brand-500 outline-none resize-none"
            />
          </div>
          <div className="pt-1">
            <button
              onClick={handleSaveSekolah}
              disabled={savingSekolah}
              className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-1.5 disabled:opacity-60"
            >
              <Save size={14} />
              {savingSekolah ? 'Menyimpan...' : 'Simpan Data Sekolah'}
            </button>
            {sekolahMsg && <p className="text-xs mt-1">{sekolahMsg}</p>}
          </div>
        </div>
      </section>

      {/* Tema */}
      <section className="mb-6">
        <h2 className="font-medium text-sm text-slate-500 dark:text-zinc-400 mb-2">Tema</h2>
        <div className="flex gap-2">
          {THEME_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setTheme(opt.value)}
              className={`flex-1 py-2 rounded-lg text-sm border ${
                theme === opt.value
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'border-line dark:border-zinc-600 text-slate-600 dark:text-zinc-300'
              }`}
            >
              {opt.labelKey}
            </button>
          ))}
        </div>
      </section>

      {/* Bahasa */}
      <section className="mb-6">
        <h2 className="font-medium text-sm text-slate-500 dark:text-zinc-400 mb-2">Bahasa</h2>
        <select
          value={localStorage.getItem('simpatik14-lang') ?? 'id'}
          onChange={(e) => changeLang(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
        >
          {LANG_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <p className="text-xs text-slate-400 mt-1">
          Catatan: baru halaman Pengaturan ini yang mengikuti bahasa terpilih. Modul lain masih Bahasa Indonesia.
        </p>
      </section>

      {/* Notifikasi Push */}
      <section className="mb-6">
        <h2 className="font-medium text-sm text-slate-500 dark:text-zinc-400 mb-2">Notifikasi Push</h2>
        <button
          onClick={handleEnablePush}
          className="w-full py-2 rounded-lg text-sm border border-line dark:border-zinc-600 flex items-center justify-center gap-2"
        >
          <Bell size={16} /> Aktifkan Notifikasi Push
        </button>
        {pushStatus && <p className="text-xs text-slate-500 mt-2">{pushStatus}</p>}
      </section>

      <button
        onClick={handleLogout}
        className="w-full bg-danger-500/10 dark:bg-zinc-800 text-danger-500 py-2 rounded-lg font-medium border border-danger-500/30 dark:border-danger-500/40 flex items-center justify-center gap-2"
      >
        <LogOut size={16} /> Keluar
      </button>
    </div>
  )
}
