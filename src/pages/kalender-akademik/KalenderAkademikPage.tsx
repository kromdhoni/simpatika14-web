import { useState, useEffect, useMemo, useCallback } from 'react'
import { collection, addDoc, updateDoc, deleteDoc, doc, query, orderBy, getDocs, serverTimestamp, Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useCollection } from '../../lib/useCollection'
import { Calendar, Plus, ChevronLeft, ChevronRight, Trash2, Edit3, X, Save, AlertCircle, Database } from 'lucide-react'
import dayjs from 'dayjs'

/* ========== Types ========== */

interface EventAkademik {
  id: string
  judul: string
  tanggalMulai: string
  tanggalSelesai: string
  jenis: 'semester' | 'uts' | 'uas' | 'libur' | 'kegiatan'
  tahunAjaran: string
  semester: 'ganjil' | 'genap'
  keterangan?: string
}

const JENIS_EVENT = [
  { value: 'semester', label: 'Semester', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  { value: 'uts', label: 'UTS', color: 'bg-amber-100 text-amber-700 border-amber-200' },
  { value: 'uas', label: 'UAS', color: 'bg-red-100 text-red-700 border-red-200' },
  { value: 'libur', label: 'Libur', color: 'bg-green-100 text-green-700 border-green-200' },
  { value: 'kegiatan', label: 'Kegiatan', color: 'bg-purple-100 text-purple-700 border-purple-200' },
] as const

const JENIS_COLOR: Record<string, { bg: string; text: string; border: string }> = {
  semester: { bg: '#dbeafe', text: '#1d4ed8', border: '#bfdbfe' },
  uts: { bg: '#fef3c7', text: '#b45309', border: '#fde68a' },
  uas: { bg: '#fee2e2', text: '#b91c1c', border: '#fecaca' },
  libur: { bg: '#dcfce7', text: '#15803d', border: '#bbf7d0' },
  kegiatan: { bg: '#f3e8ff', text: '#7e22ce', border: '#e9d5ff' },
}

/* ========== Data Kalender YPM 2026/2027 ========== */

interface SeedEvent {
  judul: string
  tanggalMulai: string
  tanggalSelesai: string
  jenis: EventAkademik['jenis']
  semester: 'ganjil' | 'genap'
  keterangan?: string
}

const YPM_EVENTS_2026_2027: SeedEvent[] = [
  // === SEMESTER GANJIL ===
  { judul: 'Hari Pertama Masuk Sekolah', tanggalMulai: '2026-07-20', tanggalSelesai: '2026-07-20', jenis: 'semester', semester: 'ganjil' },
  { judul: 'IBC (Introduction To Basic Competencies)', tanggalMulai: '2026-07-20', tanggalSelesai: '2026-09-25', jenis: 'semester', semester: 'ganjil' },
  { judul: 'Tryout 1 TKA Lokal', tanggalMulai: '2026-07-31', tanggalSelesai: '2026-07-31', jenis: 'uts', semester: 'ganjil' },
  { judul: 'Maulid Nabi di Masjid', tanggalMulai: '2026-07-25', tanggalSelesai: '2026-07-25', jenis: 'kegiatan', semester: 'ganjil' },
  { judul: 'Tryout 2 TKA Lokal', tanggalMulai: '2026-08-24', tanggalSelesai: '2026-08-24', jenis: 'uts', semester: 'ganjil' },
  { judul: 'Lomba Peringatan HUT RI', tanggalMulai: '2026-08-18', tanggalSelesai: '2026-08-21', jenis: 'kegiatan', semester: 'ganjil' },
  { judul: 'Haul ke-22 KH. Munir Hasyim Latief', tanggalMulai: '2026-08-22', tanggalSelesai: '2026-08-22', jenis: 'kegiatan', semester: 'ganjil' },
  { judul: 'Pelaksanaan Survei Lingkungan Belajar (Sulingjar)', tanggalMulai: '2026-08-03', tanggalSelesai: '2026-08-31', jenis: 'kegiatan', semester: 'ganjil' },
  { judul: 'Simulasi TKA (Kemendikbud)', tanggalMulai: '2026-09-21', tanggalSelesai: '2026-09-27', jenis: 'uts', semester: 'ganjil' },
  { judul: 'Gladi Bersih TKA (Kemendikbud)', tanggalMulai: '2026-10-05', tanggalSelesai: '2026-10-18', jenis: 'uts', semester: 'ganjil' },
  { judul: 'Pelaksanaan TKA (Kemendikbud) Gel. 1', tanggalMulai: '2026-10-26', tanggalSelesai: '2026-10-29', jenis: 'uts', semester: 'ganjil' },
  { judul: 'Pelaksanaan TKA (Kemendikbud) Gel. 2', tanggalMulai: '2026-11-02', tanggalSelesai: '2026-11-05', jenis: 'uts', semester: 'ganjil' },
  { judul: 'Sumatif Akhir Semester (SAS) Gasal', tanggalMulai: '2026-12-07', tanggalSelesai: '2026-12-12', jenis: 'uas', semester: 'ganjil' },
  { judul: 'Pameran Hasil Produk Siswa (Efektif Fakultatif)', tanggalMulai: '2026-12-14', tanggalSelesai: '2026-12-17', jenis: 'kegiatan', semester: 'ganjil' },
  { judul: 'Pekan Praktik KPI & BTQ Gasal', tanggalMulai: '2026-12-18', tanggalSelesai: '2026-12-23', jenis: 'kegiatan', semester: 'ganjil' },
  { judul: 'Pembagian Rapor Semester Gasal', tanggalMulai: '2026-12-25', tanggalSelesai: '2026-12-25', jenis: 'semester', semester: 'ganjil' },
  { judul: 'Libur Semester Gasal', tanggalMulai: '2026-12-26', tanggalSelesai: '2027-01-06', jenis: 'libur', semester: 'ganjil' },
  // === SEMESTER GENAP ===
  { judul: 'KBM Ramadhan 1448H (Efektif Fakultatif)', tanggalMulai: '2027-02-08', tanggalSelesai: '2027-02-27', jenis: 'kegiatan', semester: 'genap' },
  { judul: 'Uji Praktik Agama', tanggalMulai: '2027-02-28', tanggalSelesai: '2027-03-02', jenis: 'kegiatan', semester: 'genap' },
  { judul: 'Sumatif Tengah Semester (STS) Genap', tanggalMulai: '2027-03-29', tanggalSelesai: '2027-04-03', jenis: 'uts', semester: 'genap' },
  { judul: 'Penilaian Sumatif Akhir Jenjang (PSAJ)', tanggalMulai: '2027-04-05', tanggalSelesai: '2027-04-12', jenis: 'uas', semester: 'genap' },
  { judul: 'Uji Kompetensi Keahlian (UKK)', tanggalMulai: '2027-04-19', tanggalSelesai: '2027-05-15', jenis: 'uas', semester: 'genap' },
  { judul: 'Sumatif Akhir Semester (SAS) Genap', tanggalMulai: '2027-05-31', tanggalSelesai: '2027-06-07', jenis: 'uas', semester: 'genap' },
  { judul: 'Pekan Praktik KPI & BTQ Genap', tanggalMulai: '2027-06-08', tanggalSelesai: '2027-06-12', jenis: 'kegiatan', semester: 'genap' },
  { judul: 'Vocational Visit / Unjuk Karya Siswa SMK', tanggalMulai: '2027-06-14', tanggalSelesai: '2027-06-18', jenis: 'kegiatan', semester: 'genap' },
  { judul: 'Pembagian Rapor Semester Genap', tanggalMulai: '2027-06-19', tanggalSelesai: '2027-06-19', jenis: 'semester', semester: 'genap' },
  { judul: 'Libur Semester Genap', tanggalMulai: '2027-06-21', tanggalSelesai: '2027-07-06', jenis: 'libur', semester: 'genap' },
]

/* ========== Sub-komponen ========== */

function KalenderCell({ date, events, monthStart }: { date: dayjs.Dayjs; events: EventAkademik[]; monthStart: dayjs.Dayjs }) {
  const isToday = date.isSame(dayjs(), 'day')
  const isCurrentMonth = date.month() === monthStart.month()
  const isWeekend = date.day() === 0 || date.day() === 6
  const dateStr = date.format('YYYY-MM-DD')
  const dayEvents = events.filter((e) => dateStr >= e.tanggalMulai && dateStr <= e.tanggalSelesai)

  return (
    <div className={`min-h-[72px] p-1 rounded-lg border text-xs transition-all ${
      isToday
        ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-900/10 dark:border-brand-400'
        : isWeekend
          ? 'border-slate-100 dark:border-zinc-700/30 bg-slate-50/50 dark:bg-zinc-800/30'
          : 'border-slate-100 dark:border-zinc-700/30'
    } ${!isCurrentMonth ? 'opacity-30' : ''}`}>
      <div className={`font-semibold text-center leading-relaxed ${
        isToday ? 'text-brand-600 dark:text-brand-400' : 'text-slate-500 dark:text-zinc-400'
      }`}>
        {date.format('D')}
      </div>
      <div className="space-y-0.5 mt-0.5 max-h-[44px] overflow-hidden">
        {dayEvents.slice(0, 2).map((ev) => {
          const c = JENIS_COLOR[ev.jenis] || JENIS_COLOR.kegiatan
          return (
            <div key={ev.id} className="text-[8px] leading-tight px-1 py-0.5 rounded truncate font-medium"
              style={{ backgroundColor: c.bg, color: c.text }}>
              {ev.judul}
            </div>
          )
        })}
        {dayEvents.length > 2 && (
          <div className="text-[8px] text-slate-400 dark:text-zinc-500 text-center">
            +{dayEvents.length - 2} lagi
          </div>
        )}
      </div>
    </div>
  )
}

/* ========== Main Page ========== */

export default function KalenderAkademikPage() {
  const { data: events, loading } = useCollection<EventAkademik>('kalenderAkademik')

  const [selectedMonth, setSelectedMonth] = useState(dayjs())
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<EventAkademik | null>(null)
  const [form, setForm] = useState({
    judul: '',
    tanggalMulai: '',
    tanggalSelesai: '',
    jenis: 'kegiatan' as EventAkademik['jenis'],
    tahunAjaran: '2026/2027',
    semester: 'ganjil' as 'ganjil' | 'genap',
    keterangan: '',
  })
  const [saving, setSaving] = useState(false)

  // Calendar grid
  const monthStart = selectedMonth.startOf('month')
  const monthEnd = selectedMonth.endOf('month')
  const startDate = monthStart.startOf('week')
  const endDate = monthEnd.endOf('week')

  const days: dayjs.Dayjs[] = []
  let d = startDate
  while (d.isBefore(endDate) || d.isSame(endDate, 'day')) {
    days.push(d)
    d = d.add(1, 'day')
  }

  const weekDays = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', "Jum", 'Sab']

  const prevMonth = () => setSelectedMonth(selectedMonth.subtract(1, 'month'))
  const nextMonth = () => setSelectedMonth(selectedMonth.add(1, 'month'))

  const openAdd = () => {
    setEditing(null)
    setForm({
      judul: '',
      tanggalMulai: selectedMonth.format('YYYY-MM-DD'),
      tanggalSelesai: selectedMonth.format('YYYY-MM-DD'),
      jenis: 'kegiatan',
      tahunAjaran: '2026/2027',
      semester: 'ganjil',
      keterangan: '',
    })
    setShowForm(true)
  }

  const openEdit = (ev: EventAkademik) => {
    setEditing(ev)
    setForm({
      judul: ev.judul,
      tanggalMulai: ev.tanggalMulai,
      tanggalSelesai: ev.tanggalSelesai,
      jenis: ev.jenis,
      tahunAjaran: ev.tahunAjaran,
      semester: ev.semester,
      keterangan: ev.keterangan || '',
    })
    setShowForm(true)
  }

  const handleSave = async () => {
    if (!form.judul || !form.tanggalMulai) return
    setSaving(true)
    try {
      const data = {
        ...form,
        tanggalSelesai: form.tanggalSelesai || form.tanggalMulai,
      }
      if (editing) {
        await updateDoc(doc(db, 'kalenderAkademik', editing.id), data)
      } else {
        await addDoc(collection(db, 'kalenderAkademik'), data)
      }
      setShowForm(false)
      setEditing(null)
    } catch (e) {
      console.error('Gagal simpan event:', e)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Hapus event ini?')) return
    try {
      await deleteDoc(doc(db, 'kalenderAkademik', id))
    } catch (e) {
      console.error('Gagal hapus:', e)
    }
  }

  // ---- Import Kalender YPM ----
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState<string | null>(null)

  const importYPMEvents = async () => {
  if (!confirm('Import semua event Kalender Akademik YPM 2026/2027? Data yang sudah ada TIDAK akan dihapus.')) return
  setImporting(true)
  setImportMsg(null)

  const existingSet = new Set(events.map((e) => e.judul))
  let count = 0
  let skipped = 0
  let errors = 0

  for (const ev of YPM_EVENTS_2026_2027) {
    if (existingSet.has(ev.judul)) {
      skipped++
      continue
    }
    try {
      const docData = {
        judul: ev.judul,
        tanggalMulai: ev.tanggalMulai,
        tanggalSelesai: ev.tanggalSelesai,
        jenis: ev.jenis,
        semester: ev.semester,
        tahunAjaran: '2026/2027',
        keterangan: ev.keterangan || '',
      }
      await addDoc(collection(db, 'kalenderAkademik'), docData)
      count++
    } catch (e) {
      errors++
      console.error('Gagal import event:', ev.judul, e)
    }
  }

  const parts: string[] = []
  if (count > 0) parts.push(`${count} event baru ditambahkan`)
  if (skipped > 0) parts.push(`${skipped} sudah ada (skip)`)
  if (errors > 0) parts.push(`${errors} gagal — cek console (F12)`)
  setImportMsg(`Import selesai! ${parts.join(', ') || 'tidak ada perubahan.'}`)
  setImporting(false)
  }

  const groupedEvents = useMemo(() => {
    const byMonth: Record<string, EventAkademik[]> = {}
    events.forEach((ev) => {
      const m = ev.tanggalMulai.slice(0, 7)
      if (!byMonth[m]) byMonth[m] = []
      byMonth[m].push(ev)
    })
    return byMonth
  }, [events])

  const currentMonthEvents = groupedEvents[selectedMonth.format('YYYY-MM')] || []

  const listEvents = [...events]
    .sort((a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai))

  return (
    <div className="page-enter space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Kalender Akademik</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Atur jadwal kegiatan akademik sekolah</p>
        </div>
        <div className="flex items-center gap-2">
          {importMsg && (
            <span className="text-xs text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-3 py-1.5 rounded-lg">
              {importMsg}
            </span>
          )}
          <button onClick={importYPMEvents} disabled={importing}
            className="btn-secondary flex items-center gap-2 text-sm">
            <Database size={15} />
            {importing ? 'Mengimport...' : 'Import Kalender YPM 2026/2027'}
          </button>
          <button onClick={openAdd} className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={16} /> Tambah Event
          </button>
        </div>
      </div>

      {/* Kalender view */}
      <div className="card">
        {/* Navigation */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-500 dark:text-zinc-400">
              <ChevronLeft size={18} />
            </button>
            <h2 className="text-lg font-semibold text-slate-700 dark:text-zinc-200">
              {selectedMonth.format('MMMM YYYY')}
            </h2>
            <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-500 dark:text-zinc-400">
              <ChevronRight size={18} />
            </button>
            <button onClick={() => setSelectedMonth(dayjs())} className="text-xs text-brand-600 hover:text-brand-700 font-medium ml-2">
              Hari Ini
            </button>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
            {JENIS_EVENT.map((j) => (
              <span key={j.value} className={`px-2 py-0.5 rounded-full border ${j.color}`}>
                {j.label}
              </span>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="grid grid-cols-7 gap-1 mb-2">
          {weekDays.map((d) => (
            <div key={d} className="text-center text-[11px] font-semibold text-slate-400 dark:text-zinc-500 py-1">
              {d}
            </div>
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-7 gap-1">
          {days.map((day, idx) => (
            <KalenderCell key={idx} date={day} events={events} monthStart={monthStart} />
          ))}
        </div>
      </div>

      {/* Event List for this month */}
      <div className="card">
        <div className="widget-title">
          <Calendar size={16} className="text-brand-500" />
          Event — {selectedMonth.format('MMMM YYYY')}
        </div>
        {currentMonthEvents.length === 0 ? (
          <p className="text-sm text-slate-400 dark:text-zinc-500 py-3">Belum ada event.</p>
        ) : (
          <div className="space-y-2 mt-2">
            {currentMonthEvents
              .sort((a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai))
              .map((ev) => {
                const c = JENIS_COLOR[ev.jenis] || JENIS_COLOR.kegiatan
                const range = ev.tanggalMulai === ev.tanggalSelesai
                  ? dayjs(ev.tanggalMulai).format('DD MMM')
                  : `${dayjs(ev.tanggalMulai).format('DD MMM')} - ${dayjs(ev.tanggalSelesai).format('DD MMM')}`
                return (
                  <div key={ev.id} className="flex items-start gap-3 p-2.5 rounded-lg border border-slate-100 dark:border-zinc-700/30 hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition-colors">
                    <div className="w-2 h-full min-h-[2rem] rounded-full shrink-0 mt-0.5"
                      style={{ backgroundColor: c.text }} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-700 dark:text-zinc-200">{ev.judul}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                          style={{ backgroundColor: c.bg, color: c.text }}>
                          {JENIS_EVENT.find(j => j.value === ev.jenis)?.label || ev.jenis}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">{range}</p>
                      {ev.keterangan && (
                        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">{ev.keterangan}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => openEdit(ev)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-400 dark:text-zinc-500">
                        <Edit3 size={14} />
                      </button>
                      <button onClick={() => handleDelete(ev.id)} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 dark:text-zinc-500 hover:text-red-500">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                )
              })}
          </div>
        )}
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setShowForm(false)}>
          <div className="card max-w-md w-full animate-[fadeIn_0.15s_ease-out]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-800 dark:text-zinc-100">
                {editing ? 'Edit Event' : 'Tambah Event'}
              </h3>
              <button onClick={() => setShowForm(false)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-400">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="label">Judul Event *</label>
                <input value={form.judul} onChange={(e) => setForm({ ...form, judul: e.target.value })}
                  className="input" placeholder="Contoh: UTS Semester Ganjil" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Tanggal Mulai *</label>
                  <input type="date" value={form.tanggalMulai}
                    onChange={(e) => setForm({ ...form, tanggalMulai: e.target.value })}
                    className="input" />
                </div>
                <div>
                  <label className="label">Tanggal Selesai</label>
                  <input type="date" value={form.tanggalSelesai}
                    onChange={(e) => setForm({ ...form, tanggalSelesai: e.target.value })}
                    className="input" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Jenis</label>
                  <select value={form.jenis} onChange={(e) => setForm({ ...form, jenis: e.target.value as any })}
                    className="input">
                    {JENIS_EVENT.map((j) => (
                      <option key={j.value} value={j.value}>{j.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Semester</label>
                  <select value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value as any })}
                    className="input">
                    <option value="ganjil">Ganjil</option>
                    <option value="genap">Genap</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Tahun Ajaran</label>
                <select value={form.tahunAjaran} onChange={(e) => setForm({ ...form, tahunAjaran: e.target.value })}
                  className="input">
                  {['2025/2026', '2026/2027', '2027/2028'].map((ta) => (
                    <option key={ta} value={ta}>{ta}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Keterangan</label>
                <textarea value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
                  className="input min-h-[60px]" placeholder="Opsional" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setShowForm(false)} className="btn-secondary text-sm">Batal</button>
                <button onClick={handleSave} disabled={!form.judul || !form.tanggalMulai || saving}
                  className="btn-primary flex items-center gap-2 text-sm">
                  {saving ? 'Menyimpan...' : <><Save size={15} /> {editing ? 'Update' : 'Simpan'}</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* All Events Timeline */}
      <div className="card">
        <div className="widget-title">
          <Calendar size={16} className="text-brand-500" />
          Semua Event
        </div>
        {listEvents.length === 0 ? (
          <p className="text-sm text-slate-400 dark:text-zinc-500 py-3">Belum ada event kalender.</p>
        ) : (
          <div className="space-y-1 mt-2">
            {listEvents.map((ev) => {
              const c = JENIS_COLOR[ev.jenis] || JENIS_COLOR.kegiatan
              const range = ev.tanggalMulai === ev.tanggalSelesai
                ? dayjs(ev.tanggalMulai).format('DD MMM YYYY')
                : `${dayjs(ev.tanggalMulai).format('DD MMM')} - ${dayjs(ev.tanggalSelesai).format('DD MMM YYYY')}`
              return (
                <div key={ev.id} className="flex items-center gap-3 py-1.5 border-b border-slate-50 dark:border-zinc-700/30 last:border-0">
                  <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: c.text }} />
                  <span className="text-xs text-slate-400 dark:text-zinc-500 w-28 shrink-0 tabular-nums">{range}</span>
                  <span className="text-sm text-slate-700 dark:text-zinc-200 flex-1">{ev.judul}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                    style={{ backgroundColor: c.bg, color: c.text }}>
                    {JENIS_EVENT.find(j => j.value === ev.jenis)?.label || ev.jenis}
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-zinc-500">{ev.tahunAjaran} {ev.semester}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* CSS for animation */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  )
}
