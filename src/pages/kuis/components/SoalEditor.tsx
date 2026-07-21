import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import type { Soal, TipeSoal, TingkatKesulitan, StatusSoal } from '../types'
import { soalToV2, v2SoalData } from '../types'
import RichTextEditor from './RichTextEditor'
import { useAutoSave, SaveIndicator } from './useAutoSave'

export interface SoalFormData {
  nomor: number
  tipe: TipeSoal
  pertanyaan: string
  opsi: string[]
  jawaban: string | string[]
  bobot: number
  pembahasan: string
  imageUrl: string
  materi: string
  kesulitan: TingkatKesulitan
  status: StatusSoal
}

export const emptyForm = (nomor: number): SoalFormData => ({
  nomor,
  tipe: 'pg',
  pertanyaan: '',
  opsi: ['', '', '', '', ''],
  jawaban: 'A',
  bobot: 1,
  pembahasan: '',
  imageUrl: '',
  materi: '',
  kesulitan: 'sedang',
  status: 'aktif',
})

export function soalToForm(s: Soal, index: number): SoalFormData {
  const { opsi, jawaban } = soalToV2(s)
  // Ensure minimum 5 opsi for PG
  while (opsi.length < 5) opsi.push('')
  return {
    nomor: s.nomor ?? index + 1,
    tipe: s.tipe,
    pertanyaan: s.pertanyaan,
    opsi,
    jawaban,
    bobot: s.bobot,
    pembahasan: s.pembahasan ?? '',
    imageUrl: s.imageUrl ?? '',
    materi: s.materi ?? '',
    kesulitan: s.kesulitan ?? 'sedang',
    status: s.status ?? 'aktif',
  }
}

interface ValidationResult {
  valid: boolean
  errors: string[]
}

export function validateForm(form: SoalFormData): ValidationResult {
  const errors: string[] = []
  if (!form.pertanyaan.trim()) errors.push('Pertanyaan tidak boleh kosong')
  if (form.bobot <= 0) errors.push('Bobot harus lebih dari 0')

  if (form.tipe === 'pg' || form.tipe === 'pg-kompleks') {
    const validOpsi = form.opsi.filter((o) => o.trim())
    if (validOpsi.length < 2) errors.push('PG minimal 2 opsi')
    const jawab = Array.isArray(form.jawaban) ? form.jawaban : [form.jawaban]
    if (jawab.length === 0 || !jawab[0]) errors.push('Pilih jawaban benar')
  }

  if (form.tipe === 'benar-salah') {
    if (!form.jawaban) errors.push('Pilih jawaban benar (Benar/Salah)')
  }

  return { valid: errors.length === 0, errors }
}

interface Props {
  form: SoalFormData
  onChange: (form: SoalFormData) => void
  onSave: (form: SoalFormData) => Promise<void>
  isNew?: boolean
  disabled?: boolean
}

const TIPE_OPTIONS: { value: TipeSoal; label: string }[] = [
  { value: 'pg', label: 'Pilihan Ganda' },
  { value: 'pg-kompleks', label: 'PG Kompleks' },
  { value: 'benar-salah', label: 'Benar / Salah' },
  { value: 'essay', label: 'Essay' },
]

const KESULITAN_OPTIONS: { value: TingkatKesulitan; label: string }[] = [
  { value: 'mudah', label: 'Mudah' },
  { value: 'sedang', label: 'Sedang' },
  { value: 'sulit', label: 'Sulit' },
]

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export default function SoalEditor({ form, onChange, onSave, isNew, disabled }: Props) {
  const [previewOpen, setPreviewOpen] = useState(false)
  const [showPembahasan, setShowPembahasan] = useState(!!form.pembahasan)
  const [showUploader, setShowUploader] = useState(false)
  const [imagePreview, setImagePreview] = useState(form.imageUrl)
  const pertanyaanKey = useMemo(() => `${form.nomor}-${Date.now()}`, [])

  const validation = useMemo(() => validateForm(form), [form])

  // Auto-save
  const { status, triggerSave } = useAutoSave({
    data: form,
    onSave,
    delay: 4000,
    enabled: !isNew && !disabled,
  })

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.altKey && e.key === 'n') {
        e.preventDefault()
        // Signal parent to add new soal - we'll use a custom event
        window.dispatchEvent(new CustomEvent('soal-add-new'))
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  // Update key when form changes to force re-mount of editor
  // Actually, we need to handle this differently. Let's use the nomor as key

  const update = useCallback((patch: Partial<SoalFormData>) => {
    onChange({ ...form, ...patch })
  }, [form, onChange])

  const setOpsi = useCallback((index: number, value: string) => {
    const newOpsi = [...form.opsi]
    newOpsi[index] = value
    update({ opsi: newOpsi })
  }, [form, update])

  const addOpsi = useCallback(() => {
    update({ opsi: [...form.opsi, ''] })
  }, [form, update])

  const removeOpsi = useCallback((index: number) => {
    if (form.opsi.length <= 2) return
    const newOpsi = form.opsi.filter((_, i) => i !== index)
    update({ opsi: newOpsi })
  }, [form, update])

  const handleImageUpload = useCallback(() => {
    const url = prompt('Masukkan URL gambar:')
    if (url) {
      update({ imageUrl: url })
      setImagePreview(url)
    }
  }, [update])

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-zinc-700">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">📝 Soal #{form.nomor}</h3>
          {!isNew && <SaveIndicator status={status} />}
        </div>
        <div className="flex items-center gap-2">
          {validation.errors.length > 0 && (
            <span className="text-[10px] text-amber-600 bg-amber-50 dark:bg-amber-900/20 px-1.5 py-0.5 rounded">
              ⚠ {validation.errors.length} masalah
            </span>
          )}
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="text-xs px-2 py-1 rounded-lg border border-slate-200 dark:border-zinc-600 hover:bg-slate-50 dark:hover:bg-zinc-700 flex items-center gap-1"
          >
            👁 Preview
          </button>
          <button
            type="button"
            onClick={triggerSave}
            disabled={disabled}
            className="text-xs px-3 py-1 rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50 flex items-center gap-1"
          >
            💾 Simpan
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Baris metadata */}
        <div className="grid grid-cols-4 gap-3">
          <div>
            <label className="text-[10px] text-slate-500 mb-1 block font-medium">Tipe</label>
            <select
              value={form.tipe}
              onChange={(e) => {
                const tipe = e.target.value as TipeSoal
                if (tipe === 'benar-salah') {
                  update({ tipe, opsi: ['Benar', 'Salah'], jawaban: '' })
                } else if (tipe === 'essay') {
                  update({ tipe, opsi: [], jawaban: '' })
                } else {
                  update({ tipe, opsi: ['', '', '', '', ''], jawaban: 'A' })
                }
              }}
              className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent"
            >
              {TIPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-500 mb-1 block font-medium">Bobot</label>
            <input
              type="number"
              value={form.bobot}
              min={0}
              onChange={(e) => update({ bobot: Math.max(0, parseInt(e.target.value) || 0) })}
              className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-500 mb-1 block font-medium">Kesulitan</label>
            <select
              value={form.kesulitan}
              onChange={(e) => update({ kesulitan: e.target.value as TingkatKesulitan })}
              className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent"
            >
              {KESULITAN_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-500 mb-1 block font-medium">Status</label>
            <select
              value={form.status}
              onChange={(e) => update({ status: e.target.value as StatusSoal })}
              className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent"
            >
              <option value="aktif">Aktif</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>

        {/* Materi */}
        <div>
          <label className="text-[10px] text-slate-500 mb-1 block font-medium">Bab / Materi</label>
          <input
            type="text"
            value={form.materi}
            onChange={(e) => update({ materi: e.target.value })}
            placeholder="Misal: Bab 1 - Sistem Persamaan Linear"
            className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent"
          />
        </div>

        {/* Pertanyaan */}
        <div>
          <label className="text-[10px] text-slate-500 mb-1 block font-medium">Pertanyaan</label>
          <RichTextEditor
            key={`editor-${form.nomor}`}
            content={form.pertanyaan}
            onChange={(html) => update({ pertanyaan: html })}
            placeholder="Ketik pertanyaan di sini..."
          />
        </div>

        {/* Opsi jawaban (PG, PG-Kompleks, B/S) */}
        {(form.tipe === 'pg' || form.tipe === 'pg-kompleks' || form.tipe === 'benar-salah') && (
          <div>
            <label className="text-[10px] text-slate-500 mb-1 block font-medium">
              Opsi Jawaban {form.tipe === 'pg-kompleks' && <span className="text-amber-600">(centang semua yang benar)</span>}
            </label>
            <div className="space-y-1">
              {form.opsi.map((opsi, i) => (
                <div
                  key={i}
                  className={`flex items-center gap-2 p-2 rounded-lg border transition-colors ${
                    (form.tipe === 'pg' && form.jawaban === ALPHABET[i])
                    || (form.tipe === 'benar-salah' && form.jawaban === opsi)
                    || (form.tipe === 'pg-kompleks' && Array.isArray(form.jawaban) && form.jawaban.includes(ALPHABET[i]))
                      ? 'border-green-300 bg-green-50 dark:bg-green-900/10'
                      : 'border-slate-200 dark:border-zinc-600'
                  }`}
                >
                  {/* Radio/Checkbox */}
                  {form.tipe === 'pg' && (
                    <input
                      type="radio"
                      name="jawaban"
                      checked={form.jawaban === ALPHABET[i]}
                      onChange={() => update({ jawaban: ALPHABET[i] })}
                      className="accent-green-600 shrink-0"
                    />
                  )}
                  {form.tipe === 'pg-kompleks' && (
                    <input
                      type="checkbox"
                      checked={Array.isArray(form.jawaban) && form.jawaban.includes(ALPHABET[i])}
                      onChange={() => {
                        const current = Array.isArray(form.jawaban) ? form.jawaban : []
                        const newJawab = current.includes(ALPHABET[i])
                          ? current.filter((j) => j !== ALPHABET[i])
                          : [...current, ALPHABET[i]]
                        update({ jawaban: newJawab })
                      }}
                      className="accent-amber-600 shrink-0"
                    />
                  )}
                  {form.tipe === 'benar-salah' && (
                    <input
                      type="radio"
                      name="jawaban"
                      checked={form.jawaban === opsi}
                      onChange={() => update({ jawaban: opsi })}
                      className="accent-green-600 shrink-0"
                    />
                  )}

                  {/* Label huruf */}
                  <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-zinc-700 text-slate-500 text-[10px] flex items-center justify-center font-bold shrink-0">
                    {ALPHABET[i]}
                  </span>

                  {/* Input teks opsi */}
                  {(form.tipe === 'pg' || form.tipe === 'pg-kompleks') && (
                    <input
                      type="text"
                      value={opsi}
                      onChange={(e) => setOpsi(i, e.target.value)}
                      placeholder={`Opsi ${ALPHABET[i]}`}
                      className="flex-1 bg-transparent border-0 outline-none text-xs"
                    />
                  )}
                  {form.tipe === 'benar-salah' && (
                    <span className="text-xs font-medium">{opsi || ALPHABET[i]}</span>
                  )}

                  {/* Hapus opsi (hanya PG, min 2) */}
                  {(form.tipe === 'pg' || form.tipe === 'pg-kompleks') && form.opsi.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOpsi(i)}
                      className="text-[10px] text-slate-300 hover:text-red-500 shrink-0"
                    >✕</button>
                  )}
                </div>
              ))}

              {/* Tombol tambah opsi (PG) */}
              {(form.tipe === 'pg' || form.tipe === 'pg-kompleks') && form.opsi.length < 10 && (
                <button
                  type="button"
                  onClick={addOpsi}
                  className="text-xs text-brand-600 hover:text-brand-700 mt-1 inline-flex items-center gap-1"
                >
                  <span className="text-base leading-none">+</span> Opsi {ALPHABET[form.opsi.length]}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Essay - jawaban acuan */}
        {form.tipe === 'essay' && (
          <div>
            <label className="text-[10px] text-slate-500 mb-1 block font-medium">Jawaban Acuan (opsional)</label>
            <textarea
              value={form.jawaban as string}
              onChange={(e) => update({ jawaban: e.target.value })}
              rows={2}
              placeholder="Kunci jawaban essay..."
              className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent"
            />
          </div>
        )}

        {/* Pembahasan */}
        <div>
          <button
            type="button"
            onClick={() => setShowPembahasan(!showPembahasan)}
            className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1"
          >
            📝 {showPembahasan ? 'Sembunyikan' : 'Tampilkan'} Pembahasan
          </button>
          {showPembahasan && (
            <textarea
              value={form.pembahasan}
              onChange={(e) => update({ pembahasan: e.target.value })}
              rows={3}
              placeholder="Penjelasan jawaban (opsional)..."
              className="w-full mt-1 text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent"
            />
          )}
        </div>

        {/* Gambar */}
        <div>
          <button
            type="button"
            onClick={() => setShowUploader(!showUploader)}
            className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1"
          >
            🖼 {showUploader ? 'Sembunyikan' : 'Tampilkan'} Gambar
          </button>
          {showUploader && (
            <div className="mt-1 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => { update({ imageUrl: e.target.value }); setImagePreview(e.target.value) }}
                  placeholder="URL gambar..."
                  className="flex-1 text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-600 bg-transparent"
                />
                <button
                  type="button"
                  onClick={handleImageUpload}
                  className="text-xs px-2 py-1 rounded-lg border border-slate-200 dark:border-zinc-600"
                >
                  Upload
                </button>
              </div>
              {imagePreview && (
                <div className="relative inline-block rounded-lg overflow-hidden border border-slate-200">
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="max-h-[150px] object-contain"
                    onError={() => setImagePreview('')}
                  />
                  <button
                    type="button"
                    onClick={() => { update({ imageUrl: '' }); setImagePreview('') }}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/50 text-white text-[10px] flex items-center justify-center"
                  >✕</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Preview modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setPreviewOpen(false)}>
          <div className="bg-white dark:bg-zinc-800 rounded-xl max-w-lg w-full p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold">👁 Preview Soal #{form.nomor}</h3>
              <button onClick={() => setPreviewOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>
            <div className="space-y-4">
              {/* Pertanyaan */}
              <div className="text-sm" dangerouslySetInnerHTML={{ __html: form.pertanyaan }} />

              {/* Gambar */}
              {form.imageUrl && (
                <img src={form.imageUrl} alt="Gambar soal" className="max-h-40 rounded-lg object-contain" />
              )}

              {/* Opsi */}
              <div className="space-y-2">
                {form.opsi.filter((o) => o.trim()).map((opsi, i) => {
                  const isCorrect =
                    (form.tipe === 'pg' && form.jawaban === ALPHABET[i]) ||
                    (form.tipe === 'benar-salah' && form.jawaban === opsi) ||
                    (form.tipe === 'pg-kompleks' && Array.isArray(form.jawaban) && form.jawaban.includes(ALPHABET[i]))
                  return (
                    <div
                      key={i}
                      className={`flex items-center gap-3 p-3 rounded-lg border ${
                        isCorrect
                          ? 'border-green-300 bg-green-50 dark:bg-green-900/10'
                          : 'border-slate-200 dark:border-zinc-600'
                      }`}
                    >
                      {form.tipe === 'pg' || form.tipe === 'benar-salah' ? (
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                          isCorrect ? 'border-green-500 bg-green-500' : 'border-slate-300'
                        }`}>
                          {isCorrect && <span className="text-white text-[10px]">✓</span>}
                        </div>
                      ) : (
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                          isCorrect ? 'border-green-500 bg-green-500' : 'border-slate-300'
                        }`}>
                          {isCorrect && <span className="text-white text-[10px]">✓</span>}
                        </div>
                      )}
                      <span className="text-xs font-bold text-slate-400 w-4">{ALPHABET[i]}.</span>
                      <span className="text-sm">{opsi}</span>
                      {isCorrect && <span className="text-[10px] text-green-600 font-medium ml-auto">✓ Jawaban Benar</span>}
                    </div>
                  )
                })}
              </div>

              {/* Pembahasan */}
              {form.pembahasan && (
                <div className="bg-blue-50 dark:bg-blue-900/10 rounded-lg p-3 text-xs">
                  <strong>📝 Pembahasan:</strong>
                  <p className="mt-1">{form.pembahasan}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
