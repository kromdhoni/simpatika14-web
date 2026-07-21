import { useState, type FormEvent } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'
import { exportToCsv } from '../../lib/exportCsv'
import { Download } from 'lucide-react'

// ASUMSI skema: transaksi umum (pemasukan/pengeluaran) — bukan hanya pembayaran siswa,
// karena detail entity /pembayaran asli tidak lagi ada di konteks ini. Sesuaikan jika beda.
interface Transaksi {
  id: string
  tanggal: string
  tipe: 'Pemasukan' | 'Pengeluaran'
  kategori: string
  jumlah: number
  keterangan: string
}

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

const emptyForm = {
  tanggal: todayStr(),
  tipe: 'Pemasukan' as Transaksi['tipe'],
  kategori: '',
  jumlah: 0,
  keterangan: '',
}

function formatRupiah(n: number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n)
}

export default function KeuanganPage() {
  const { data: list, loading } = useCollection<Transaksi>('pembayaran')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)

  function openAdd() {
    setEditingId(null)
    setForm(emptyForm)
    setModalOpen(true)
  }

  function openEdit(row: Transaksi) {
    setEditingId(row.id)
    setForm({
      tanggal: row.tanggal,
      tipe: row.tipe,
      kategori: row.kategori,
      jumlah: row.jumlah,
      keterangan: row.keterangan,
    })
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (editingId) {
      await updateDoc(doc(db, 'pembayaran', editingId), form)
    } else {
      await addDoc(collection(db, 'pembayaran'), form)
    }
    setModalOpen(false)
  }

  async function handleDelete(row: Transaksi) {
    if (confirm(`Hapus transaksi "${row.kategori}" (${formatRupiah(row.jumlah)})?`)) {
      await deleteDoc(doc(db, 'pembayaran', row.id))
    }
  }

  const sorted = [...list].sort((a, b) => b.tanggal.localeCompare(a.tanggal))
  const totalMasuk = list.filter((t) => t.tipe === 'Pemasukan').reduce((s, t) => s + t.jumlah, 0)
  const totalKeluar = list.filter((t) => t.tipe === 'Pengeluaran').reduce((s, t) => s + t.jumlah, 0)

  interface TransaksiDisplay extends Transaksi {
    jumlahDisplay: string
  }
  const displayRows: TransaksiDisplay[] = sorted.map((t) => ({ ...t, jumlahDisplay: formatRupiah(t.jumlah) }))

  function handleExport() {
    exportToCsv(
      `keuangan-${todayStr()}`,
      sorted.map((t) => ({
        Tanggal: t.tanggal,
        Tipe: t.tipe,
        Kategori: t.kategori,
        Jumlah: t.jumlah, // angka mentah (bukan format Rupiah) supaya bisa dihitung ulang di Excel
        Keterangan: t.keterangan,
      })),
    )
  }

  return (
    <div className="page-enter">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-display font-bold">Keuangan</h1>
        <div className="flex gap-2">
          <button
            onClick={handleExport}
            disabled={sorted.length === 0}
            className="border border-line dark:border-zinc-600 text-sm px-3 py-1.5 rounded-lg disabled:opacity-50 flex items-center gap-1.5 transition-all duration-150 hover:bg-black/[0.02] dark:hover:bg-white/[0.05] active:scale-[0.97]"
          >
            <Download size={14} /> Export CSV
          </button>
          <button onClick={openAdd} className="bg-brand-600 hover:bg-brand-700 active:scale-[0.97] text-white text-sm px-3 py-1.5 rounded-lg transition-all duration-150">
            + Tambah
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="tech-corners bg-white dark:bg-zinc-800 p-4 border border-line dark:border-zinc-700 transition-all duration-200 hover:shadow-md hover:-translate-y-[1px]">
          <p className="text-xs uppercase tracking-wide text-[#5b655f]">Total Pemasukan</p>
          <p className="text-2xl font-mono-data font-semibold text-brand-600 mt-1">{formatRupiah(totalMasuk)}</p>
        </div>
        <div className="tech-corners bg-white dark:bg-zinc-800 p-4 border border-line dark:border-zinc-700 transition-all duration-200 hover:shadow-md hover:-translate-y-[1px]">
          <p className="text-xs uppercase tracking-wide text-[#5b655f]">Total Pengeluaran</p>
          <p className="text-2xl font-mono-data font-semibold text-danger-500 mt-1">{formatRupiah(totalKeluar)}</p>
        </div>

      </div>

      <DataTable
        columns={[
          { key: 'tanggal', label: 'Tanggal' },
          { key: 'tipe', label: 'Tipe' },
          { key: 'kategori', label: 'Kategori' },
          { key: 'jumlahDisplay', label: 'Jumlah' },
        ]}
        rows={displayRows}
        loading={loading}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <Modal open={modalOpen} title={editingId ? 'Edit Transaksi' : 'Tambah Transaksi'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Tipe</label>
            <select
              value={form.tipe}
              onChange={(e) => setForm({ ...form, tipe: e.target.value as Transaksi['tipe'] })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            >
              <option value="Pemasukan">Pemasukan</option>
              <option value="Pengeluaran">Pengeluaran</option>
            </select>
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Tanggal</label>
            <input
              type="date"
              required
              value={form.tanggal}
              onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Kategori</label>
            <input
              required
              placeholder="SPP, Donasi, ATK, dll"
              value={form.kategori}
              onChange={(e) => setForm({ ...form, kategori: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Jumlah (Rp)</label>
            <input
              type="number"
              required
              min={0}
              value={form.jumlah}
              onChange={(e) => setForm({ ...form, jumlah: Number(e.target.value) })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <div>
            <label className="text-sm text-slate-600 dark:text-zinc-300">Keterangan</label>
            <textarea
              rows={2}
              value={form.keterangan}
              onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent"
            />
          </div>
          <button type="submit" className="w-full bg-brand-600 text-white py-2 rounded-lg font-medium">
            Simpan
          </button>
        </form>
      </Modal>
    </div>
  )
}
