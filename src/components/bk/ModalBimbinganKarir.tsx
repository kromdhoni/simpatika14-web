import { useState, useEffect, type FormEvent } from 'react'
import { collection, addDoc, doc, updateDoc, Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { logActivity } from '../../lib/activityLog'
import { useAuthStore } from '../../store/authStore'
import Modal from '../Modal'

// ─── Types ───────────────────────────────────────────────

export interface BimbinganKarirForm {
  siswaId: string
  siswaNama: string
  kelasId: string
  tanggal: string
  topik: 'Karir' | 'Kuliah' | 'Pekerjaan' | 'Minat Bakat' | 'Lainnya'
  rekomendasi: string
  tindakLanjut: string
}

export interface BimbinganKarirData {
  id: string
  siswaId: string
  siswaNama: string
  kelasId: string
  tanggal: Timestamp
  topik: BimbinganKarirForm['topik']
  rekomendasi: string
  tindakLanjut: string
  dicatatOleh: string
  createdAt: Timestamp
}

interface SiswaOption {
  id: string
  nama: string
  kelasId: string
}

const TOPIK_OPTIONS: BimbinganKarirForm['topik'][] = [
  'Karir',
  'Kuliah',
  'Pekerjaan',
  'Minat Bakat',
  'Lainnya',
]

interface Props {
  open: boolean
  onClose: () => void
  onSaved: () => void
  editData?: BimbinganKarirData | null
  siswaList: SiswaOption[]
}

// ─── Default form state ─────────────────────────────────

const defaultForm: BimbinganKarirForm = {
  siswaId: '',
  siswaNama: '',
  kelasId: '',
  tanggal: new Date().toISOString().slice(0, 10),
  topik: 'Karir',
  rekomendasi: '',
  tindakLanjut: '',
}

// ─── Component ─────────────────────────────────────────

export default function ModalBimbinganKarir({
  open,
  onClose,
  onSaved,
  editData,
  siswaList,
}: Props) {
  const user = useAuthStore((s) => s.user)
  const [form, setForm] = useState<BimbinganKarirForm>(defaultForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Reset form when modal opens/closes or editData changes
  useEffect(() => {
    if (open) {
      if (editData) {
        setForm({
          siswaId: editData.siswaId,
          siswaNama: editData.siswaNama,
          kelasId: editData.kelasId,
          tanggal: editData.tanggal.toDate?.()?.toISOString?.()?.slice(0, 10) || '',
          topik: editData.topik,
          rekomendasi: editData.rekomendasi,
          tindakLanjut: editData.tindakLanjut,
        })
      } else {
        setForm({ ...defaultForm, tanggal: new Date().toISOString().slice(0, 10) })
      }
      setError(null)
    }
  }, [open, editData])

  function handleSiswaChange(siswaId: string) {
    const siswa = siswaList.find((s) => s.id === siswaId)
    setForm({
      ...form,
      siswaId,
      siswaNama: siswa?.nama || '',
      kelasId: siswa?.kelasId || '',
    })
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!form.siswaId || !form.tanggal) return
    setSaving(true)
    setError(null)

    try {
      const payload = {
        siswaId: form.siswaId,
        siswaNama: form.siswaNama,
        kelasId: form.kelasId,
        tanggal: Timestamp.fromDate(new Date(form.tanggal)),
        topik: form.topik,
        rekomendasi: form.rekomendasi,
        tindakLanjut: form.tindakLanjut,
        dicatatOleh: user?.nama || '',
        createdAt: Timestamp.now(),
      }

      if (editData) {
        await updateDoc(doc(db, 'bkBimbinganKarir', editData.id), payload)
        await logActivity('update_bimbingan_karir', `Update sesi bimbingan karir: ${form.siswaNama} — ${form.topik}`)
      } else {
        await addDoc(collection(db, 'bkBimbinganKarir'), payload)
        await logActivity('create_bimbingan_karir', `Catat sesi bimbingan karir: ${form.siswaNama} — ${form.topik}`)
      }

      onSaved()
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan data bimbingan karir')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      title={editData ? 'Edit Sesi Bimbingan' : 'Catat Sesi Bimbingan'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Pilih Siswa */}
        <div>
          <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">
            Siswa
          </label>
          <select
            required
            value={form.siswaId}
            onChange={(e) => handleSiswaChange(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
          >
            <option value="">Pilih Siswa</option>
            {siswaList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nama}
              </option>
            ))}
          </select>
        </div>

        {/* Tanggal */}
        <div>
          <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">
            Tanggal
          </label>
          <input
            type="date"
            required
            value={form.tanggal}
            onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
          />
        </div>

        {/* Topik */}
        <div>
          <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">
            Topik Bimbingan
          </label>
          <select
            value={form.topik}
            onChange={(e) => setForm({ ...form, topik: e.target.value as BimbinganKarirForm['topik'] })}
            className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
          >
            {TOPIK_OPTIONS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        {/* Rekomendasi */}
        <div>
          <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">
            Rekomendasi
          </label>
          <textarea
            rows={3}
            value={form.rekomendasi}
            onChange={(e) => setForm({ ...form, rekomendasi: e.target.value })}
            placeholder="Rekomendasi untuk siswa..."
            className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm resize-none"
          />
        </div>

        {/* Tindak Lanjut */}
        <div>
          <label className="text-sm font-medium text-slate-600 dark:text-zinc-300 block mb-1">
            Tindak Lanjut
          </label>
          <textarea
            rows={3}
            value={form.tindakLanjut}
            onChange={(e) => setForm({ ...form, tindakLanjut: e.target.value })}
            placeholder="Rencana tindak lanjut..."
            className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm resize-none"
          />
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-300 dark:border-red-800 rounded-lg p-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={saving}
          className="w-full bg-brand-600 text-white py-2.5 rounded-lg font-medium text-sm hover:bg-brand-700 disabled:opacity-50 transition-colors"
        >
          {saving ? 'Menyimpan...' : editData ? 'Simpan Perubahan' : 'Catat Sesi'}
        </button>
      </form>
    </Modal>
  )
}
