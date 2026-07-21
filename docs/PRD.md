# Product Requirements Document (PRD)
## SIMPATIKA14 — Sistem Informasi Manajemen Pendidikan Terintegrasi

| Metadata | |
|---|---|
| **Dokumen** | PRD SIMPATIKA14 v1.0 |
| **Project ID Firebase** | `simpatika14` |
| **URL** | `https://simpatika14.web.app` |
| **Database ID** | `simpatik` |
| **Status** | ✅ **v1.0 Live & Stabil** |
| **Tanggal** | 12 Juli 2026 |

---

## 1. Ringkasan Eksekutif

SIMPATIKA14 adalah aplikasi web **Single-Page Application (SPA)** berbasis React yang berfungsi sebagai **Sistem Informasi Manajemen Pendidikan** untuk **SMK YPM 14 Sumobito, Jombang**. Aplikasi ini mencakup pengelolaan data akademik (siswa, guru, kelas, mata pelajaran), proses pembelajaran (absensi, nilai, tugas, ujian CBT), operasional sekolah (backup, import data, log aktivitas), serta fitur pendukung seperti PWA (Progressive Web App), notifikasi push, dan role-based access control (RBAC).

### 1.1 Tujuan

1. Menggantikan sistem manual/pengelolaan data terpisah menjadi satu platform terintegrasi
2. Mendigitalisasi seluruh proses administrasi akademik sekolah
3. Menyediakan akses real-time bagi guru, wali kelas, tata usaha (TU), dan kepala sekolah
4. Mendukung offline-first melalui PWA (Progressive Web App)
5. Menyediakan backup dan pemulihan data yang andal

### 1.2 Target Pengguna

| Role | Singkatan | Peran Utama |
|------|-----------|-------------|
| **KEPSEK** | Kepala Sekolah | Super admin — melihat semua data & laporan, mengelola sistem |
| **TU** | Tata Usaha | Data master (guru, siswa, kelas), backup, pengaturan, manajemen akun |
| **WALIKELAS** | Wali Kelas | Absensi, nilai, tugas, laporan kelas binaan |
| **GURU** | Guru Mata Pelajaran | Absensi, nilai, tugas, CBT/ujian sesuai mapel |

---

## 2. Arsitektur Teknis

### 2.1 Stack

| Layer | Teknologi | Versi |
|-------|-----------|-------|
| **Framework UI** | React + TypeScript | 19.2.x + 6.0.x |
| **Bundler** | Vite (Rolldown) | 8.1.x |
| **CSS** | Tailwind CSS | 4.3.x |
| **Routing** | React Router DOM | 7.18.x |
| **State Management** | Zustand | 5.x |
| **Charts** | Recharts | 3.9.x |
| **Icons** | Lucide React | 1.24.x |
| **i18n** | i18next + react-i18next | 26.x / 17.x |
| **PDF** | jsPDF + html2canvas | 4.x / 1.4.x |
| **Date Utils** | Day.js | 1.11.x |

### 2.2 Backend & Infrastructure

| Layanan | Produk Firebase | Detail |
|---------|----------------|--------|
| **Auth** | Firebase Authentication | Email/password + custom claims untuk role |
| **Database** | Cloud Firestore | Database ID `simpatik` dengan offline persistence (multi-tab) |
| **Storage** | Cloud Storage | File dokumen sekolah |
| **Hosting** | Firebase Hosting | SPA + PWA |
| **Functions** | Cloud Functions (Spark) | Cadangan untuk future use |
| **Push Notif** | Firebase Cloud Messaging (FCM) | sw.js + permission handling |
| **Plan** | Spark (Free) | Upgrade ke Blaze untuk deploy Firestore rules via CLI |

### 2.3 PWA (Progressive Web App)

| Fitur | Status | Detail |
|-------|--------|--------|
| **Service Worker** | ✅ | Custom sw.js (tanpa vite-plugin-pwa — tidak kompatibel Vite 8) |
| **Offline Fallback** | ✅ | `offline.html` — tampil saat tidak ada koneksi |
| **Install Prompt** | ✅ | Komponen PwaInstallPrompt — muncul di kanan bawah saat installable |
| **Update Notifier** | ✅ | Komponen SwUpdateNotifier — notifikasi update baru dengan tombol reload |
| **Offline Banner** | ✅ | Komponen OfflineBanner — banner kuning saat koneksi putus |
| **Icons** | ✅ | 192×192, 512×512, favicon, apple-touch-icon — dari logo sekolah |
| **Caching Strategy** | ✅ | Network-first untuk HTML, cache-first untuk static assets |
| **Manifest** | ✅ | `manifest.webmanifest` — name: Simpatika14 |

### 2.4 Keamanan

| Lapisan | Detail |
|---------|--------|
| **Authentication** | Firebase Auth (email/password) |
| **Authorization** | Firebase custom claims (`role: KEPSEK/GURU/WALIKELAS/TU`) |
| **Role-based Access** | Firestore rules + client-side permission filtering (sidebare + pages) |
| **Permission System** | Koleksi `rolePermissions` — 21 permission keys, dapat dikustomisasi per role |

---

## 3. Fitur — Daftar Lengkap

### 3.1 Akademik

| Fitur | Route | Permission Key | Deskripsi |
|-------|-------|---------------|-----------|
| **Dashboard** | `/` | — | Ringkasan KPI: total guru/siswa/kelas/mapel, jadwal hari ini, absensi, statistik donut, grafik mingguan, pengumuman, info sekolah |
| **Data Guru** | `/guru` | `data_guru` | CRUD guru, filter by status (aktif/nonaktif) |
| **Data Siswa** | `/siswa` | `data_siswa` | CRUD siswa, pagination (200/halaman) via usePagedQuery, filter by kelas |
| **Data Kelas** | `/kelas` | `data_kelas` | CRUD kelas (nama, tingkat X/XI/XII, jurusan, tahun ajaran) |
| **Mata Pelajaran** | `/mata-pelajaran` | `mapel` | CRUD mapel |
| **Jadwal** | `/jadwal` | `jadwal` | Jadwal pelajaran per hari |
| **Kalender Akademik** | `/kalender-akademik` | `kalender_akademik` | Kalender grid dengan event (Semester/UTS/UAS/Libur/Kegiatan), CRUD, filter semester & tahun ajaran |

### 3.2 Pembelajaran

| Fitur | Route | Permission Key | Deskripsi |
|-------|-------|---------------|-----------|
| **Absensi** | `/absensi` | `absensi` | Presensi harian per kelas, rekap per siswa |
| **Nilai** | `/nilai` | `nilai` | Input nilai (tugas/UTS/UAS)/akhir), grade, filter kelas+semester, pagination |
| **Cetak Rapor** | `/rapor` | `nilai` | Pilih kelas & semester → generate PDF dengan jsPDF + html2canvas. Template: header sekolah, identitas siswa, tabel nilai, rata-rata, TTD. Batch download per siswa. |
| **Tugas** | `/tugas` | `tugas` | CRUD tugas per mapel & kelas |
| **CBT / Ujian** | `/kuis` | `kuis` | Ujian berbasis komputer: buat kuis (soal pilihan ganda), siswa kerjakan, nilai otomatis |
| **Jurnal Mengajar** | `/jurnal` | `jurnal` | Jurnal harian guru (materi, kelas, pertemuan) |
| **Dokumen** | `/dokumen` | `dokumen` | Upload & download materi ajar, silabus, dll |

### 3.3 Komunikasi

| Fitur | Route | Permission Key | Deskripsi |
|-------|-------|---------------|-----------|
| **Pengumuman** | `/pengumuman` | `pengumuman` | CRUD pengumuman, ditampilkan di dashboard |
| **Notifikasi** | `/notifikasi` | — | FCM push notifications (izin ubah, pengumuman baru, dll) |

### 3.4 Laporan & Statistik

| Fitur | Route | Permission Key | Deskripsi |
|-------|-------|---------------|-----------|
| **Rekap Absensi** | `/laporan/absensi` | `laporan` | Tabel rekap kehadiran per siswa/periode |
| **Rekap Nilai** | `/laporan/nilai` | `laporan` | Rangkuman nilai per kelas/mapel |
| **Statistik** | `/laporan/statistik` | `laporan` | Grafik dan analisis data akademik |
| **Export Data** | `/laporan/export` | `export_data` | Ekspor data ke CSV (siswa, guru, presensi, nilai) |

### 3.5 Sistem & Operasional

| Fitur | Route | Permission Key | Deskripsi |
|-------|-------|---------------|-----------|
| **Manajemen Pengguna** | `/pengguna` | `manage_users` | Kelola akun user, role assignment |
| **Role & Permission** | `/role-permission` | `manage_roles` | Atur permission per role (21 permission keys), cache 5 menit |
| **Pengaturan** | `/pengaturan` | `pengaturan` | Identitas sekolah (nama, alamat, logo), tahun ajaran, semester |
| **Backup Database** | `/backup` | `backup` | Full backup Firestore (13 koleksi), download JSON, error handling per-koleksi |
| **Import Data** | `/import-master` | `import_data` | CSV import (siswa, guru, kelas), template download, preview, batch write |
| **Log Aktivitas** | `/log-aktivitas` | `log_aktivitas` | Log aktivitas CRUD terstruktur dari Firestore `activityLog` |

### 3.6 Keuangan

| Fitur | Route | Permission Key | Deskripsi |
|-------|-------|---------------|-----------|
| **Pembayaran** | `/keuangan` | — | Halaman sudah ada, tidak muncul di sidebar. Berisi manajemen pembayaran SPP/dll. |

### 3.7 Sarana & Prasarana

| Fitur | Route | Permission Key | Deskripsi |
|-------|-------|---------------|-----------|
| **Inventaris Barang** | `/inventaris` | `inventaris` | CRUD barang (nama, kategori, jumlah, kondisi, lokasi, tahun perolehan), peminjaman & pengembalian, filter kategori, statistik ketersediaan |
| **Ruangan** | `/ruangan` | — | *(coming soon)* |
| **Peminjaman** | `/peminjaman` | — | *(coming soon)* |

---

## 4. Data Model — Firestore Collections

### 4.1 Koleksi Utama

| Koleksi | Dokumen ID | Field Utama | Aturan Read | Aturan Write |
|---------|-----------|-------------|-------------|--------------|
| `users` | `{uid}` | `email, nama, role, createdAt` | auth only | admin only |
| `guru` | auto | `nama, nip, email, mapelId, status, createdAt` | staff | admin/TU |
| `siswa` | auto | `nama, nis, kelasId, kelasNama, createdAt` | staff | admin/TU |
| `kelas` | auto | `nama, tingkat, jurusan, tahunAjaran` | staff | admin/TU |
| `mataPelajaran` | auto | `nama` | staff | admin/TU |
| `presensi` | auto | `siswaId, kelasId, tanggal, status, jamMasuk, jamKeluar` | staff | staff |
| `nilai` | auto | `siswaId, mapelId, semester, kelasId, tahunAjaran, tugas, uts, uas, akhir, grade` | staff | staff |
| `tugas` | auto | `judul, mapelId, kelasId, deadline, deskripsi` | staff | staff |
| `kuis` | auto | `judul, mapelId, kelasId, waktu, dimulai, diakhiri` | staff | staff |
| `kuis/{id}/soal` | auto | `pertanyaan, opsiA-D, jawabanBenar` | staff | staff |
| `kuis/{id}/attempt` | auto | `siswaId, jawaban, nilai, selesai` | staff | staff |
| `jadwal` | auto | `hari, jamMulai, jamSelesai, mapel, kelasId, guruId, ruangan` | staff | staff |
| `jurnal` | auto | `guruId, mapelId, kelasId, materi, pertemuan, tanggal` | staff | staff |
| `dokumen` | auto | `judul, url, mapelId, kelasId, jenis` | staff | staff |
| `pengumuman` | auto | `judul, isi, tanggal, createdBy` | staff | staff |
| `kalenderAkademik` | auto | `judul, tanggalMulai, tanggalSelesai, jenis, tahunAjaran, semester, keterangan` | staff | staff |

### 4.2 Koleksi Sistem

| Koleksi | Dokumen ID | Field Utama | Aturan Read | Aturan Write |
|---------|-----------|-------------|-------------|--------------|
| `activityLog` | auto | `action, collection, docId, userId, userName, timestamp, detail` | admin | service |
| `rolePermissions` | auto | `{KEPSEK/GURU/WALIKELAS/TU}: array perm keys` | admin | admin |
| `pengaturan` | `sekolah` | `nama, alamat, npsn, akreditasi, kepalaSekolah, email, telepon, website, logo` | staff | admin/TU |
| `fcmTokens` | auto | `uid, token, device` | auth | auth |
| `notifikasi` | auto | `uid, judul, isi, read, createdAt` | auth | service |
| `pembayaran` | auto | `siswaId, nominal, status, bulan, tahun` | staff | staff |
| `inventaris` | auto | `nama, kategori, jumlah, jumlahTersedia, kondisi, lokasi, tahunPerolehan, deskripsi` | staff | admin |
| `inventaris/{id}/peminjaman` | auto | `peminjam, jumlah, tanggalPinjam, tanggalKembali, status, catatan` | staff | staff |

### 4.3 Permission Keys (22 Keys)

```
dashboard, data_guru, data_siswa, data_kelas, mapel, jadwal,
kalender_akademik, absensi, nilai, tugas, pengumuman, jurnal,
kuis, dokumen, laporan, export_data, pengaturan, manage_users,
manage_roles, backup, import_data, log_aktivitas, inventaris
```

### 4.4 Default Permission per Role

**KEPSEK**: Semua keys
**TU**: dashboard, data_guru, data_siswa, data_kelas, mapel, jadwal, kalender_akademik, absensi, pengumuman, laporan, export_data, pengaturan, manage_users, import_data, backup, log_aktivitas, inventaris
**WALIKELAS**: dashboard, data_siswa, absensi, nilai, tugas, pengumuman, jurnal, laporan
**GURU**: dashboard, absensi, nilai, tugas, kuis, jurnal, dokumen, inventaris

---

## 5. UI/UX

### 5.1 Tema & Desain

- **Dark/Light Mode**: Berbasis kelas Tailwind `dark:` — toggle via Zustand store (`useTheme`)
- **Warna Brand**: Hijau (emerald) — `#2e7d32` / `#059669`
- **Layout**: Sidebar (kiri, collapsible) + Header (atas, profile + search + notif bell) + Content (main area)
- **Responsive**: Grid system untuk desktop (lg:grid-cols-3/4) dan mobile (1-2 kolom)

### 5.2 Komponen UI Utama

| Komponen | Deskripsi |
|----------|-----------|
| `AppShell` | Layout utama: sidebar navigasi, header, content outlet |
| `KpiCard` | Card metrik dengan icon, label, value, sub, trend |
| `WidgetTitle` | Judul widget dengan icon |
| `BadgeBlue/Green/Red` | Badge status |
| `BtnPrimary/BtnSecondary` | Tombol aksi |
| `Input/Select/Textarea` | Form elements dengan dark mode |
| `PwaInstallPrompt` | Install PWA prompt (pojok kanan bawah, slide-up animation) |
| `OfflineBanner` | Banner offline (kuning, fixed) |
| `SwUpdateNotifier` | Update available notification |

### 5.3 Sidebar — Menu Navigasi

```
📊 Dashboard
📖 Akademik
  ├── Guru            (data_guru)
  ├── Siswa           (data_siswa)
  ├── Kelas           (data_kelas)
  ├── Mata Pelajaran  (mapel)
  ├── Jadwal          (jadwal)
  └── Kalender Akademik (kalender_akademik)
📝 Pembelajaran
  ├── Absensi         (absensi)
  ├── Nilai           (nilai)
  ├── Cetak Rapor     (nilai)
  ├── Tugas           (tugas)
  ├── CBT / Ujian     (kuis)
  └── Modul Ajar      (coming soon)
🏢 Sarana & Prasarana
  ├── Inventaris      (inventaris)
  ├── Ruangan         (coming soon)
  └── Peminjaman      (coming soon)
📢 Komunikasi
  ├── Pengumuman      (pengumuman)
  └── Pesan           (coming soon)
📁 Laporan
  ├── Rekap Absensi   (laporan)
  ├── Rekap Nilai     (laporan)
  ├── Statistik       (laporan)
  └── Export Data     (export_data)
⚙️ Sistem
  ├── Pengguna        (manage_users)
  ├── Role & Permission (manage_roles)
  ├── Pengaturan      (pengaturan)
  ├── Backup          (backup)
  ├── Import Data     (import_data)
  └── Log Aktivitas   (log_aktivitas)
```

---

## 6. Alur Kerja (User Flows)

### 6.1 Login & Autentikasi
```
1. User buka app → dialihkan ke /login jika belum login
2. Masukkan email + password → Firebase Auth
3. Token custom claims dibaca (role: KEPSEK/TU/WALIKELAS/GURU)
4. User disimpan ke Zustand authStore
5. AppShell render — sidebar difilter sesuai permission
6. Notifikasi FCM diminta izin (opsional)
```

### 6.2 Manajemen Role & Permission
```
1. Admin buka /role-permission
2. Pilih role dari tab (KEPSEK/TU/WALIKELAS/GURU)
3. Centang/dicentang permission keys
4. Simpan → Firestore `rolePermissions/{role}` diperbarui
5. Cache lokal di-invalidate (5 menit TTL)
6. Sidebar user lain menyesuaikan setelah halaman di-reload
```

### 6.3 Backup Database
```
1. User dengan permission `backup` buka /backup
2. Klik "Full Backup"
3. System iterasi 13 koleksi, baca semua dokumen
4. Koleksi yang gagal di-skip dan dicatat di error log
5. File JSON di-download browser (nama: simpatika14-backup-YYYY-MM-DD.json)
6. Log aktivitas dicatat ke activityLog
```

### 6.4 Cetak Rapor PDF
```
1. User buka /rapor
2. Pilih kelas → daftar siswa muncul
3. Pilih semester (Ganjil/Genap)
4. Klik "Cetak Semua" → PDF per siswa di-download batch
5. Atau klik "PDF" per individu siswa
6. Template: header sekolah → identitas → tabel nilai (mapel, tugas, UTS, UAS, Akhir, Grade) → rata-rata → TTD
```

### 6.5 CBT / Ujian Online
```
1. Guru buat kuis di /kuis: judul, mapel, kelas, waktu, soal
2. Siswa akses /siswa/kuis atau /kuis/:id/kerjakan
3. Timer countdown, jawaban auto-save ke Firestore
4. Nilai otomatis terkalkulasi
5. Guru lihat hasil di /kuis/:id
```

---

## 7. Fitur Keamanan & Kepatuhan

| Aspek | Implementasi |
|-------|-------------|
| **Auth** | Firebase Auth — session management built-in |
| **RBAC** | Dual layer: Firestore rules (server) + usePermission hook (client) |
| **Firestore Rules** | 23 koleksi dengan aturan: `isStaff()` (auth), `isAdmin()` (role KEPSEK/TU), createdByUid check |
| **Data Validation** | Client-side: required fields, format checks. Server: type safety via TypeScript |
| **XSS** | React default escaped output, DOMPurify (via purify.es) di CBT |
| **CORS** | Firebase Hosting + SPA rewrite rules |
| **HTTPS** | Enforced by Firebase Hosting |
| **Backup Data** | Full JSON export, error handling per-koleksi |

---

## 8. Performa & Skalabilitas

| Aspek | Detail |
|-------|--------|
| **Build Time** | ~4-7 detik (Vite 8 Rolldown) |
| **Bundle Size** | ~2.2 MB JS (gzip ~640 KB), ~56 KB CSS (gzip ~10 KB) |
| **Modules** | ~2.650 modules |
| **Total Files Deploy** | 18 files |
| **Pagination** | usePagedQuery — cursor-based (limit + startAfter), bukan offset |
| **Firestore Cache** | Persistent multi-tab local cache — offline-first |
| **Permission Cache** | usePermission — load sekali, reuse, auto-refresh 5 menit |

### 8.1 Bundle Optimization (Future)

- Chunk splitting via `build.rolldownOptions.output.codeSplitting`
- Dynamic import untuk halaman jarang diakses
- Tree-shaking lucide-react (hanya import icon yang dipakai — sudah dilakukan)

---

## 9. Roadmap & Pengembangan

| Sprint | Fitur | Status |
|--------|-------|--------|
| **Sprint 1** | Auth, tema, routing, absensi, firestore rules dasar, PWA dasar, FCM | ✅ |
| **Sprint 2** | Pagination cursor-based (usePagedQuery) di Absensi, Presensi, Siswa, Nilai | ✅ |
| **Sprint 3A** | Import CSV Data Master (siswa, guru, kelas) — template + preview + batch | ✅ |
| **Sprint 3B** | Cetak Rapor PDF — jsPDF + html2canvas, template sekolah | ✅ |
| **Sprint 3C** | PWA polish — install prompt, offline banner, update notifier, caching | ✅ |
| **Sprint 4A** | Role & Permission granular — sidebar filter, route guard, cache system | ✅ |
| **Sprint 4B** | Dashboard Statistik — KPI, grafik, absensi, jadwal, info sekolah | ✅ |
| **Sprint 4C** | Audit Log — Halaman `/log-aktivitas` + koleksi `activityLog` | ✅ |
| **Sprint 5** | Kalender Akademik — grid view, CRUD event, filter semester/tahun | ✅ |

|| **Sprint 6** | Inventaris Barang — CRUD barang, peminjaman, filter, stat. Permission key baru: `inventaris` | 🆕 |

### 9.1 Post-v1.0 (Fitur Mendatang)

| Fitur | Prioritas | Keterangan |
|-------|-----------|------------|
| Portal Orang Tua | ⭐ | Akses terbatas untuk pantau nilai & absensi anak |
| Chat / Pesan Internal | ⭐ | Antar guru, antar staff |
| SPP / Pembayaran | ⭐⭐ | Manajemen SPP, histori pembayaran, tagihan |
| Inventaris Barang | ⭐⭐ | Pencatatan aset sekolah |
| Perpustakaan | ⭐⭐ | Manajemen buku, peminjaman |
| E-Raport Digital | ⭐⭐ | TTD digital, publish rapor online |
| Modul Ajar Digital | ⭐⭐⭐ | Upload & share RPP/modul ajar |
| Error Monitoring (Sentry) | ⭐⭐⭐ | Tangkap & laporkan error produksi |
| Kalender Akademik Sync | ⭐⭐⭐ | Export ke Google Calendar / iCal |
| Multi-Bahasa (i18n) | ⭐⭐⭐ | i18next + react-i18next sudah terinstall, tinggal isi locale files |

---

## 10. Daftar File & Struktur Proyek

```
simpatik-web-v12/
├── index.html              # Entry point SPA
├── firebase.json           # Firebase Hosting + Functions config
├── .firebaserc             # Project default: simpatika14
├── firestore.rules         # 174 baris — 23 koleksi, RBAC
├── firestore.indexes.json  # Composite indexes
├── package.json            # Dependencies & scripts
├── tsconfig.json           # TypeScript config (strict mode)
├── vite.config.ts          # Vite 8 with Rolldown + React plugin
├── public/
│   ├── sw.js               # Service Worker (FCM + caching + skipWaiting)
│   ├── manifest.webmanifest # PWA manifest
│   ├── offline.html        # Offline fallback page
│   ├── favicon.png         # Favicon (from logo)
│   ├── logo-sekolah.png    # Logo sekolah (sidebar + login)
│   └── icons/
│       ├── icon-192.png    # PWA icon 192x192
│       ├── icon-512.png    # PWA icon 512x512 (maskable)
│       └── apple-touch-icon.png  # iOS icon
├── src/
│   ├── main.tsx            # React entry
│   ├── App.tsx             # Routes, Auth listener, PWA components
│   ├── index.css           # Tailwind v4 + custom CSS (page-enter, slide-up)
│   ├── lib/
│   │   ├── firebase.ts     # Firebase init (App + Auth + Firestore + Storage + Functions)
│   │   ├── types.ts        # Role & AppUser types
│   │   ├── useCollection.ts    # Generic Firestore collection hook
│   │   ├── usePagedQuery.ts    # Cursor-based pagination hook
│   │   ├── useTheme.ts     # Dark/light mode toggle (Zustand)
│   │   ├── usePermission.ts    # RBAC hook (permission cache + Firestore sync)
│   │   ├── activityLog.ts  # Logging utility (CRUD actions)
│   │   ├── exportCsv.ts    # CSV export utility
│   │   ├── importDataMaster.ts # CSV parser for siswa/guru/kelas
│   │   ├── importSoal.ts   # CSV parser for soal (CBT)
│   │   └── messaging.ts    # FCM messaging handler
│   ├── store/
│   │   └── authStore.ts    # Zustand auth store (user + loading state)
│   ├── components/
│   │   ├── PwaInstallPrompt.tsx  # PWA install banner
│   │   ├── OfflineBanner.tsx     # Offline connection banner
│   │   └── SwUpdateNotifier.tsx  # Service worker update notification
│   ├── layouts/
│   │   └── AppShell.tsx     # Main layout (sidebar + header + content)
│   └── pages/
│       ├── auth/           # LoginPage
│       ├── dashboard/      # DashboardPage (KPI, charts, jadwal, absensi)
│       ├── guru/           # CRUD guru
│       ├── siswa/          # CRUD siswa (pagination)
│       ├── kelas/          # CRUD kelas
│       ├── mata-pelajaran/ # CRUD mapel
│       ├── jadwal/         # Jadwal pelajaran
│       ├── kalender-akademik/ # Kalender event grid CRUD
│       ├── absensi/        # Absensi harian (pagination)
│       ├── presensi/       # Redirect ke /absensi
│       ├── nilai/          # Nilai siswa (pagination)
│       ├── rapor/          # Cetak rapor PDF
│       ├── tugas/          # CRUD tugas
│       ├── kuis/           # CBT/ujian (CRUD + ambil + nilai)
│       ├── jurnal/         # Jurnal mengajar
│       ├── dokumen/        # Dokumen/materi
│       ├── pengumuman/     # CRUD pengumuman
│       ├── notifikasi/     # FCM notifikasi
│       ├── laporan/        # 4 sub-halaman (absensi, nilai, statistik, export)
│       ├── backup/         # Backup database
│       ├── master/         # Import CSV data master
│       ├── log-aktivitas/  # Log aktivitas
│       ├── admin/          # Manajemen akun pengguna
│       ├── role-permission/ # Role & permission management
│       ├── pengaturan/     # Pengaturan sekolah
│       ├── pengguna/       # User management
│       ├── lainnya/        # User profile
│       ├── keuangan/       # SPP/pembayaran (tersembunyi di sidebar)
│       └── _placeholder/   # Placeholder untuk menu coming soon
└── docs/
    ├── plans/              # Implementation plans
    └── specs/              # Design specs
```

---

## 11. Api & Integrasi Eksternal

| Integrasi | Tujuan | Detail |
|-----------|--------|--------|
| **Firebase Auth** | Autentikasi | Email/password, custom claims (role) |
| **Firebase Firestore** | Database | 23 collections, offline persistence (multi-tab) |
| **Firebase Storage** | File storage | Dokumen, gambar, logo |
| **Firebase Hosting** | Hosting & PWA | SPA rewrite rules, HTTPS, CDN |
| **Firebase Cloud Messaging** | Push notifikasi | sw.js + permission dialog + token management |
| **Firebase Functions** | Backend logic | (Spark plan — cadangan untuk future use) |

---

## 12. Troubleshooting & Runbook

| Masalah | Penyebab | Solusi |
|---------|----------|--------|
| Backup error | 6 koleksi tanpa read rules | Tambah `allow read` di firestore.rules untuk koleksi bersangkutan |
| PWA tidak bisa install | vite-plugin-pwa tidak kompatibel Vite 8 | Custom sw.js + manifest manual |
| Token Firestore expired | Token CI 1 jam | Regenerate dengan `firebase login:ci` |
| Build error Rolldown | Modul tidak kompatibel | Gunakan `npx vite build` langsung (skip `tsc -b`) |
| Logo tidak muncul | Path salah di manifest | Periksa `/icons/icon-192.png` dan `/logo-sekolah.png` |
| Sidebar tidak filter | Permission cache belum refresh | Reload halaman atau tunggu 5 menit (TTL cache) |
| Deploy hosting gagal | Token deprecated | Backup: `--token` masih berfungsi. Long-term: service account key |

---

## 13. Environment Variables (.env)

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=simpatika14.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=simpatika14
VITE_FIREBASE_STORAGE_BUCKET=simpatika14.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=
VITE_FIREBASE_DATABASE_ID=simpatik
VITE_FIREBASE_VAPID_KEY=
```

---

## 14. Deployment

### 14.1 Build
```bash
npx vite build       # ~4-7 detik
```

### 14.2 Deploy ke Hosting
```bash
firebase deploy --only hosting --token <token>
# atau via service account key
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json firebase deploy --only hosting
```

### 14.3 Deploy Firestore Rules & Indexes (butuh Blaze plan)
```bash
firebase deploy --only firestore
# Alternatif: copy-paste manual ke Firebase Console > Firestore > Rules
```

---

## 15. Kontak & Tim

| Peran | Detail |
|-------|--------|
| **Developer** | AI Agent (Hermes Agent by Nous Research) |
| **Project Owner** | SMK YPM 14 Sumobito — Jombang, Jawa Timur |
| **Firebase Console** | `https://console.firebase.google.com/project/simpatika14/overview` |
| **App URL** | `https://simpatika14.web.app` |

---

*Dokumen ini dihasilkan secara otomatis oleh AI Agent berdasarkan kode sumber dan konfigurasi aplikasi SIMPATIKA14 v1.0. Terakhir diperbarui: 12 Juli 2026.*
