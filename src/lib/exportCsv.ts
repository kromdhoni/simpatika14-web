// Export CSV native browser (Blob API) — sengaja TIDAK pakai library seperti
// SheetJS/xlsx karena per Juli 2026 SheetJS punya 2 kerentanan keamanan tanpa
// patch (Prototype Pollution & ReDoS, GHSA-4r6h-8v6p-xvw6 & GHSA-5pgg-2g8v-p4x9).
// CSV cukup untuk data tabular sederhana (presensi, keuangan, nilai) dan tetap
// terbuka normal di Excel/Google Sheets.
export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) {
    alert('Tidak ada data untuk diekspor.')
    return
  }

  const headers = Object.keys(rows[0])
  const escapeCell = (val: unknown) => {
    const str = String(val ?? '')
    // Bungkus dengan kutip jika mengandung koma, kutip, atau baris baru
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  const lines = [
    headers.join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
  ]

  // BOM UTF-8 agar karakter khusus (é, spasi non-standar, dll) tampil benar di Excel
  const csvContent = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
