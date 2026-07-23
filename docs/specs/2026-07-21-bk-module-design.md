# Design Spec: Modul Bimbingan Konseling (BK)
## SIMPATIKA14 — SMK YPM 14 Sumobito

| Metadata | |
|---|---|
| **Dokumen** | Design Spec Modul BK v1.0 |
| **Project** | simpatika14 |
| **Status** | Draft |
| **Tanggal** | 21 Juli 2026 |

---

## 1. Role & Permission

### 1.1 Role Baru: `BK`

- Role `BK` ditambahkan ke tipe `Role` di `src/lib/types.ts`
- Ditambahkan ke `resolveUserRole.ts` — valid roles
- Ditambahkan ke `usePermission.ts` — default permissions
- KEPSEK sudah punya akses penuh (otomatis bisa lihat semua data BK)

### 1.2 Permission Keys Baru (7 keys)

| Key | Deskripsi |
|-----|-----------|
| `bk_pelanggaran` | Catat & kelola pelanggaran siswa |
| `bk_konseling` | Catat sesi konseling & perkembangan siswa |
| `bk_karir` | Bimbingan karir & minat bakat |
| `bk_angket` | Buat & kelola angket psikologis |
| `bk_homevisit` | Catat kunjungan rumah |
| `bk_dashboard` | Dashboard BK & laporan |

### 1.3 Default Permission untuk `BK`

```
bk_dashboard, bk_pelanggaran, bk_konseling, bk_karir, bk_angket, bk_homevisit
```

### 1.4 Default Permission untuk `KEPSEK`

KEPSEK otomatis dapat semua permission BK via `user.role === 'KEPSEK'` di `hasPermission()`.

---

## 2. Firestore Collections

### 2.1 Koleksi Baru (6 koleksi)

| Koleksi | Dokumen ID | Field Utama |
|---------|-----------|-------------|
| `bkPelanggaran` | auto | `siswaId, siswaNama, kelasId, kelasNama, jenisPelanggaran, kategori (ringan/sedang/berat), poin, deskripsi, tanggal, dicatatOleh, createdAt` |
| `bkKonseling` | auto | `siswaId, siswaNama, kelasId, tanggal, topik, catatan, tindakLanjut, rujukanKe, status (terjadwal/selesai/batal), dicatatOleh, createdAt` |
| `bkBimbinganKarir` | auto | `siswaId, siswaNama, kelasId, tanggal, topik, rekomendasi, tindakLanjut, dicatatOleh, createdAt` |
| `bkAngket` | auto | `judul, kelasId, pertanyaan[{teks, jenis}]`, `dibuatOleh, createdAt` |
| `bkAngket/{id}/jawaban` | auto | `siswaId, jawaban[{pertanyaanId, jawaban}], diisiPada` |
| `bkHomeVisit` | auto | `siswaId, siswaNama, kelasId, tanggal, alamat, tujuan, hasil, prioritas, dicatatOleh, createdAt` |
| `bkAlumni` | auto | `siswaId, siswaNama, nis, tahunLulus, jenisKelanjutan (PTN/PTS/Kerja/Wirausaha), namaInstitusi, createdAt` |

### 2.2 Modifikasi Koleksi Existing

- **`siswa`** — tambahan field opsional: `poinPelanggaran` (akumulasi lifetime, diupdate client-side dalam transaksi Firestore yang sama saat catat pelanggaran, karena Spark plan belum pakai Cloud Functions)

### 2.3 Firestore Rules

```javascript
match /bkPelanggaran/{doc} {
  allow read, write: if isStaff() || request.auth.uid == resource.data.dicatatOleh;
}
match /bkKonseling/{doc} {
  allow read: if isStaff();
  allow write: if isStaff();
}
match /bkBimbinganKarir/{doc} {
  allow read, write: if isStaff();
}
match /bkAngket/{doc} {
  allow read: if isStaff();
  allow write: if isAdmin() || request.auth.token.role == 'BK';
}
match /bkAngket/{doc}/jawaban/{jawab} {
  allow read: if isStaff();
  allow write: if request.auth.token.role == 'SISWA' || isStaff();
}
match /bkHomeVisit/{doc} {
  allow read, write: if isStaff();
}
```

---

## 3. Routing & Navigasi

### 3.1 Route Baru

```
/bk/dashboard        → BK Dashboard
/bk/pelanggaran      → Pelanggaran & Tata Tertib
/bk/konseling        → Konseling & Perkembangan
/bk/karir            → Bimbingan Karir
/bk/angket           → Angket & Asesmen
/bk/homevisit        → Home Visit
/bk/laporan          → Laporan BK
```

### 3.2 Sidebar — Kategori Baru: "Bimbingan Konseling"

Hanya muncul untuk role `BK` dan `KEPSEK`:

```
🧭 Bimbingan Konseling
  ├── Dashboard BK     (bk_dashboard)
  ├── Pelanggaran      (bk_pelanggaran)
  ├── Konseling        (bk_konseling)
  ├── Bimbingan Karir  (bk_karir)
  ├── Angket           (bk_angket)
  ├── Home Visit       (bk_homevisit)
  └── Laporan BK       (bk_dashboard)
```

---

## 4. Modul & Komponen

### 4.1 Modul 1: Pelanggaran & Tata Tertib (`bk_pelanggaran`)

**Halaman:** `/bk/pelanggaran`

Fitur:
- Tabel daftar pelanggaran (filter: kelas, kategori, tanggal)
- Tombol "Catat Pelanggaran Baru" → modal: pilih siswa, jenis pelanggaran, deskripsi
- Detail siswa — tampilkan riwayat pelanggaran + akumulasi poin
- Export CSV
- Notifikasi ke wali kelas otomatis (via notifikasi in-app) untuk pelanggaran berat

**State:** Filter kelas, filter kategori, search siswa

### 4.2 Modul 2: Konseling (`bk_konseling`)

**Halaman:** `/bk/konseling`

Fitur:
- Kalender/daftar sesi konseling
- Tombol "Catat Sesi Baru" → modal: pilih siswa, topik, catatan, tindak lanjut
- Timeline per siswa — konseling + pelanggaran dalam satu view
- Tab: Terjadwal / Selesai / Batal

**State:** Tab aktif, selected siswa

### 4.3 Modul 3: Bimbingan Karir (`bk_karir`)

**Halaman:** `/bk/karir`

Fitur:
- Daftar sesi bimbingan karir
- Catat sesi baru
- Angket minat bakat → lihat hasil per siswa
- Data alumni (studi lanjut) — Tabel + CRUD

### 4.4 Modul 4: Angket (`bk_angket`)

**Halaman:** `/bk/angket`

Fitur:
- Daftar template angket
- Buat angket baru → nama + pertanyaan (pilihan ganda / skala Likert / isian)
- Tentukan target kelas & deadline
- Lihat hasil per angket per siswa
- Export CSV

### 4.5 Modul 5: Home Visit (`bk_homevisit`)

**Halaman:** `/bk/homevisit`

Fitur:
- Daftar kunjungan + daftar tunggu
- Catat kunjungan baru → pilih siswa, alamat, tujuan, hasil
- Prioritas: urgent / normal — auto-sort
- Export laporan

### 4.6 Modul 6: Dashboard & Laporan BK (`bk_dashboard`)

**Halaman:** `/bk/dashboard` dan `/bk/laporan`

Dashboard BK:
- Total pelanggaran bulan ini (kategori ringan/sedang/berat)
- Sesi konseling bulan ini
- Kunjungan rumah bulan ini
- Daftar siswa butuh perhatian (poin ≥ ambang batas)
- Grafik pelanggaran per kelas (Recharts)

Laporan BK:
- Rekap pelanggaran per kelas/periode
- Rekap konseling per BK/periode
- Rekap home visit
- Export semua ke CSV

---

## 5. Data Flow

### 5.1 Alur Pencatatan Pelanggaran

```
BK buka /bk/pelanggaran
→ Klik "Catat Pelanggaran Baru"
→ Pilih siswa (search + dropdown dari koleksi siswa)
→ Pilih jenis pelanggaran
→ Isi deskripsi
→ Simpan → Firestore `bkPelanggaran/{autoId}`
→ Poin otomatis ditambahkan ke field `poinPelanggaran` siswa
→ Jika poin ≥ 50, muncul flag "Butuh Perhatian"
→ (Optional) Notifikasi ke wali kelas
```

### 5.2 Alur Konseling

```
BK buka /bk/konseling
→ Klik "Catat Sesi Baru"
→ Pilih siswa
→ Isi: tanggal, topik, catatan, tindak lanjut, rujukan
→ Simpan → Firestore `bkKonseling/{autoId}`
→ Sesi muncul di timeline siswa
```

---

## 6. Teknis Implementation

### 6.1 File Structure

```
src/
├── pages/bk/
│   ├── BKDashboardPage.tsx
│   ├── BKPelanggaranPage.tsx
│   ├── BK KonselingPage.tsx
│   ├── BKKarirPage.tsx
│   ├── BKAngketPage.tsx
│   ├── BKHomeVisitPage.tsx
│   └── BKLaporanPage.tsx
├── components/bk/
│   ├── ModalCatatPelanggaran.tsx
│   ├── ModalCatatKonseling.tsx
│   ├── TimelineSiswa.tsx
│   ├── AngketForm.tsx
│   └── ...
├── hooks/
│   ├── useBkPelanggaran.ts
│   ├── useBk Konseling.ts
│   └── ...
```

### 6.2 Subagent Delegation Strategy

Pelaksanaan dibagi dalam 3 fase untuk menghindari konflik:

**Fase 1 — Pondasi (1 subagent)**
- Role BK + permission keys + types
- Firestore rules
- Sidebar + routing
- Satu subagent handle semuanya

**Fase 2 — Modul 1, 2, 3 (3 subagent paralel)**
- Masing-masing subagent buat page + komponen + hooks untuk modulnya
- Semua pakai Firestore collection yang sudah ditentukan
- Tidak ada dependency antar modul

**Fase 3 — Modul 4, 5, 6 (3 subagent paralel)**
- Angket, Home Visit, Dashboard BK
- Dashboard butuh data dari modul lain — jadi data fetching cross-collection

### 6.3 Shared Components (existing yang bisa dipakai ulang)
- `DataTable` — tabel dengan sorting/filter
- `Modal` — form dialog
- `usePagedQuery` — pagination cursor-based
- `exportCsv` — export CSV utility
- `useCollection` — generic Firestore hook

---

## 7. Criteria Selesai

- [ ] Role `BK` bisa login dan lihat sidebar BK
- [ ] KEPSEK bisa lihat semua data BK
- [ ] CRUD pelanggaran, konseling, karir, angket, home visit
- [ ] Dashboard BK menampilkan KPI real-time
- [ ] Export CSV untuk laporan
- [ ] Timeline siswa menampilkan semua catatan
