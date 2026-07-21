import { useState, useEffect, useRef, useCallback } from 'react'
import { collection, getDocs, query, where, doc, getDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { Download, Loader2, Printer, School } from 'lucide-react'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

interface Kelas { id: string; nama: string; jurusan: string; tingkat: string; tahunAjaran: string }
interface Siswa { id: string; nama: string; nis?: string; kelasId: string }
interface Mapel { id: string; nama: string }
interface Nilai { id: string; siswaId: string; mapelId: string; semester: string; tugas: number; uts: number; uas: number; akhir: number; grade: string }
interface RaporData {
  siswa: Siswa
  nilai: Nilai[]
  mapelMap: Record<string, string>
}

const DEFAULT_TTD: Record<string, string> = {
  kepalaSekolah: 'Kepala Sekolah',
  waliKelas: 'Wali Kelas',
}

const SEMESTER = ['Ganjil', 'Genap']

export default function RaporPage() {
  const [kelasList, setKelasList] = useState<Kelas[]>([])
  const [selectedKelas, setSelectedKelas] = useState('')
  const [selectedSemester, setSelectedSemester] = useState(SEMESTER[0])
  const [tahunAjaran, setTahunAjaran] = useState('')
  const [siswaList, setSiswaList] = useState<Siswa[]>([])
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState<string | null>(null)
  const [sekolah, setSekolah] = useState<Record<string, string>>({})
  const raporRef = useRef<HTMLDivElement>(null)

  // Load kelas & sekolah
  useEffect(() => {
    Promise.all([
      getDocs(collection(db, 'kelas')),
      getDoc(doc(db, 'pengaturan', 'sekolah')).catch(() => null),
    ]).then(([kelasSnap, sekolahSnap]) => {
      const kls = kelasSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Kelas))
      setKelasList(kls.sort((a, b) => a.nama.localeCompare(b.nama)))
      if (sekolahSnap?.exists()) setSekolah(sekolahSnap.data() as Record<string, string>)
    })
  }, [])

  // Load siswa saat kelas dipilih
  useEffect(() => {
    if (!selectedKelas) { setSiswaList([]); return }
    setLoading(true)
    getDocs(query(collection(db, 'siswa'), where('kelasId', '==', selectedKelas)))
      .then((snap) => {
        setSiswaList(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Siswa)))
      })
      .finally(() => setLoading(false))
  }, [selectedKelas])

  const generateRapor = useCallback(async (siswa: Siswa): Promise<{ pdf: jsPDF; siswa: Siswa; error?: string } | { pdf: null; siswa: Siswa; error: string }> => {
    try {
      // Get nilai
      const nilaiSnap = await getDocs(query(
        collection(db, 'nilai'),
        where('siswaId', '==', siswa.id),
        where('semester', '==', selectedSemester),
      ))
      const nilaiList: Nilai[] = nilaiSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Nilai))

      // Get mapel names
      const mapelSnap = await getDocs(collection(db, 'mataPelajaran'))
      const mapelMap: Record<string, string> = {}
      mapelSnap.docs.forEach((d) => { mapelMap[d.id] = d.data().nama })

      const namaSekolah = (sekolah as any).nama || 'SMK YPM 14 Sumobito'
      const kelasNama = kelasList.find((k) => k.id === selectedKelas)?.nama || '-'
      const kepalaSekolah = (sekolah as any).kepalaSekolah || 'Kepala Sekolah'
      const waliKelas = DEFAULT_TTD.waliKelas

      // Build PDF
      const pdf = new jsPDF('p', 'mm', 'a4')
      const pageW = 210
      const margin = 20
      const contentW = pageW - margin * 2
      let y = margin

      const line = (h = 5) => { y += h }
      const text = (t: string, opts?: { bold?: boolean; size?: number; align?: 'left' | 'center' | 'right' }) => {
        pdf.setFontSize(opts?.size || 10)
        pdf.setFont('helvetica', opts?.bold ? 'bold' : 'normal')
        if (opts?.align === 'center') pdf.text(t, pageW / 2, y, { align: 'center' })
        else if (opts?.align === 'right') pdf.text(t, pageW - margin, y, { align: 'right' })
        else pdf.text(t, margin, y)
      }

      // === Header ===
      text(namaSekolah, { bold: true, size: 14, align: 'center' })
      line(6)
      text('DAFTAR NILAI RAPOR', { bold: true, size: 12, align: 'center' })
      line(8)

      // === Identity ===
      pdf.setFontSize(10)
      pdf.setFont('helvetica', 'normal')
      const identity = [
        ['Nama Siswa', siswa.nama],
        ['NIS', siswa.nis || '-'],
        ['Kelas', kelasNama],
        ['Semester', selectedSemester],
      ]
      identity.forEach(([label, value]) => {
        pdf.text(label + ' :', margin, y)
        pdf.text(value, margin + 50, y)
        line(6)
      })
      line(4)

      // === Nilai Table ===
      const cols = ['No', 'Mata Pelajaran', 'Tugas', 'UTS', 'UAS', 'Akhir', 'Grade']
      const colW = [8, contentW - 8 - 60, 16, 14, 14, 14, 14]
      const rowH = 7
      let x = margin

      // Table header
      pdf.setFillColor(240, 240, 240)
      cols.forEach((c, i) => {
        pdf.rect(x, y - 5, colW[i], rowH, 'F')
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(9)
        pdf.text(c, x + 1, y)
        x += colW[i]
      })
      line(rowH)

      // Table rows
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(9)
      let no = 1
      for (const n of nilaiList) {
        x = margin
        const mapelNama = mapelMap[n.mapelId] || n.mapelId
        const cells = [no.toString(), mapelNama, n.tugas.toString(), n.uts.toString(), n.uas.toString(), n.akhir.toString(), n.grade]
        cells.forEach((cell, ci) => {
          pdf.text(cell, x + 1, y - 6 + rowH)
          x += colW[ci]
        })
        line(rowH)
        no++

        // Page break
        if (y > 270) {
          pdf.addPage()
          y = margin
          // Re-draw header
          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(9)
          x = margin
          cols.forEach((c, i) => {
            pdf.text(c, x + 1, y)
            x += colW[i]
          })
          line(rowH)
          pdf.setFont('helvetica', 'normal')
        }
      }

      // === Summary ===
      line(8)
      if (nilaiList.length > 0) {
        const avg = Math.round(nilaiList.reduce((s, n) => s + n.akhir, 0) / nilaiList.length)
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(10)
        pdf.text(`Rata-rata: ${avg}`, margin, y)
        line(6)
      }

      // === TTD ===
      line(20)
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(10)
      pdf.text('Mengetahui,', margin + 80, y)
      line(4)
      pdf.text('Kepala Sekolah', margin + 80, y)
      line(20)
      pdf.text(kepalaSekolah, margin + 80, y)
      line(4)

      pdf.text(waliKelas, margin, y)
      line(20)
      pdf.text('____________________', margin, y)

      return { pdf, siswa }
    } catch (err: any) {
      return { pdf: null, siswa, error: err?.message || 'Gagal generate' }
    }
  }, [selectedKelas, selectedSemester, kelasList, sekolah])

  const handleGeneratePDF = async () => {
    if (!selectedKelas || siswaList.length === 0) return
    setGenerating('all')

    let success = 0
    let failed = 0

    for (let i = 0; i < siswaList.length; i++) {
      const siswa = siswaList[i]
      setGenerating(siswa.id)
      const result = await generateRapor(siswa)

      if (result.pdf) {
        const pdfName = `Rapor_${siswa.nama.replace(/\s+/g, '_')}_${selectedSemester}.pdf`
        result.pdf.save(pdfName)
        success++
      } else {
        failed++
        console.error(`Gagal: ${siswa.nama} — ${result.error}`)
      }
    }

    setGenerating(null)
    alert(`Selesai! ${success} rapor berhasil di-download${failed > 0 ? `, ${failed} gagal.` : '.'}`)
  }

  const handlePreviewPDF = async (siswa: Siswa) => {
    setGenerating(siswa.id)
    const result = await generateRapor(siswa)
    setGenerating(null)

    if (result.pdf) {
      const pdfName = `Rapor_${siswa.nama.replace(/\s+/g, '_')}_${selectedSemester}.pdf`
      result.pdf.save(pdfName)
    }
  }

  const kelas = kelasList.find((k) => k.id === selectedKelas)

  return (
    <div className="page-enter space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-zinc-100">Cetak Rapor</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
          Generate PDF raport per siswa berdasarkan nilai yang sudah diinput
        </p>
      </div>

      {/* Filter */}
      <div className="card grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="input-label">Kelas</label>
          <select
            value={selectedKelas}
            onChange={(e) => setSelectedKelas(e.target.value)}
            className="input w-full"
          >
            <option value="">— Pilih Kelas —</option>
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>{k.nama}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="input-label">Semester</label>
          <select
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(e.target.value)}
            className="input w-full"
          >
            {SEMESTER.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="flex items-end">
          <button
            onClick={handleGeneratePDF}
            disabled={!selectedKelas || siswaList.length === 0 || generating === 'all'}
            className="flex items-center gap-2 bg-brand-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-brand-700 disabled:opacity-50 transition-colors w-full justify-center"
          >
            {generating === 'all' ? (
              <><Loader2 size={16} className="animate-spin" /> Generating...</>
            ) : (
              <><Printer size={16} /> Cetak Semua ({siswaList.length})</>
            )}
          </button>
        </div>
      </div>

      {/* Siswa List */}
      {selectedKelas && (
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-slate-800 dark:text-zinc-100">
              Daftar Siswa — {kelas?.nama}
            </h3>
            <span className="text-sm text-slate-500">{siswaList.length} siswa</span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-8 text-slate-400">
              <Loader2 size={20} className="animate-spin mr-2" /> Memuat data...
            </div>
          ) : siswaList.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">Tidak ada siswa di kelas ini.</p>
          ) : (
            <div className="max-h-96 overflow-y-auto border border-line rounded-lg">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>NIS</th>
                    <th>Nama Siswa</th>
                    <th className="w-24">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {siswaList.map((siswa, i) => (
                    <tr key={siswa.id}>
                      <td className="text-slate-400">{i + 1}</td>
                      <td>{siswa.nis || '-'}</td>
                      <td className="font-medium">{siswa.nama}</td>
                      <td>
                        <button
                          onClick={() => handlePreviewPDF(siswa)}
                          disabled={generating === siswa.id}
                          className="flex items-center gap-1.5 text-brand-600 hover:text-brand-700 text-xs font-medium disabled:opacity-50"
                        >
                          {generating === siswa.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Download size={14} />
                          )}
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Hidden preview */}
      <div ref={raporRef} className="hidden" />
    </div>
  )
}
