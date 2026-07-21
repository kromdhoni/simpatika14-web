// Import Data Master — CSV parser untuk siswa, guru, kelas
// Mirip importSoal.ts tapi direfactor generic untuk 3 tipe data master

import { addDoc, collection } from 'firebase/firestore'
import { db } from './firebase'

export type EntityType = 'siswa' | 'guru' | 'kelas'

export interface ImportRow {
  row: number
  data: Record<string, string>
  errors: string[]
}

export interface ImportResult {
  success: number
  failed: number
  errors: { row: number; msg: string }[]
}

// === Template definitions ===

interface TemplateDef {
  label: string
  headers: string[]
  description: string
  example: string
}

export const TEMPLATES: Record<EntityType, TemplateDef> = {
  siswa: {
    label: 'Siswa',
    headers: ['nama', 'nis', 'kelasNama'],
    description: 'Import data siswa. Kolom kelasNama harus sesuai dengan yang terdaftar di menu Kelas.',
    example: 'nama,nis,kelasNama\nAhmad Fauzi,2024001,TJKT X-1\nSiti Nurhaliza,2024002,TJKT X-1',
  },
  guru: {
    label: 'Guru',
    headers: ['nama', 'nip', 'email'],
    description: 'Import data guru. NIP opsional, email untuk akun login.',
    example: 'nama,nip,email\nBudi Santoso,197001012005011001,budi@ymail.com\nDewi Sartika,,dewi@ymail.com',
  },
  kelas: {
    label: 'Kelas',
    headers: ['nama', 'tingkat', 'jurusan', 'tahunAjaran'],
    description: 'Import data kelas. Tingkat: X/XI/XII. Jurusan: TJKT/TKRO/PH/OTKP/BDP/AKL.',
    example: 'nama,tingkat,jurusan,tahunAjaran\nTJKT X-1,X,TJKT,2026/2027\nTKRO XI-1,XI,TKRO,2026/2027',
  },
}

// === Download Template ===

export function downloadTemplate(type: EntityType): void {
  const def = TEMPLATES[type]
  const csv = def.headers.join(',') + '\n' + def.example.split('\n').slice(1).join('\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `template-${type}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// === Parse CSV ===

export function parseCSV(text: string, type: EntityType): ImportRow[] {
  const def = TEMPLATES[type]
  const lines = text.trim().split('\n').map((l) => l.trim()).filter(Boolean)

  if (lines.length < 2) {
    return [{ row: 1, data: {}, errors: ['File CSV kosong atau hanya header'] }]
  }

  // Parse header (case-insensitive)
  const headerLine = lines[0].toLowerCase()
  const headers = headerLine.split(',').map((h) => h.trim())

  // Validasi header wajib
  const missingHeaders = def.headers.filter((h) => !headers.includes(h))
  if (missingHeaders.length > 0) {
    return [{ row: 1, data: {}, errors: [`Header wajib tidak ditemukan: ${missingHeaders.join(', ')}`] }]
  }

  const results: ImportRow[] = []

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i])
    const data: Record<string, string> = {}
    const errors: string[] = []

    def.headers.forEach((h, idx) => {
      const headerIdx = headers.indexOf(h)
      data[h] = headerIdx >= 0 && headerIdx < values.length ? values[headerIdx]?.trim() || '' : ''
    })

    // Validasi per tipe
    if (type === 'siswa') {
      if (!data.nama) errors.push('Nama wajib diisi')
      if (!data.nis) errors.push('NIS wajib diisi')
    }

    if (type === 'guru') {
      if (!data.nama) errors.push('Nama wajib diisi')
    }

    if (type === 'kelas') {
      if (!data.nama) errors.push('Nama kelas wajib diisi')
      if (!data.tingkat) errors.push('Tingkat wajib diisi (X/XI/XII)')
      if (!['X', 'XI', 'XII'].includes(data.tingkat)) errors.push('Tingkat harus X, XI, atau XII')
      if (!data.jurusan) errors.push('Jurusan wajib diisi')
      if (!data.tahunAjaran) errors.push('Tahun Ajaran wajib diisi')
    }

    results.push({ row: i + 1, data, errors })
  }

  return results
}

// === Batch Write ke Firestore ===

export async function batchImport(
  type: EntityType,
  rows: ImportRow[],
  onProgress?: (done: number, total: number) => void,
): Promise<ImportResult> {
  const result: ImportResult = { success: 0, failed: 0, errors: [] }

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    if (r.errors.length > 0) {
      result.failed++
      result.errors.push({ row: r.row, msg: r.errors.join('; ') })
      continue
    }

    try {
      await addDoc(collection(db, type), r.data)
      result.success++
    } catch (err: any) {
      result.failed++
      result.errors.push({ row: r.row, msg: err?.message || 'Gagal menyimpan' })
    }

    onProgress?.(i + 1, rows.length)
  }

  return result
}

// === Internal: Parse satu baris CSV (handle quoted fields) ===

function parseCSVLine(line: string): string[] {
  const values: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      values.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  values.push(current)
  return values
}
