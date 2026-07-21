import type { Soal } from '../pages/kuis/types'

interface GradeResult {
  skor: number
  totalBobot: number
  skorAkhir: number
  terjawab: number
}

/**
 * Auto-grade PG (pilihan ganda) questions.
 * Essay questions contribute 0 skor (manual grading).
 */
export function autoGrade(
  soalList: Soal[],
  jawaban: Record<string, { jawaban: string }>,
): GradeResult {
  let skor = 0
  let terjawab = 0

  for (const soal of soalList) {
    const j = jawaban[soal.id]
    if (!j || !j.jawaban) continue
    terjawab++
    if (soal.tipe === 'pg' && j.jawaban === soal.jawabanBenar) {
      skor += soal.bobot || 1
    }
  }

  const totalBobot = soalList.reduce((s, q) => s + (q.bobot || 1), 0)
  const skorAkhir = totalBobot > 0 ? Math.round((skor / totalBobot) * 100) : 0

  return { skor, totalBobot, skorAkhir, terjawab }
}
