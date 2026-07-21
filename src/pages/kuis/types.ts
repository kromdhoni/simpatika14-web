import type { Timestamp } from 'firebase/firestore'

export type Mode = 'latihan' | 'ujian'
export type TipeSoal = 'pg' | 'essay' | 'benar-salah' | 'pg-kompleks'
export type TingkatKesulitan = 'mudah' | 'sedang' | 'sulit'
export type StatusSoal = 'aktif' | 'draft'

export interface Kuis {
  id: string
  judul: string
  kelasId: string
  kelasNama: string
  kelasList?: string[]
  deskripsi: string
  tahunAjaran?: string
  mode: Mode
  durasiMenit?: number
  passingSkor?: number
  acakSoal?: boolean
  tampilkanHasil?: boolean
  jumlahSoal?: number
  mapel?: string
  createdAt?: Timestamp
  createdByUid?: string
}

export interface Soal {
  id: string
  nomor?: number
  tipe: TipeSoal
  pertanyaan: string

  // Format BARU (v2) — array opsi
  opsi?: string[]
  jawaban?: string | string[]   // 'A' utk PG, ['A','C'] utk PG-kompleks, 'Benar' utk B/S, '' utk essay

  // Format LAMA (v1) — backward compat
  opsiA?: string
  opsiB?: string
  opsiC?: string
  opsiD?: string
  jawabanBenar?: 'A' | 'B' | 'C' | 'D'

  bobot: number
  pembahasan?: string
  imageUrl?: string
  materi?: string
  kesulitan?: TingkatKesulitan
  status?: StatusSoal
  createdAt?: Timestamp
  updatedAt?: Timestamp
}

/**
 * Helper: konversi Soal format lama (opsiA-D) ke format baru (opsi[])
 * Digunakan saat edit soal lama agar editor bisa pakai format seragam
 */
export function soalToV2(s: Soal): { opsi: string[]; jawaban: string | string[] } {
  // Jika sudah format baru, return langsung
  if (s.opsi && s.opsi.length > 0) {
    return { opsi: s.opsi, jawaban: s.jawaban ?? '' }
  }
  // Konversi dari format lama
  const opsi = [s.opsiA ?? '', s.opsiB ?? '', s.opsiC ?? '']
  if (s.opsiD) opsi.push(s.opsiD)
  return {
    opsi,
    jawaban: s.jawabanBenar ?? 'A',
  }
}

/**
 * Helper: konversi opsi[] ke format v2 untuk Firestore
 */
export function v2SoalData(soal: {
  nomor?: number
  tipe: TipeSoal
  pertanyaan: string
  opsi: string[]
  jawaban: string | string[]
  bobot: number
  pembahasan?: string
  imageUrl?: string
  materi?: string
  kesulitan?: TingkatKesulitan
  status?: StatusSoal
}): Omit<Soal, 'id'> {
  return {
    nomor: soal.nomor,
    tipe: soal.tipe,
    pertanyaan: soal.pertanyaan,
    opsi: soal.opsi,
    jawaban: soal.jawaban,
    bobot: soal.bobot,
    pembahasan: soal.pembahasan,
    imageUrl: soal.imageUrl,
    materi: soal.materi,
    kesulitan: soal.kesulitan,
    status: soal.status ?? 'aktif',
    updatedAt: new Date() as any,
  }
}

export interface Attempt {
  id: string
  siswaId: string
  siswaNama: string
  nis?: string
  jawaban?: Record<string, { jawaban: string; status: 'dijawab' | 'ragu' | 'kosong' }>
  skor: number
  totalSoal: number
  terjawab?: number
  waktuMulai?: string
  waktuSelesai: string
  status?: 'sedang' | 'selesai'
}
