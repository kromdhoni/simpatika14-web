import { useState, type FormEvent } from 'react'
import {
  addDoc, collection, deleteDoc, doc, updateDoc,
  serverTimestamp, Timestamp, query, where, getDocs, orderBy,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import { logActivity } from '../../lib/activityLog'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'

/* ========== Types ========== */

interface Barang {
  id: string
  nama: string
  kategori: string
  jumlah: number
  jumlahTersedia: number
  kondisi: 'baik' | 'rusak_ringan' | 'rusak_berat'
  lokasi: string
  tahunPerolehan: number
  deskripsi: string
  createdAt?: Timestamp
  updatedAt?: Timestamp
}

interface Peminjaman {
  id: string
  peminjam: string
  jumlah: number
  tanggalPinjam: Timestamp
  tanggalKembali: Timestamp | null
  status: 'dipinjam' | 'dikembalikan'
  catatan: string
  createdAt?: Timestamp
}

interface PeminjamanForm {
  peminjam: string
  jumlah: number
  catatan: string
}

/* ========== Data ========== */

const KATEGORI_OPTIONS = [
  'Elektronik', 'Meubelair', 'Alat Peraga', 'Alat Olahraga',
  'Perpustakaan', 'Lab Komputer', 'Lab IPA', 'Kesenian',
  'Kebersihan', 'Kendaraan', 'Lainnya',
]

const KONDISI_OPTIONS = [
  { value: 'baik', label: 'Baik' },
  { value: 'rusak_ringan', label: 'Rusak Ringan' },
  { value: 'rusak_berat', label: 'Rusak Berat' },
]

/* ========== Component ========== */

export default function InventarisPage() {
  const { data: allBarang, loading } = useCollection<Barang>('inventaris')

  // Filter state
  const [filterKategori, setFilterKategori] = useState('')
  const [search, setSearch] = useState('')

  // Modal CRUD state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [nama, setNama] = useState('')
  const [kategori, setKategori] = useState(KATEGORI_OPTIONS[0])
  const [jumlah, setJumlah] = useState(1)
  const [kondisi, setKondisi] = useState<'baik' | 'rusak_ringan' | 'rusak_berat'>('baik')
  const [lokasi, setLokasi] = useState('')
  const [tahunPerolehan, setTahunPerolehan] = useState(new Date().getFullYear())
  const [deskripsi, setDeskripsi] = useState('')

  // Modal Peminjaman state
  const [pinjamBarang, setPinjamBarang] = useState<Barang | null>(null)
  const [peminjamanList, setPeminjamanList] = useState<Peminjaman[]>([])
  const [pinjamLoading, setPinjamLoading] = useState(false)
  const [pinjamForm, setPinjamForm] = useState<PeminjamanForm>({ peminjam: '', jumlah: 1, catatan: '' })

  // Filter & search
  const filtered = allBarang
    .filter((b) => !filterKategori || b.kategori === filterKategori)
    .filter((b) => !search || b.nama.toLowerCase().includes(search.toLowerCase()) || b.lokasi.toLowerCase().includes(search.toLowerCase()))

  /* ========== CRUD ========== */

  function openAdd() {
    setEditingId(null)
    setNama('')
    setKategori(KATEGORI_OPTIONS[0])
    setJumlah(1)
    setKondisi('baik')
    setLokasi('')
    setTahunPerolehan(new Date().getFullYear())
    setDeskripsi('')
    setModalOpen(true)
  }

  function openEdit(row: Barang) {
    setEditingId(row.id)
    setNama(row.nama)
    setKategori(row.kategori)
    setJumlah(row.jumlah)
    setKondisi(row.kondisi)
    setLokasi(row.lokasi)
    setTahunPerolehan(row.tahunPerolehan)
    setDeskripsi(row.deskripsi || '')
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const payload = {
      nama,
      kategori,
      jumlah,
      jumlahTersedia: editingId ? undefined : jumlah, // isi jumlahTersedia = jumlah saat add
      kondisi,
      lokasi,
      tahunPerolehan,
      deskripsi,
      updatedAt: serverTimestamp(),
    }

    if (editingId) {
      // Untuk update, jangan set jumlahTersedia ulang
      const { jumlahTersedia: _, ...updatePayload } = payload as any
      await updateDoc(doc(db, 'inventaris', editingId), updatePayload)
      await logActivity('UPDATE', `Inventaris: ${nama} diperbarui`)
    } else {
      await addDoc(collection(db, 'inventaris'), {
        ...payload,
        jumlahTersedia: jumlah,
        createdAt: serverTimestamp(),
      })
      await logActivity('CREATE', `Inventaris: ${nama} ditambahkan`)
    }
    setModalOpen(false)
  }

  async function handleDelete(row: Barang) {
    if (confirm(`Hapus barang "${row.nama}"? Data peminjaman terkait juga akan terhapus.`)) {
      // Hapus semua peminjaman dulu
      const peminjamanSnap = await getDocs(collection(db, 'inventaris', row.id, 'peminjaman'))
      const batch = peminjamanSnap.docs.map((d) => deleteDoc(d.ref))
      await Promise.all(batch)
      await deleteDoc(doc(db, 'inventaris', row.id))
      await logActivity('DELETE', `Inventaris: ${row.nama} dihapus`)
    }
  }

  /* ========== Peminjaman ========== */

  async function openPeminjaman(barang: Barang) {
    setPinjamBarang(barang)
    setPinjamLoading(true)
    setPinjamForm({ peminjam: '', jumlah: 1, catatan: '' })

    try {
      const q = query(
        collection(db, 'inventaris', barang.id, 'peminjaman'),
        orderBy('createdAt', 'desc')
      )
      const snap = await getDocs(q)
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Peminjaman))
      setPeminjamanList(list)
    } catch {
      setPeminjamanList([])
    }
    setPinjamLoading(false)
  }

  async function handlePinjam(e: FormEvent) {
    e.preventDefault()
    if (!pinjamBarang) return

    const jumlahPinjam = pinjamForm.jumlah
    if (jumlahPinjam > pinjamBarang.jumlahTersedia) {
      alert(`Jumlah tersedia hanya ${pinjamBarang.jumlahTersedia}.`)
      return
    }

    await addDoc(collection(db, 'inventaris', pinjamBarang.id, 'peminjaman'), {
      peminjam: pinjamForm.peminjam,
      jumlah: jumlahPinjam,
      tanggalPinjam: Timestamp.now(),
      tanggalKembali: null,
      status: 'dipinjam',
      catatan: pinjamForm.catatan,
      createdAt: Timestamp.now(),
    })

    // Update jumlah tersedia
    await updateDoc(doc(db, 'inventaris', pinjamBarang.id), {
      jumlahTersedia: pinjamBarang.jumlahTersedia - jumlahPinjam,
      updatedAt: serverTimestamp(),
    })

    await logActivity('CREATE', `Inventaris: ${pinjamBarang.nama} dipinjam ${jumlahPinjam} unit oleh ${pinjamForm.peminjam}`)
    await openPeminjaman({ ...pinjamBarang, jumlahTersedia: pinjamBarang.jumlahTersedia - jumlahPinjam })
  }

  async function handleKembali(peminjaman: Peminjaman) {
    if (!pinjamBarang) return

    await updateDoc(doc(db, 'inventaris', pinjamBarang.id, 'peminjaman', peminjaman.id), {
      status: 'dikembalikan',
      tanggalKembali: Timestamp.now(),
    })

    // Kembalikan jumlah
    await updateDoc(doc(db, 'inventaris', pinjamBarang.id), {
      jumlahTersedia: pinjamBarang.jumlahTersedia + peminjaman.jumlah,
      updatedAt: serverTimestamp(),
    })

    await logActivity('UPDATE', `Inventaris: ${pinjamBarang.nama} dikembalikan ${peminjaman.jumlah} unit oleh ${peminjaman.peminjam}`)
    await openPeminjaman({ ...pinjamBarang, jumlahTersedia: pinjamBarang.jumlahTersedia + peminjaman.jumlah })
  }

  /* ========== Render ========== */

  const totalBarang = allBarang.reduce((sum, b) => sum + b.jumlah, 0)
  const totalTersedia = allBarang.reduce((sum, b) => sum + b.jumlahTersedia, 0)
  const totalDipinjam = totalBarang - totalTersedia

  return (
    <div className="page-enter space-y-4">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-display font-bold">Inventaris Barang</h1>
        <button
          onClick={openAdd}
          className="bg-brand-600 text-white text-sm px-3 py-1.5 rounded-lg hover:bg-brand-700 transition-colors"
        >
          + Tambah Barang
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-line dark:border-zinc-700 bg-white dark:bg-zinc-800 p-4">
          <div className="text-xs text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Total Barang</div>
          <div className="text-2xl font-bold mt-1">{totalBarang}</div>
        </div>
        <div className="rounded-xl border border-line dark:border-zinc-700 bg-white dark:bg-zinc-800 p-4">
          <div className="text-xs text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Tersedia</div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{totalTersedia}</div>
        </div>
        <div className="rounded-xl border border-line dark:border-zinc-700 bg-white dark:bg-zinc-800 p-4">
          <div className="text-xs text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Dipinjam</div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{totalDipinjam}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Cari nama atau lokasi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
          />
        </div>
        <div className="w-full sm:w-48">
          <select
            value={filterKategori}
            onChange={(e) => setFilterKategori(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm"
          >
            <option value="">Semua Kategori</option>
            {KATEGORI_OPTIONS.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <DataTable
        columns={[
          { key: 'nama', label: 'Nama Barang' },
          { key: 'kategori', label: 'Kategori' },
          { key: 'jumlah', label: 'Total' },
          { key: 'jumlahTersedia', label: 'Tersedia' },
          { key: 'kondisi', label: 'Kondisi' },
          { key: 'lokasi', label: 'Lokasi' },
          { key: 'tahunPerolehan', label: 'Tahun' },
        ]}
        rows={filtered}
        loading={loading}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      {/* Link ke peminjaman per barang — muncul di bawah tabel */}
      {!loading && filtered.length > 0 && (
        <div className="text-sm text-slate-500 dark:text-zinc-400">
          Klik <span className="font-semibold text-brand-600">Edit</span> pada barang untuk mengubah data, atau buka peminjaman dengan klik tombol di bawah:
        </div>
      )}

      {/* Floating row actions for Peminjaman */}
      <div className="space-y-2">
        {!loading && filtered.map((barang) => (
          <button
            key={barang.id}
            onClick={() => openPeminjaman(barang)}
            className="w-full text-left px-4 py-3 rounded-lg border border-line dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700/50 transition-colors flex items-center justify-between"
          >
            <div>
              <span className="font-medium">{barang.nama}</span>
              <span className="text-xs text-slate-400 ml-2">
                ({barang.jumlahTersedia}/{barang.jumlah} tersedia)
              </span>
            </div>
            <span className="text-xs text-brand-600 font-medium">Kelola Peminjaman &rarr;</span>
          </button>
        ))}
      </div>

      {/* ===== Modal Add/Edit ===== */}
      <Modal open={modalOpen} title={editingId ? 'Edit Barang' : 'Tambah Barang'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3 mt-3">
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">Nama Barang *</label>
            <input required value={nama} onChange={(e) => setNama(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">Kategori *</label>
            <select required value={kategori} onChange={(e) => setKategori(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm">
              {KATEGORI_OPTIONS.map((k) => (<option key={k} value={k}>{k}</option>))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">Jumlah *</label>
              <input required type="number" min={1} value={jumlah} onChange={(e) => setJumlah(Number(e.target.value))}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">Tahun Perolehan</label>
              <input type="number" min={1900} max={2099} value={tahunPerolehan} onChange={(e) => setTahunPerolehan(Number(e.target.value))}
                className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">Kondisi *</label>
            <select required value={kondisi} onChange={(e) => setKondisi(e.target.value as any)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm">
              {KONDISI_OPTIONS.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">Lokasi *</label>
            <input required value={lokasi} onChange={(e) => setLokasi(e.target.value)}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-zinc-300">Deskripsi</label>
            <textarea value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} rows={2}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-transparent text-sm resize-none" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)}
              className="px-3 py-1.5 text-sm border border-line dark:border-zinc-600 rounded-lg">Batal</button>
            <button type="submit"
              className="px-3 py-1.5 text-sm bg-brand-600 text-white rounded-lg hover:bg-brand-700">
              {editingId ? 'Simpan' : 'Tambah'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ===== Modal Peminjaman ===== */}
      <Modal
        open={pinjamBarang !== null}
        title={pinjamBarang ? `Peminjaman: ${pinjamBarang.nama}` : ''}
        onClose={() => { setPinjamBarang(null); setPeminjamanList([]) }}
      >
        {pinjamBarang && (
          <div className="space-y-4 mt-3">
            <div className="text-sm text-slate-500 dark:text-zinc-400">
              Tersedia: <span className="font-bold text-emerald-600 dark:text-emerald-400">{pinjamBarang.jumlahTersedia}</span> dari {pinjamBarang.jumlah} total
            </div>

            {/* Form Pinjam */}
            {pinjamBarang.jumlahTersedia > 0 && (
              <form onSubmit={handlePinjam} className="space-y-2 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-700/50 border border-line dark:border-zinc-600">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pinjam Barang</h4>
                <div>
                  <label className="text-xs text-slate-500">Nama Peminjam *</label>
                  <input required value={pinjamForm.peminjam} onChange={(e) => setPinjamForm({ ...pinjamForm, peminjam: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-white dark:bg-zinc-800 text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-slate-500">Jumlah *</label>
                    <input required type="number" min={1} max={pinjamBarang.jumlahTersedia} value={pinjamForm.jumlah}
                      onChange={(e) => setPinjamForm({ ...pinjamForm, jumlah: Number(e.target.value) })}
                      className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-white dark:bg-zinc-800 text-sm" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-500">Catatan</label>
                  <input value={pinjamForm.catatan} onChange={(e) => setPinjamForm({ ...pinjamForm, catatan: e.target.value })}
                    className="w-full mt-1 px-3 py-2 rounded-lg border border-line dark:border-zinc-600 bg-white dark:bg-zinc-800 text-sm" />
                </div>
                <button type="submit" className="w-full px-3 py-1.5 text-sm bg-brand-600 text-white rounded-lg hover:bg-brand-700">
                  Pinjam
                </button>
              </form>
            )}

            {/* Riwayat Peminjaman */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Riwayat Peminjaman</h4>
              {pinjamLoading ? (
                <div className="text-sm text-slate-400">Memuat...</div>
              ) : peminjamanList.length === 0 ? (
                <div className="text-sm text-slate-400">Belum ada peminjaman.</div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {peminjamanList.map((p) => (
                    <div key={p.id} className="p-3 rounded-lg border border-line dark:border-zinc-700 bg-white dark:bg-zinc-800 flex items-center justify-between">
                      <div className="text-sm">
                        <span className="font-medium">{p.peminjam}</span>
                        <span className="text-slate-400 mx-1">&middot;</span>
                        <span>{p.jumlah} unit</span>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {p.tanggalPinjam?.toDate().toLocaleDateString('id-ID')}
                          {p.status === 'dikembalikan' && p.tanggalKembali && (
                            <> &rarr; Kembali {p.tanggalKembali.toDate().toLocaleDateString('id-ID')}</>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          p.status === 'dipinjam'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                        }`}>
                          {p.status === 'dipinjam' ? 'Dipinjam' : 'Kembali'}
                        </span>
                        {p.status === 'dipinjam' && (
                          <button
                            onClick={() => handleKembali(p)}
                            className="text-xs px-2 py-1 rounded bg-brand-600 text-white hover:bg-brand-700"
                          >
                            Kembali
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
