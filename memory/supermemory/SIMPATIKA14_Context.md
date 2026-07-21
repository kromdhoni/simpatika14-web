# SIMPATIKA14 — AI Context (Supermemory)

## Project Identity
- **Nama:** Simpatika14 — Sistem Informasi Manajemen Pendidikan SMK YPM 14
- **URL:** https://simpatika14.web.app
- **Firebase Project:** simpatika14 | **Database ID:** simpatik
- **Status:** v1.0 — Semua Sprint (1–5) Selesai ✅
- **Login Test:** admin@ypm14.com / [tersimpan di .env]

## Tech Stack
React 19 / TypeScript 6 / Vite 8 (Rolldown) / Tailwind 4 / Firebase 12 (Auth, Firestore, Storage, FCM) / Zustand / Recharts / jsPDF / html2canvas / Lucide / Day.js

## Arsitektur
- SPA React + Firebase Hosting
- Firestore offline persistence (multi-tab) — database ID: `simpatik`
- PWA: custom sw.js (tanpa vite-plugin-pwa), manifest manual
- Role Auth: Firebase custom claims (KEPSEK/TU/WALIKELAS/GURU)
- Permission: dual layer — Firestore rules (server) + usePermission hook (client)
- Pagination: cursor-based (usePagedQuery — limit + startAfter)
- Theme: dark/light class-based (Zustand useTheme)

## Fitur Live (25+)
**Akademik:** Guru, Siswa, Kelas, Mapel, Jadwal, Kalender Akademik
**Pembelajaran:** Absensi, Nilai, Cetak Rapor PDF, Tugas, CBT/Ujian, Jurnal, Dokumen
**Komunikasi:** Pengumuman, Notifikasi (FCM)
**Laporan:** Rekap Absensi, Rekap Nilai, Statistik, Export CSV
**Sistem:** Pengguna, Role & Permission, Pengaturan, Backup, Import CSV, Log Aktivitas
**Lain:** Dashboard (KPI + charts), Keuangan (tersembunyi)

## Data Model (23 Collections)
users, guru, siswa, kelas, mataPelajaran, presensi, nilai, tugas, kuis (+soal, +attempt), jadwal, jurnal, dokumen, pengumuman, kalenderAkademik, activityLog, rolePermissions, pengaturan, fcmTokens, notifikasi, pembayaran, sekolah

## Role Default Permissions
- **KEPSEK:** semua (21 keys)
- **TU:** dashboard, data_guru, data_siswa, data_kelas, mapel, jadwal, kalender_akademik, absensi, pengumuman, laporan, export_data, pengaturan, manage_users, import_data, backup, log_aktivitas
- **WALIKELAS:** dashboard, data_siswa, absensi, nilai, tugas, pengumuman, jurnal, laporan
- **GURU:** dashboard, absensi, nilai, tugas, kuis, jurnal, dokumen

## Key Config & Commands
- Build: `npx vite build` (~4–7s)
- Deploy: `firebase deploy --only hosting --token <token>`
- Dev: `npx vite --host 127.0.0.1`
- Environment: Android Termux/proot (~2.5GB RAM)
- Bundle: ~2.2 MB JS (gzip 640KB), ~56 KB CSS, 2650 modules

## Known Issues & Decisions
- vite-plugin-pwa tidak kompatibel Vite 8 → custom sw.js
- Backup: skip koleksi gagal (bukan gagal total)
- Deploy Firestore rules via Console (Spark plan)
- Branding "Simpatik14" → "Simpatika14" (internal keys tetap simpatik-*)
- Keuangan page ada tapi tidak di sidebar

## PRD Lengkap
docs/PRD.md — mencakup arsitektur, data model, fitur, roadmap, trouble-shooting
