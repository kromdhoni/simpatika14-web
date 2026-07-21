import type { Soal, TipeSoal } from '../pages/kuis/types'

const TEMPLATE_HEADER = 'pertanyaan,opsiA,opsiB,opsiC,opsiD,jawabanBenar,tipe,bobot'

export function downloadSoalTemplate() {
  const exampleRows = [
    ['Ibukota Indonesia adalah...', 'Jakarta', 'Bandung', 'Surabaya', 'Medan', 'A', 'pg', '2'],
    ['Siapa presiden pertama RI?', 'Soekarno', 'Hatta', 'Suharto', 'SBY', 'A', 'pg', '2'],
    ['Jelaskan penyebab Perang Diponegoro!', '', '', '', '', '', 'essay', '5'],
  ]
  const csvContent = [
    TEMPLATE_HEADER,
    ...exampleRows.map((r) => r.map((c) => `"${c}"`).join(',')),
    '', // blank row
    '# Petunjuk:',
    '# - Kolom wajib: pertanyaan, tipe',
    '# - Untuk PG: opsiA, opsiB, opsiC wajib; opsiD opsional; jawabanBenar = A/B/C/D',
    '# - Untuk Essay: opsi* & jawabanBenar diabaikan (bisa dikosongkan)',
    '# - bobot: angka (default 1)',
  ].join('\n')

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'template-import-soal.csv'
  a.click()
  URL.revokeObjectURL(url)
}

export interface ImportResult {
  success: number
  errors: { baris: number; pesan: string }[]
}

export function parseSoalCSV(content: string): { soal: Omit<Soal, 'id'>[]; errors: ImportResult['errors'] } {
  const lines = content.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#'))
  const errors: ImportResult['errors'] = []
  const soal: Omit<Soal, 'id'>[] = []

  if (lines.length < 2) {
    errors.push({ baris: 0, pesan: 'CSV kosong atau hanya header.' })
    return { soal, errors }
  }

  // Parse header
  const header = lines[0].toLowerCase().split(',').map((h) => h.trim().replace(/^"|"$/g, ''))
  const colIdx: Record<string, number> = {}
  header.forEach((h, i) => { colIdx[h] = i })

  const required = ['pertanyaan', 'tipe']
  for (const col of required) {
    if (!(col in colIdx)) {
      errors.push({ baris: 0, pesan: `Kolom "${col}" tidak ditemukan di header.` })
      return { soal, errors }
    }
  }

  for (let i = 1; i < lines.length; i++) {
    const raw = lines[i]
    // Parse CSV with quote handling
    const values = parseCSVLine(raw)
    const baris = i + 1

    const get = (col: string): string => {
      const idx = colIdx[col]
      return idx !== undefined ? (values[idx] || '').trim() : ''
    }

    const pertanyaan = get('pertanyaan')
    const tipeRaw = get('tipe').toLowerCase()
    if (!pertanyaan) {
      errors.push({ baris, pesan: 'Pertanyaan kosong.' })
      continue
    }

    const tipe: TipeSoal = tipeRaw === 'pg' || tipeRaw === 'essay' ? tipeRaw : 'pg'
    const bobot = Math.max(1, parseInt(get('bobot'), 10) || 1)

    if (tipe === 'pg') {
      const a = get('opsia')
      const b = get('opsib')
      const c = get('opsic')
      const d = get('opsid')
      const jawabanRaw = get('jawabanbenar').toUpperCase()
      const jawabanBenar = (['A', 'B', 'C', 'D'] as const).includes(jawabanRaw as any)
        ? (jawabanRaw as 'A' | 'B' | 'C' | 'D')
        : 'A'

      if (!a || !b || !c) {
        errors.push({ baris, pesan: 'PG harus memiliki opsiA, opsiB, opsiC (opsiD opsional).' })
        continue
      }

      soal.push({
        pertanyaan,
        opsiA: a,
        opsiB: b,
        opsiC: c,
        opsiD: d || '',
        jawabanBenar,
        tipe: 'pg',
        bobot,
      })
    } else {
      soal.push({
        pertanyaan,
        opsiA: '',
        opsiB: '',
        opsiC: '',
        opsiD: '',
        jawabanBenar: 'A',
        tipe: 'essay',
        bobot,
      })
    }
  }

  return { soal, errors }
}

/** Simple CSV line parser that handles quoted fields */
function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuote = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuote) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"'
          i++ // skip escaped quote
        } else {
          inQuote = false
        }
      } else {
        current += ch
      }
    } else {
      if (ch === '"') {
        inQuote = true
      } else if (ch === ',') {
        result.push(current)
        current = ''
      } else {
        current += ch
      }
    }
  }
  result.push(current)
  return result
}
