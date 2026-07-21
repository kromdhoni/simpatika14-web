# Refinement Plan — UI/UX Fixes & Features

## 1. [FIX] Modal Tugas — form terpotong ke atas
**File:** `src/pages/tugas/TugasPage.tsx`
- Cari penyebab scroll/position issue saat modal tambah/edit tugas dibuka
- Pastikan `Modal` reusable punya `max-h-[90vh] overflow-y-auto` yang berfungsi
- Perbaiki jika ada CSS `fixed inset-0` tanpa scroll atau `h-screen` yang override

## 2. [UI] Rebrand "Kuis" → "CBT / Ujian"
**Files:** `src/pages/kuis/KuisPage.tsx`, `src/pages/kuis/KuisDetailPage.tsx`, menu sidebar
- Judul halaman: "Kuis" → "CBT / Ujian"
- Mode "Latihan" tetap ada secara fungsional
- Ganti nama label tombol, header, breadcrumb dari "Kuis" → "CBT" atau "Ujian"
- Mode filter: "Latihan" | "Ujian" (CBT/Ujian)

## 3. [FIX] Panel pengaturan ujian
**File:** `src/pages/kuis/KuisDetailPage.tsx`
- Debug kondisi rendering: apakah panel settings muncul untuk mode 'ujian'?
- Cek apakah state `kuis.mode` ter-update setelah save

## 4. [FIX] Tahun Ajaran dari 2026/2027
**File:** `src/lib/tahunAjaran.ts`
- Ubah `getCurrentTahunAjaran()` & `getTahunAjaranOptions()` agar selalu mulai dari 2026/2027
- Dropdown/filter juga menampilkan opsi dari 2026/2027 ke atas

## 5. [FEATURE] Pilih kelas/jenjang saat buat ujian
**File:** `src/pages/kuis/KuisDetailPage.tsx`, `src/pages/kuis/types.ts`, `src/pages/siswa/SiswaExamListPage.tsx`
- Field baru di Kuis: `kelasList: string[]` (array ID kelas) atau `jenjang: string`
- UI: multi-select checkbox per kelas + tombol "Semua X/XI/XII"
- Filter siswa berdasarkan kelas di menu siswa (`SiswaExamListPage`)
- Filter di laporan/nilai ujian berdasarkan kelas

## 6. [FEATURE] Laporan → halaman terpisah
**Files:** New: `LaporanAbsensiPage.tsx`, `LaporanNilaiPage.tsx`, `LaporanStatistikPage.tsx`, `LaporanExportPage.tsx`
**Modified:** `AppShell.tsx` (sidebar), `App.tsx` (routes)
- Pisahkan 4 tab LaporanPage menjadi halaman masing-masing
- Route: `/laporan/absensi`, `/laporan/nilai`, `/laporan/statistik`, `/laporan/export`
- Masing-masing item di sidebar
- **Retain** LaporanPage.tsx as redirect or remove

## 7. [FEATURE] Import Soal + Template
**New file:** `src/pages/kuis/ImportSoalModal.tsx` atau inline di KuisDetailPage
- Template download: Excel (.xlsx) atau CSV dengan format:
  ```
  No | Tipe | Pertanyaan | Opsi A | Opsi B | Opsi C | Opsi D | Jawaban | Bobot
  ```
- Import: parse file dan batch write ke Firestore
- Validation (tipe PG harus punya kunci, essay tidak perlu opsi)

## 8. [FIX] Dark mode menyeluruh
- Audit setiap halaman yang masih pakai warna hardcoded (`text-gray-900`, `bg-white`, dll)
- Ganti dengan semantic Tailwind classes: `dark:bg-gray-900`, `dark:text-gray-100`, dll
- Fokus pada halaman yang belum: Pengguna, Role, Backup, Log, Pengaturan, dll

## 9. [SARAN] Rekomendasi fitur & optimasi
- Setelah implementasi di atas, berikan rekomendasi
