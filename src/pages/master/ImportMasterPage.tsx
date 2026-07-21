import { useState, useRef } from 'react'
import { db } from '../../lib/firebase'
import { collection, addDoc } from 'firebase/firestore'
import { Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import {
  type EntityType,
  type ImportRow,
  type ImportResult,
  TEMPLATES,
  downloadTemplate,
  parseCSV,
  batchImport,
} from '../../lib/importDataMaster'

const TABS: { key: EntityType; label: string; icon: string }[] = [
  { key: 'siswa', label: 'Siswa', icon: '👨‍🎓' },
  { key: 'guru', label: 'Guru', icon: '👨‍🏫' },
  { key: 'kelas', label: 'Kelas', icon: '🏫' },
]

export default function ImportMasterPage() {
  const [tab, setTab] = useState<EntityType>('siswa')
  const [preview, setPreview] = useState<ImportRow[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [result, setResult] = useState<ImportResult | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setResult(null)
    setPreview(null)

    try {
      const text = await file.text()
      const rows = parseCSV(text, tab)

      if (rows.length === 1 && rows[0].errors.length > 0 && rows[0].row === 1) {
        alert(`Gagal memproses file:\n${rows[0].errors.join('\n')}`)
        return
      }

      const valid = rows.filter((r) => r.errors.length === 0)
      const invalid = rows.filter((r) => r.errors.length > 0)

      setPreview(valid)
      if (invalid.length > 0) {
        alert(`${invalid.length} baris memiliki error dan akan dilewati.\nCek log detail setelah import.`)
      }
    } catch (err: any) {
      alert(`Gagal membaca file: ${err?.message || 'error'}`)
    }
  }

  const handleImport = async () => {
    if (!preview || preview.length === 0) return
    setLoading(true)
    setProgress({ done: 0, total: preview.length })
    setResult(null)

    const res = await batchImport(tab, preview, (done, total) => {
      setProgress({ done, total })
    })

    setResult(res)
    setLoading(false)
    setPreview(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const validCount = preview?.filter((r) => r.errors.length === 0).length ?? 0

  return (
    <div className="page-enter space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Import Data Master</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
          Upload data siswa, guru, atau kelas dari file CSV
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-line pb-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => { setTab(t.key); setPreview(null); setResult(null) }}
            className={`flex items-center gap-2 px-4 py-2 rounded-t-lg text-sm font-medium transition-colors ${
              tab === t.key
                ? 'bg-white dark:bg-zinc-800 text-brand-600 dark:text-brand-400 border-b-2 border-brand-600'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-zinc-300'
            }`}
          >
            <span>{t.icon}</span> {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="card space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold text-slate-800 dark:text-zinc-100">
              {TEMPLATES[tab].label}
            </h3>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
              {TEMPLATES[tab].description}
            </p>
          </div>
          <button
            onClick={() => downloadTemplate(tab)}
            className="flex items-center gap-2 border border-line px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors shrink-0"
          >
            <Download size={16} /> Download Template
          </button>
        </div>

        <div className="border-t border-line pt-4">
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-zinc-600 rounded-xl p-8 cursor-pointer hover:border-brand-400 dark:hover:border-brand-500 transition-colors">
            <Upload size={32} className="text-slate-400 mb-2" />
            <span className="text-sm text-slate-500 dark:text-zinc-400">
              Klik untuk upload file CSV, atau drag & drop
            </span>
            <span className="text-xs text-slate-400 mt-1">
              Header: {TEMPLATES[tab].headers.join(', ')}
            </span>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.txt"
              className="hidden"
              onChange={handleFile}
            />
          </label>
        </div>

        {/* Preview */}
        {preview && preview.length > 0 && (
          <div className="border-t border-line pt-4 space-y-3">
            <h4 className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
              Preview: {validCount} data valid
            </h4>
            <div className="max-h-48 overflow-y-auto border border-line rounded-lg">
              <table className="dashboard-table text-xs">
                <thead>
                  <tr>
                    <th>#</th>
                    {TEMPLATES[tab].headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.slice(0, 50).map((r, i) => (
                    <tr key={i}>
                      <td className="text-slate-400">{r.row}</td>
                      {TEMPLATES[tab].headers.map((h) => (
                        <td key={h}>{r.data[h] || '-'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.length > 50 && (
              <p className="text-xs text-slate-400">
                ...dan {preview.length - 50} baris lainnya
              </p>
            )}

            <button
              onClick={handleImport}
              disabled={loading}
              className="flex items-center gap-2 bg-brand-600 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-brand-700 disabled:opacity-50 transition-colors"
            >
              {loading ? (
                <><Loader2 size={16} className="animate-spin" /> Mengimpor... {progress.done}/{progress.total}</>
              ) : (
                <><Upload size={16} /> Import {validCount} Data</>
              )}
            </button>
          </div>
        )}

        {/* Progress bar */}
        {loading && (
          <div className="w-full bg-slate-200 dark:bg-zinc-700 rounded-full h-2">
            <div
              className="bg-brand-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(progress.done / progress.total) * 100}%` }}
            />
          </div>
        )}

        {/* Result */}
        {result && (
          <div className={`border-t border-line pt-4 space-y-2 ${result.failed > 0 ? '' : ''}`}>
            <div className="flex items-center gap-3">
              {result.failed === 0 ? (
                <CheckCircle2 size={20} className="text-green-500" />
              ) : (
                <AlertCircle size={20} className="text-amber-500" />
              )}
              <span className="text-sm font-medium">
                ✅ {result.success} berhasil
                {result.failed > 0 && ` · ⚠ ${result.failed} gagal`}
              </span>
            </div>
            {result.errors.length > 0 && (
              <div className="max-h-32 overflow-y-auto space-y-1">
                {result.errors.map((e, i) => (
                  <div key={i} className="text-xs text-red-500 bg-red-50 dark:bg-red-900/20 px-3 py-1 rounded">
                    Baris {e.row}: {e.msg}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
