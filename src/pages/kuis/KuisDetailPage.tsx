import { useEffect, useState, useCallback, useRef, useMemo, type FormEvent } from 'react'
import { useParams, Link } from 'react-router-dom'
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, orderBy, query, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'
import { downloadSoalTemplate, parseSoalCSV } from '../../lib/importSoal'
import { Download, Upload, FileDown, ChevronLeft } from 'lucide-react'
import type { Kuis, Soal, Attempt, Mode } from './types'
import { soalToV2, v2SoalData } from './types'
import SoalSidebar from './components/SoalSidebar'
import SoalEditor, { emptyForm, soalToForm, validateForm } from './components/SoalEditor'
import type { SoalFormData } from './components/SoalEditor'

type Tab = 'soal' | 'pengaturan' | 'nilai'

export default function KuisDetailPage() {
  const { kuisId } = useParams<{ kuisId: string }>()
  const [kuis, setKuis] = useState<Kuis | null>(null)
  const { data: rawSoalList, loading: loadingSoal } = useCollection<Soal>(`kuis/${kuisId}/soal`)
  const { data: attemptList, loading: loadingAttempt } = useCollection<Attempt>(`kuis/${kuisId}/attempt`)
  const { data: siswaList } = useCollection<{ id: string; nama: string }>('siswa')

  // Tab
  const [tab, setTab] = useState<Tab>('soal')

  // Soal state
  const [soalList, setSoalList] = useState<Soal[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editingNew, setEditingNew] = useState(false)
  const [form, setForm] = useState<SoalFormData>(emptyForm(1))
  const [dirty, setDirty] = useState(false)
  const formRef = useRef(form)
  formRef.current = form

  // Sync soalList from Firestore
  useEffect(() => {
    if (rawSoalList) {
      setSoalList(rawSoalList.sort((a, b) => (a.nomor ?? 0) - (b.nomor ?? 0)))
    }
  }, [rawSoalList])

  // Load kuis doc
  useEffect(() => {
    if (!kuisId) return
    getDoc(doc(db, 'kuis', kuisId)).then((snap) => {
      if (snap.exists()) setKuis({ id: snap.id, ...(snap.data() as Omit<Kuis, 'id'>), mode: (snap.data() as any).mode || 'latihan' } as Kuis)
    })
  }, [kuisId])

  // Select soal from list
  const selectSoal = useCallback((index: number) => {
    if (dirty && selectedId) {
      // Auto-save will handle it, but warn just in case
    }
    setActiveIndex(index)
    setSelectedId(soalList[index]?.id ?? null)
    setEditingNew(false)
    if (soalList[index]) {
      setForm(soalToForm(soalList[index], index))
    }
    setDirty(false)
  }, [soalList, dirty, selectedId])

  // When soalList loads, select first item
  useEffect(() => {
    if (soalList.length > 0 && !selectedId) {
      selectSoal(0)
    }
  }, [soalList.length])

  // Save soal
  const handleSave = useCallback(async (formData: SoalFormData) => {
    if (!kuisId) return
    const data = v2SoalData(formData)
    
    if (selectedId && !editingNew) {
      // Update existing
      await updateDoc(doc(db, 'kuis', kuisId, 'soal', selectedId), data)
      setSoalList((prev) => prev.map((s) => s.id === selectedId ? { ...s, ...data } : s))
    } else {
      // Create new
      const ref = await addDoc(collection(db, 'kuis', kuisId, 'soal'), data)
      const newSoal = { id: ref.id, ...data } as Soal
      setSoalList((prev) => [...prev, newSoal].sort((a, b) => (a.nomor ?? 0) - (b.nomor ?? 0)))
      setSelectedId(ref.id)
      setEditingNew(false)
      setActiveIndex(soalList.length)
    }
    setDirty(false)
  }, [kuisId, selectedId, editingNew, soalList.length])

  // Delete soal
  const handleDelete = useCallback(async (soal: Soal) => {
    if (!kuisId) return
    if (!confirm(`Hapus soal "${soal.pertanyaan?.substring(0, 50)}..."?`)) return
    await deleteDoc(doc(db, 'kuis', kuisId, 'soal', soal.id))
    const newList = soalList.filter((s) => s.id !== soal.id)
    setSoalList(newList)
    if (activeIndex >= newList.length) {
      setActiveIndex(Math.max(0, newList.length - 1))
    }
    if (selectedId === soal.id) {
      if (newList.length > 0) {
        const newIdx = Math.min(activeIndex, newList.length - 1)
        selectSoal(newIdx)
      } else {
        setSelectedId(null)
        setForm(emptyForm(1))
        setEditingNew(false)
      }
    }
  }, [kuisId, soalList, activeIndex, selectedId, selectSoal])

  // Add new soal
  const handleAdd = useCallback(() => {
    const nextNomor = (soalList.length > 0 ? Math.max(...soalList.map((s) => s.nomor ?? 0)) : 0) + 1
    setForm(emptyForm(nextNomor))
    setSelectedId(null)
    setEditingNew(true)
    setDirty(false)
  }, [soalList])

  // Move soal up/down (swap nomor)
  const moveSoal = useCallback((index: number, direction: -1 | 1) => {
    const newIndex = index + direction
    if (newIndex < 0 || newIndex >= soalList.length) return
    if (!kuisId) return

    const newList = [...soalList]
    const a = newList[index]
    const b = newList[newIndex]
    const tmpNomor = a.nomor

    // Swap nomor
    const batch = writeBatch(db)
    batch.update(doc(db, 'kuis', kuisId, 'soal', a.id), { nomor: b.nomor ?? newIndex + 1 })
    batch.update(doc(db, 'kuis', kuisId, 'soal', b.id), { nomor: tmpNomor ?? index + 1 })
    batch.commit()

    // Update local state
    newList[index] = { ...b, nomor: tmpNomor ?? index + 1 }
    newList[newIndex] = { ...a, nomor: b.nomor ?? newIndex + 1 }
    setSoalList(newList)
    setActiveIndex(newIndex)
  }, [soalList, kuisId])

  // Kuis settings
  function patchKuis(update: Partial<Kuis>) {
    if (!kuisId || !kuis) return
    const ref = doc(db, 'kuis', kuisId)
    updateDoc(ref, update)
    setKuis((prev) => (prev ? { ...prev, ...update } : prev))
  }

  // Import
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [importResult, setImportResult] = useState<{ success: number; total: number; errors: string[] } | null>(null)
  const [importing, setImporting] = useState(false)

  function handleDownloadTemplate() {
    downloadSoalTemplate()
  }

  function handleImportClick() {
    setImportResult(null)
    setImportModalOpen(true)
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !kuisId) return

    const text = await file.text()
    const { soal, errors } = parseSoalCSV(text)

    if (errors.length > 0) {
      setImportResult({ success: 0, total: soal.length, errors: errors.map((e) => `Baris ${e.baris}: ${e.pesan}`) })
      return
    }

    if (soal.length === 0) {
      setImportResult({ success: 0, total: 0, errors: ['Tidak ada soal yang valid.'] })
      return
    }

    setImporting(true)
    let success = 0
    const importErrors: string[] = []
    for (let i = 0; i < soal.length; i++) {
      try {
        await addDoc(collection(db, 'kuis', kuisId, 'soal'), soal[i])
        success++
      } catch {
        importErrors.push(`Soal ${i + 1}: Gagal menambahkan.`)
      }
    }
    setImporting(false)
    setImportResult({ success, total: soal.length, errors: importErrors })
    e.target.value = ''
  }

  // Attempt
  const [attemptModalOpen, setAttemptModalOpen] = useState(false)
  const [siswaId, setSiswaId] = useState('')
  const [jawaban, setJawaban] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({})

  function openAttempt() {
    setSiswaId(siswaList[0]?.id ?? '')
    setJawaban({})
    setAttemptModalOpen(true)
  }

  async function handleSubmitAttempt(e: FormEvent) {
    e.preventDefault()
    if (!kuisId) return
    const siswaNama = siswaList.find((s) => s.id === siswaId)?.nama ?? ''
    let skor = 0
    for (const soal of soalList) {
      const { opsi, jawaban: jw } = soalToV2(soal)
      const selected = jawaban[soal.id]
      if (selected && jw === selected) skor += soal.bobot
    }
    await addDoc(collection(db, 'kuis', kuisId, 'attempt'), {
      siswaId,
      siswaNama,
      jawaban,
      skor,
      totalSoal: soalList.length,
      waktuSelesai: new Date().toISOString(),
      status: 'selesai',
    })
    setAttemptModalOpen(false)
  }

  function handleExportNilai() {
    const rows = attemptList.map((a) => ({
      Nama: a.siswaNama,
      Skor: a.skor,
      Total: a.totalSoal,
      'Selesai': new Date(a.waktuSelesai).toLocaleString('id-ID'),
    }))
    import('../../lib/exportCsv').then(({ exportToCsv }) => exportToCsv(`nilai-${kuis?.judul ?? 'ujian'}.csv`, rows))
  }

  // Keyboard shortcut: Alt+N for new soal
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.altKey && e.key === 'n') {
        e.preventDefault()
        handleAdd()
      }
      // Ctrl+Enter: next soal
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        if (activeIndex < soalList.length - 1) selectSoal(activeIndex + 1)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleAdd, activeIndex, soalList, selectSoal])

  // Stats
  const stats = useMemo(() => {
    const total = soalList.length
    const pg = soalList.filter((s) => s.tipe === 'pg').length
    const pgk = soalList.filter((s) => s.tipe === 'pg-kompleks').length
    const bs = soalList.filter((s) => s.tipe === 'benar-salah').length
    const essay = soalList.filter((s) => s.tipe === 'essay').length
    const bobotTotal = soalList.reduce((sum, s) => sum + (s.bobot ?? 1), 0)
    const valid = soalList.filter((s) => {
      if (!s.pertanyaan?.trim()) return false
      if (s.bobot <= 0) return false
      return true
    }).length
    return { total, pg, pgk, bs, essay, bobotTotal, valid }
  }, [soalList])

  // Ready if kuis loaded && no loading
  const ready = !loadingSoal

  return (
    <div className="flex flex-col h-[calc(100vh-7rem)]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-zinc-700 shrink-0">
        <div className="flex items-center gap-3">
          <Link to="/kuis" className="text-slate-400 hover:text-slate-600 transition-colors">
            <ChevronLeft size={20} />
          </Link>
          <div>
            <h1 className="text-lg font-bold">{kuis?.judul ?? 'Memuat...'}</h1>
            {kuis && <p className="text-xs text-slate-400">{kuis.kelasNama} · {kuis.mode === 'ujian' ? 'Ujian' : 'Latihan'}</p>}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-slate-100 dark:bg-zinc-800 p-0.5 rounded-lg">
          {([
            { key: 'soal' as Tab, label: 'Soal' },
            { key: 'pengaturan' as Tab, label: 'Pengaturan' },
            { key: 'nilai' as Tab, label: 'Nilai' },
          ]).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                tab === t.key
                  ? 'bg-white dark:bg-zinc-700 text-brand-600 dark:text-brand-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-zinc-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      {tab === 'soal' && (
        <div className="flex flex-1 overflow-hidden">
          {/* Panel Kiri — Daftar Soal */}
          <div className="w-72 shrink-0 border-r border-slate-200 dark:border-zinc-700 flex flex-col bg-slate-50 dark:bg-zinc-800/50">
            {/* Toolbar atas */}
            <div className="flex items-center gap-1 px-2 py-1.5 border-b border-slate-200 dark:border-zinc-700">
              <button onClick={handleAdd} className="flex-1 text-xs px-2 py-1 rounded bg-brand-600 text-white hover:bg-brand-700">
                + Tambah
              </button>
              <button onClick={handleImportClick} className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-zinc-600 hover:bg-slate-50 dark:hover:bg-zinc-700 flex items-center gap-1">
                <Upload size={12} />
              </button>
              <button onClick={handleDownloadTemplate} className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-zinc-600 hover:bg-slate-50 dark:hover:bg-zinc-700 flex items-center gap-1">
                <FileDown size={12} />
              </button>
            </div>

            <SoalSidebar
              soalList={soalList}
              activeIndex={activeIndex}
              onSelect={selectSoal}
              onAdd={handleAdd}
              onDelete={handleDelete}
              onMoveUp={(i) => moveSoal(i, -1)}
              onMoveDown={(i) => moveSoal(i, 1)}
            />
          </div>

          {/* Panel Kanan — Editor */}
          <div className="flex-1 flex flex-col bg-white dark:bg-zinc-900">
            {soalList.length === 0 && !editingNew && (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <p className="text-sm text-slate-400 mb-3">Belum ada soal</p>
                  <button onClick={handleAdd} className="text-sm px-4 py-2 rounded-lg bg-brand-600 text-white hover:bg-brand-700">
                    + Tambah Soal Pertama
                  </button>
                </div>
              </div>
            )}
            {(soalList.length > 0 || editingNew) && (
              <SoalEditor
                key={editingNew ? 'new' : selectedId}
                form={form}
                onChange={(f) => { setForm(f); setDirty(true) }}
                onSave={handleSave}
                isNew={editingNew}
              />
            )}
          </div>
        </div>
      )}

      {/* Tab Pengaturan */}
      {tab === 'pengaturan' && kuis && (
        <div className="flex-1 overflow-y-auto p-6 max-w-2xl">
          <h3 className="font-bold mb-4">⚙️ Pengaturan Ujian</h3>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Durasi (menit)</label>
                <input
                  type="number"
                  value={kuis.durasiMenit ?? ''}
                  onChange={(e) => patchKuis({ durasiMenit: parseInt(e.target.value) || undefined })}
                  className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent"
                  placeholder="Tidak terbatas"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Passing Grade (%)</label>
                <input
                  type="number"
                  value={kuis.passingSkor ?? ''}
                  onChange={(e) => patchKuis({ passingSkor: parseInt(e.target.value) || undefined })}
                  className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent"
                  placeholder="Tidak ada"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={kuis.acakSoal ?? false}
                  onChange={(e) => patchKuis({ acakSoal: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Acak urutan soal
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={kuis.tampilkanHasil ?? true}
                  onChange={(e) => patchKuis({ tampilkanHasil: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Tampilkan hasil setelah selesai
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Tab Nilai */}
      {tab === 'nilai' && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold">📊 Hasil Pengerjaan</h3>
            <div className="flex gap-2">
              <button onClick={openAttempt} className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-600 hover:bg-slate-50 dark:hover:bg-zinc-700">
                ✏️ Simulasi
              </button>
              <button onClick={handleExportNilai} className="text-xs px-3 py-1.5 rounded-lg bg-brand-600 text-white hover:bg-brand-700">
                <Download size={14} className="inline mr-1" /> Export
              </button>
            </div>
          </div>

          {loadingAttempt && <p className="text-sm text-slate-400">Memuat...</p>}
          {!loadingAttempt && attemptList.length === 0 && (
            <p className="text-sm text-slate-400">Belum ada siswa yang mengerjakan.</p>
          )}
          {attemptList.length > 0 && (
            <DataTable
              columns={[
                { key: 'siswaNama', label: 'Nama' },
                { key: 'skor', label: 'Skor' },
                { key: 'totalSoal', label: 'Total Soal' },
                { key: 'waktuSelesai', label: 'Selesai', render: (v) => new Date(v).toLocaleDateString('id-ID') },
              ]}
              data={attemptList}
            />
          )}
        </div>
      )}

      {/* Bottom Stats Bar */}
      {tab === 'soal' && (
        <div className="shrink-0 border-t border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-1.5">
          <div className="flex items-center gap-4 text-[10px] text-slate-500">
            <span>Total: <strong className="text-slate-700 dark:text-zinc-200">{stats.total}</strong></span>
            <span className="w-px h-3 bg-slate-200 dark:bg-zinc-600" />
            <span>PG: <strong>{stats.pg}</strong></span>
            <span>PG-K: <strong>{stats.pgk}</strong></span>
            <span>B/S: <strong>{stats.bs}</strong></span>
            <span>Essay: <strong>{stats.essay}</strong></span>
            <span className="w-px h-3 bg-slate-200 dark:bg-zinc-600" />
            <span>Bobot: <strong>{stats.bobotTotal}</strong></span>
            <span className="w-px h-3 bg-slate-200 dark:bg-zinc-600" />
            <span>Valid: <span className={stats.valid === stats.total ? 'text-green-600' : 'text-amber-600'}>{stats.valid}/{stats.total}</span></span>
            <div className="flex-1" />
            <span className="text-slate-300">Alt+N=Soal baru · Ctrl+Enter=Soal berikutnya · Ctrl+S=Simpan</span>
          </div>
        </div>
      )}

      {/* Import Modal */}
      <Modal open={importModalOpen} title="Import Soal dari CSV" onClose={() => setImportModalOpen(false)}>
        <div className="space-y-3">
          <p className="text-sm text-slate-500">
            Download template CSV, isi dengan soal-soal Anda, lalu upload.
          </p>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="w-full border border-slate-200 dark:border-zinc-600 text-sm px-3 py-2 rounded-lg flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-zinc-700"
          >
            <FileDown size={16} /> Download Template CSV
          </button>
          <div className="border-t border-slate-200 dark:border-zinc-600 pt-3">
            {importResult ? (
              <div>
                {importResult.errors.length > 0 && (
                  <div className="text-sm text-red-500 space-y-1 mb-3">
                    {importResult.errors.map((err, i) => <p key={i}>{err}</p>)}
                  </div>
                )}
                <p className="text-sm text-green-600">✅ {importResult.success} dari {importResult.total} soal berhasil diimport.</p>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 dark:border-zinc-600 rounded-lg p-6 cursor-pointer hover:border-brand-400 transition-colors">
                <Upload size={24} className="text-slate-300 mb-2" />
                <span className="text-sm text-slate-500">Klik untuk pilih file CSV</span>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleImportFile}
                  disabled={importing}
                  className="hidden"
                />
              </label>
            )}
            {importing && <p className="text-sm text-slate-400 text-center mt-2">Mengimport...</p>}
          </div>
        </div>
      </Modal>

      {/* Attempt Modal */}
      <Modal open={attemptModalOpen} title="Simulasi Jawaban Siswa" onClose={() => setAttemptModalOpen(false)}>
        <form onSubmit={handleSubmitAttempt} className="space-y-3">
          <div>
            <label className="text-sm text-slate-500 mb-1 block">Siswa</label>
            <select
              required
              value={siswaId}
              onChange={(e) => setSiswaId(e.target.value)}
              className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent"
            >
              {siswaList.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
            </select>
          </div>
          {soalList.map((soal) => {
            const { opsi } = soalToV2(soal)
            return (
              <div key={soal.id} className="border border-slate-200 dark:border-zinc-600 rounded-lg p-3">
                <p className="text-sm font-medium mb-2" dangerouslySetInnerHTML={{ __html: soal.pertanyaan }} />
                {opsi.filter((o) => o.trim()).map((o, i) => (
                  <label key={i} className="flex items-center gap-2 text-sm py-1 cursor-pointer">
                    <input
                      type="radio"
                      name={`soal-${soal.id}`}
                      value={['A', 'B', 'C', 'D', 'E', 'F'][i]}
                      onChange={() => setJawaban((prev) => ({ ...prev, [soal.id]: ['A', 'B', 'C', 'D', 'E', 'F'][i] as any }))}
                      className="accent-brand-600"
                    />
                    <span className="font-medium text-xs text-slate-400 w-4">{['A','B','C','D','E','F'][i]}.</span>
                    {o}
                  </label>
                ))}
              </div>
            )
          })}
          <button type="submit" className="w-full bg-brand-600 text-white py-2 rounded-lg font-medium">
            Simpan Nilai
          </button>
        </form>
      </Modal>
    </div>
  )
}
