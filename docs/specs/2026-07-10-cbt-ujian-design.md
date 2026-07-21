# CBT/Ujian System — Design Spec

## Overview
Upgrade existing Kuis system with full Computer-Based Test (CBT) capabilities:
timer, student direct answers, auto-grading, question navigation, and scheduling.

## Data Model

### `kuis/{id}` — Expanded
| Field | Type | Description |
|-------|------|-------------|
| `mode` | `'latihan' \| 'ujian'` | Mode kuis: latihan biasa atau ujian CBT |
| `durasiMenit` | `number?` | Durasi ujian dalam menit (mode ujian) |
| `passingSkor` | `number?` | Passing grade percentage (contoh: 75) |
| `acakSoal` | `boolean` | Acak urutan soal untuk setiap siswa |
| `tampilkanHasil` | `boolean` | Tampilkan skor langsung setelah submit |
| `jumlahSoal` | `number` | Total soal (auto dari subcollection) |
| `mapel` | `string?` | Mata pelajaran |

### `kuis/{id}/soal/{soalId}` — Expanded
| Field | Type | Description |
|-------|------|-------------|
| `tipe` | `'pg' \| 'essay'` | Jenis soal |
| `bobot` | `number` | Bobot/skor soal (default 1) |
| `opsiD` | `string?` | Opsi ke-4 (opsional, 3 option juga valid) |

### `kuis/{id}/attempt/{attemptId}` — Expanded
| Field | Type | Description |
|-------|------|-------------|
| `jawaban` | `Record<soalId, { jawaban, status }>` | Jawaban per soal dengan status (dijawab/ragu/kosong) |
| `nis` | `string?` | NIS siswa untuk identifikasi tanpa auth |

### New collection: `siswaExam`
| Field | Type | Description |
|-------|------|-------------|
| `nis` | `string` | Nomor Induk Siswa |
| `nama` | `string` | Nama lengkap |
| `kelasId` | `string` | Kelas siswa |

## Pages & Routes

| Route | Page | Access | Description |
|-------|------|--------|-------------|
| `/kuis` | KuisListPage | Guru/KEPSEK | Filter by mode, tahun ajaran |
| `/kuis/:id` | KuisDetailPage | Guru/KEPSEK | Soal CRUD, settings, attempt list |
| `/kuis/:id/kerjakan` | ExamTakingPage | Siswa (via NIS) | Timer, navigasi, submit |
| `/siswa/kuis` | StudentExamList | Siswa | Daftar ujian tersedia |

## Exam Flow
1. Guru buat kuis mode 'ujian' → set durasi, passing skor, acak soal
2. Guru tambah soal PG (+ optional essay dengan bobot)
3. Siswa buka `/siswa/kuis` → masuk NIS + nama
4. Lihat daftar ujian aktif (berdasarkan kelas siswa)
5. Klik "Kerjakan" → timer mulai → soal tampil dengan navigasi
6. Siswa menjawab (bisa tandai ragu-ragu, navigasi prev/next, palette)
7. Submit manual ATAU auto-submit saat waktu habis
8. Skor PG otomatis dihitung → attempt disimpan → nilai masuk koleksi `nilai` (jika passing)
9. Guru lihat hasil di halaman detail kuis → export CSV

## Components to Build
- **ExamTimer**: Countdown display, auto-submit handler
- **QuestionPalette**: Mini grid of question numbers (green=answered, yellow=doubt, white=empty)
- **ExamNavigation**: Prev/Next buttons with keyboard shortcuts
- **ExamView**: Question + options display
- **AutoGradeEngine**: Calculate PG scores, update attempt + nilai

## Security
- Once submitted, attempt cannot be resubmitted
- Student cannot open same exam in multiple tabs (session check)
- Server-side timestamp verification for duration
