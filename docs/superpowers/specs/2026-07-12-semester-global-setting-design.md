# Design Spec — Semester Global Setting

## Ringkasan
Menambahkan pengaturan semester (Ganjil/Genap) ke halaman Pengaturan, mengganti hardcoded "Genap" di AppShell dengan nilai dinamis, dan auto-fill semester di fitur terkait.

## Storage
- **Dokumen baru**: `pengaturan/semester` → `{ value: "ganjil" | "genap" }`
- File utility: `src/lib/semester.ts` — `getCurrentSemester()`, `getSemesterLabel()`, `getSemesterOptions()`

## File yang Diubah

| File | Perubahan |
|------|-----------|
| `src/lib/semester.ts` | **CREATE** — utility functions |
| `src/lib/tahunAjaran.ts` | Tambah export `getCurrentSemester()` (logic kalkulasi berdasarkan bulan) |
| `src/pages/pengaturan/PengaturanPage.tsx` | Tambah section Semester Aktif (select + simpan) |
| `src/layouts/AppShell.tsx` | Ganti hardcoded "Genap" → baca dari Firestore |
| `src/pages/nilai/NilaiPage.tsx` | Auto-fill semester dari global (override manual tetap bisa) |
| `src/pages/rapor/RaporPage.tsx` | Default semester dari global |
| `src/pages/laporan/LaporanNilaiPage.tsx` | Default semester dari global |
| `src/pages/kalender-akademik/KalenderAkademikPage.tsx` | Default semester dari global |

## Alur Data
1. Admin set semester di Pengaturan → simpan ke `pengaturan/semester`
2. AppShell baca dokumen, tampilkan dinamis (fallback `getCurrentSemester()`)
3. Fitur lain baca via hook/effect, auto-fill di form
