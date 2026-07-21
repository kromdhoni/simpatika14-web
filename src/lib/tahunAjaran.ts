// Tahun ajaran Indonesia umumnya Juli–Juni. Field ini ditambahkan ke Kelas
// (bukan Siswa) supaya saat kenaikan kelas, kelas TAHUN LAMA tetap ada sebagai
// arsip (siswa yang sudah lulus/naik tidak "hilang" datanya), dan kelas baru
// dibuat sebagai dokumen baru untuk tahun ajaran berikutnya.
// Tahun ajaran mulai dari 2026/2027
const MIN_YEAR = 2026

export function getCurrentTahunAjaran(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1 // 1-12
  const ta = month >= 7 ? `${year}/${year + 1}` : `${year - 1}/${year}`
  return ta >= `${MIN_YEAR}/${MIN_YEAR + 1}` ? ta : `${MIN_YEAR}/${MIN_YEAR + 1}`
}

// Menghasilkan beberapa opsi tahun ajaran, mulai dari 2026/2027 ke atas.
export function getTahunAjaranOptions(): string[] {
  const current = getCurrentTahunAjaran()
  const [startYear] = current.split('/').map(Number)
  const options: string[] = []
  // Mulai dari MIN_YEAR hingga startYear + 1
  for (let y = MIN_YEAR; y <= startYear + 1; y++) {
    options.push(`${y}/${y + 1}`)
  }
  return options
}
