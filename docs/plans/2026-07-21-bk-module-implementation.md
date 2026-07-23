# Modul BK (Bimbingan Konseling) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build full Bimbingan Konseling (BK) module with 6 sub-modules: Pelanggaran, Konseling, Bimbingan Karir, Angket Psikologis, Home Visit, and Dashboard BK — with a dedicated `BK` role and permission system.

**Architecture:** 3-phase execution. Phase 1 lays foundation (role, permissions, routing, Firestore rules). Phase 2 builds core modules (Pelanggaran, Konseling, Karir). Phase 3 builds remaining modules (Angket, Home Visit, Dashboard). Each phase builds on the previous.

**Tech Stack:** React 19 / TypeScript / Tailwind CSS 4 / Firebase Firestore / Recharts / Zustand / Lucide React

---

## Global Constraints

- **Role BK** — new role added to `Role` type, `resolveUserRole.ts`, and `usePermission.ts`
- **Permission keys** — 6 new keys: `bk_pelanggaran`, `bk_konseling`, `bk_karir`, `bk_angket`, `bk_homevisit`, `bk_dashboard`
- **Firestore collections** — 6 new: `bkPelanggaran`, `bkKonseling`, `bkBimbinganKarir`, `bkAngket`, `bkAngket/{id}/jawaban`, `bkHomeVisit`
- **Routing** — all BK pages under `/bk/*`, sidebar category "Bimbingan Konseling" visible only for `BK` and `KEPSEK`
- **Pola halaman** — ikuti pola CRUD yang sudah ada (DataTable, Modal, usePagedQuery, exportCsv)
- **KEPSEK** — otomatis bisa akses semua halaman BK via `hasPermission` yang beri akses penuh ke role KEPSEK
- **Student poin** — field `poinPelanggaran` ditambahkan ke dokumen `siswa`, diupdate client-side dalam batch write saat catat pelanggaran
- **Notifikasi** — notifikasi in-app ke wali kelas via koleksi `notifikasi` untuk pelanggaran berat
- **File plan ini** — referensi utama: `docs/specs/2026-07-21-bk-module-design.md`

---

### Task 1: Pondasi — Role BK, Permissions, Sidebar, Routing, Firestore Rules

**Files:**
- Modify: `src/lib/types.ts`
- Modify: `src/lib/resolveUserRole.ts`
- Modify: `src/lib/usePermission.ts`
- Modify: `src/layouts/AppShell.tsx`
- Modify: `src/App.tsx`
- Modify: `firestore.rules`
- Create: `src/pages/bk/BKDashboardPage.tsx`
- (Optional) Create: `src/pages/bk/BKPelanggaranPage.tsx` (stub)
- (Optional) Create: `src/pages/bk/BKKonselingPage.tsx` (stub)
- (Optional) Create: `src/pages/bk/BKKarirPage.tsx` (stub)
- (Optional) Create: `src/pages/bk/BKAngketPage.tsx` (stub)
- (Optional) Create: `src/pages/bk/BKHomeVisitPage.tsx` (stub)
- (Optional) Create: `src/pages/bk/BKLaporanPage.tsx` (stub)

**Interfaces:**
- Consumes: existing `Role` type, `hasPermission`, `authStore`, existing sidebar pattern
- Produces: BK role accessible, BK sidebar visible, `/bk/*` routes working, Firestore rules allow BK to read/write BK collections

- [ ] **Step 1: Add 'BK' to Role type**

In `src/lib/types.ts`:
```ts
export type Role = 'KEPSEK' | 'GURU' | 'WALIKELAS' | 'TU' | 'SISWA' | 'BK'
```

- [ ] **Step 2: Add 'BK' to validRoles in resolveUserRole.ts**

In `src/lib/resolveUserRole.ts`, line 17:
```ts
const validRoles = ['KEPSEK', 'GURU', 'WALIKELAS', 'TU', 'SISWA', 'BK'] as const
```

- [ ] **Step 3: Add BK default permissions in usePermission.ts**

In `src/lib/usePermission.ts`, add after the `SISWA` entry:
```ts
BK: [
  'bk_dashboard', 'bk_pelanggaran', 'bk_konseling', 'bk_karir',
  'bk_angket', 'bk_homevisit',
],
```

- [ ] **Step 4: Add BK sidebar category in AppShell.tsx**

Add after the "Sarana & Prasarana" category (or before "Komunikasi"):
```tsx
{
  id: 'bk',
  label: 'Bimbingan Konseling',
  icon: HeartHandshake,  // import from lucide-react
  items: [
    { label: 'Dashboard BK', to: '/bk/dashboard', icon: LayoutDashboard, permKey: 'bk_dashboard' },
    { label: 'Pelanggaran', to: '/bk/pelanggaran', icon: AlertTriangle, permKey: 'bk_pelanggaran' },
    { label: 'Konseling', to: '/bk/konseling', icon: MessageSquareHeart, permKey: 'bk_konseling' },
    { label: 'Bimbingan Karir', to: '/bk/karir', icon: Compass, permKey: 'bk_karir' },
    { label: 'Angket', to: '/bk/angket', icon: ClipboardList, permKey: 'bk_angket' },
    { label: 'Home Visit', to: '/bk/homevisit', icon: Home, permKey: 'bk_homevisit' },
    { label: 'Laporan BK', to: '/bk/laporan', icon: FileText, permKey: 'bk_dashboard' },
  ],
},
```

Import icons at top:
```tsx
import {
  HeartHandshake,
  MessageSquareHeart,
  Compass,
  Home,
  // ...existing imports
} from 'lucide-react'
```

- [ ] **Step 5: Add BK routes in App.tsx**

Import page components (create stubs if not yet existing):
```tsx
import BKDashboardPage from './pages/bk/BKDashboardPage'
import BKPelanggaranPage from './pages/bk/BKPelanggaranPage'
import BKKonselingPage from './pages/bk/BKKonselingPage'
import BKKarirPage from './pages/bk/BKKarirPage'
import BKAngketPage from './pages/bk/BKAngketPage'
import BKHomeVisitPage from './pages/bk/BKHomeVisitPage'
import BKLaporanPage from './pages/bk/BKLaporanPage'
```

Add inside the main `<Routes>` inside `<AppShell>`:
```tsx
<Route path="/bk/dashboard" element={<BKDashboardPage />} />
<Route path="/bk/pelanggaran" element={<BKPelanggaranPage />} />
<Route path="/bk/konseling" element={<BKKonselingPage />} />
<Route path="/bk/karir" element={<BKKarirPage />} />
<Route path="/bk/angket" element={<BKAngketPage />} />
<Route path="/bk/homevisit" element={<BKHomeVisitPage />} />
<Route path="/bk/laporan" element={<BKLaporanPage />} />
```

- [ ] **Step 6: Create BK page stubs**

Create `src/pages/bk/` directory and minimal stubs for each page. Example for `BKDashboardPage.tsx`:
```tsx
export default function BKDashboardPage() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Dashboard BK</h1>
      <p className="text-slate-500 dark:text-slate-400 mt-2">Modul Bimbingan Konseling</p>
    </div>
  )
}
```

- [ ] **Step 7: Update Firestore rules**

Append to `firestore.rules` (inside the `rules_version = '2';` block):
```javascript
match /bkPelanggaran/{doc} {
  allow read, write: if isStaff();
}
match /bkKonseling/{doc} {
  allow read, write: if isStaff();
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
  allow create: if request.auth.token.role == 'SISWA' || isStaff();
  allow update: if request.auth.token.role == 'SISWA' || isStaff();
}
match /bkHomeVisit/{doc} {
  allow read, write: if isStaff();
}
```

- [ ] **Step 8: Verify**

Run `npm run build` — should compile with no errors.
Run `firebase emulators:start --only firestore` and test rules with a BK user.

---

### Task 2: Modul Pelanggaran Siswa

**Files:**
- Create: `src/pages/bk/BKPelanggaranPage.tsx`
- Create: `src/components/bk/ModalCatatPelanggaran.tsx`
- Create: `src/pages/bk/components/TimelineSiswa.tsx`
- Modify: `src/pages/bk/BKDashboardPage.tsx` (add link to pelanggaran)

**Interfaces:**
- Consumes: Task 1 (role BK, routing, permission `bk_pelanggaran`)
- Firestore write: `bkPelanggaran/{autoId}` with fields: `siswaId, siswaNama, kelasId, kelasNama, jenisPelanggaran, kategori, poin, deskripsi, tanggal, dicatatOleh, createdAt`
- Firestore update: increment `siswa/{siswaId}.poinPelanggaran` in same batch write

- [ ] **Step 1: Create BKPelanggaranPage.tsx**

Full CRUD page with:
- Header: "Pelanggaran Siswa" + tombol "Catat Pelanggaran Baru"
- Filter bar: filter kelas (dropdown dari koleksi kelas), filter kategori (ringan/sedang/berat), filter tanggal (date range)
- DataTable dari koleksi `bkPelanggaran` — kolom: No, Siswa, Kelas, Jenis, Kategori, Poin, Tanggal, Dicatat Oleh, Aksi
- Pagination menggunakan `usePagedQuery` yang sudah ada
- Tombol "Detail" per baris → modal tampilkan detail pelanggaran
- Tombol "Export CSV" → download data yang terfilter
- Modal "Catat Pelanggaran Baru":
  - Pilih siswa: search input + dropdown dari koleksi `siswa` (filter by kelas)
  - Jenis pelanggaran: text input
  - Kategori: select (Ringan=10, Sedang=25, Berat=50)
  - Deskripsi: textarea
  - Tombol Simpan: batch write ke `bkPelanggaran` + update `siswa/{id}.poinPelanggaran` (increment)

```tsx
// Snippet: batch write pattern
import { writeBatch, doc, increment } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'

async function handleSimpan(data: {
  siswaId: string, siswaNama: string, kelasId: string, kelasNama: string,
  jenisPelanggaran: string, kategori: string, poin: number, deskripsi: string
}) {
  const user = useAuthStore.getState().user
  const batch = writeBatch(db)
  
  const pelanggaranRef = doc(collection(db, 'bkPelanggaran'))
  batch.set(pelanggaranRef, {
    ...data,
    tanggal: Timestamp.now(),
    dicatatOleh: user?.nama ?? '',
    createdAt: Timestamp.now(),
  })
  
  const siswaRef = doc(db, 'siswa', data.siswaId)
  batch.update(siswaRef, {
    poinPelanggaran: increment(data.poin)
  })
  
  await batch.commit()
}
```

- [ ] **Step 2: Create ModalCatatPelanggaran.tsx**

Reusable modal component dengan form:
- Search + select siswa (piped from parent)
- Input jenis pelanggaran
- Select kategori (Ringan/Sedang/Berat) — poin otomatis terisi sesuai kategori
- Textarea deskripsi
- Validation: semua field required
- On submit: panggil callback `onSimpan`

- [ ] **Step 3: Build & verify**

Run `npm run build` — no errors.
Test: navigate to `/bk/pelanggaran`, verify filter, pagination, modal works.

---

### Task 3: Modul Konseling & Perkembangan Siswa

**Files:**
- Create: `src/pages/bk/BKKonselingPage.tsx`
- Create: `src/components/bk/ModalCatatKonseling.tsx`
- Create: `src/components/bk/TimelineSiswa.tsx`

**Interfaces:**
- Consumes: Task 1 (role BK), permission `bk_konseling`
- Firestore: `bkKonseling/{autoId}` — fields: `siswaId, siswaNama, kelasId, tanggal, topik, catatan, tindakLanjut, rujukanKe, status, dicatatOleh, createdAt`

- [ ] **Step 1: Create BKKonselingPage.tsx**

Page dengan:
- Tab navigasi: Terjadwal | Selesai | Batal
- Daftar sesi konseling per tab
- Filter: kelas, search siswa, range tanggal
- Tombol "Catat Sesi Baru" → modal
- Klik item → expand/detail view: tampilkan catatan lengkap
- Export CSV

- [ ] **Step 2: Create ModalCatatKonseling.tsx**

Form:
- Pilih siswa (search + dropdown)
- Tanggal: date picker (default: hari ini)
- Topik: text input
- Catatan: textarea (rich text optional, plain text minimal dulu)
- Tindak Lanjut: textarea
- Rujukan Ke: select (Wali Kelas / Orang Tua / Psikolog / Lainnya)
- Status: Terjadwal (default) / Selesai / Batal

- [ ] **Step 3: Create TimelineSiswa.tsx**

Komponen reusable untuk menampilkan timeline kronologis per siswa:
- Gabungan dari `bkPelanggaran` dan `bkKonseling` (dan nanti `bkHomeVisit`) — query all 3 collections where `siswaId === X`, sort by `tanggal` desc
- Tampilkan sebagai timeline vertikal:
  - 🟢 Konseling — hijau
  - 🔴 Pelanggaran — merah
  - 🟡 Home Visit — kuning
- Masing-masing item: tanggal, jenis, deskripsi singkat

```tsx
interface TimelineItem {
  id: string
  tipe: 'pelanggaran' | 'konseling' | 'homevisit'
  tanggal: Timestamp
  label: string
  deskripsi: string
}
```

- [ ] **Step 4: Build & verify**

Run `npm run build`.

---

### Task 4: Modul Bimbingan Karir

**Files:**
- Create: `src/pages/bk/BKKarirPage.tsx`
- Create: `src/components/bk/ModalBimbinganKarir.tsx`
- Create: `src/components/bk/TabelAlumni.tsx`

**Interfaces:**
- Consumes: Task 1 (role BK), permission `bk_karir`
- Firestore: `bkBimbinganKarir/{autoId}` — fields: `siswaId, siswaNama, kelasId, tanggal, topik, rekomendasi, tindakLanjut, dicatatOleh, createdAt`
- Firestore (alumni): `bkAlumni/{autoId}` — fields: `siswaId, siswaNama, nis, tahunLulus, jenisKelanjutan, namaInstitusi, createdAt`

- [ ] **Step 1: Create BKKarirPage.tsx**

Page with two tabs:
1. **Bimbingan Karir** — daftar sesi bimbingan, filter kelas/tanggal, catat sesi baru (modal)
2. **Data Alumni** — tabel data studi lanjut siswa yang sudah lulus

- [ ] **Step 2: Create ModalBimbinganKarir.tsx**

Form:
- Pilih siswa
- Tanggal
- Topik bimbingan (Karir/Kuliah/Pekerjaan/Minat Bakat/Lainnya)
- Rekomendasi: textarea
- Tindak Lanjut: textarea

- [ ] **Step 3: Create TabelAlumni.tsx**

Tabel CRUD data alumni:
- Kolom: Nama, NIS, Tahun Lulus, Jenis Kelanjutan (PTN/PTS/Kerja/Wirausaha), Institusi
- Filter tahun lulus
- Tombol tambah data

- [ ] **Step 4: Build & verify**

Run `npm run build`.

---

### Task 5: Modul Angket & Asesmen Psikologis

**Files:**
- Create: `src/pages/bk/BKAngketPage.tsx`
- Create: `src/components/bk/AngketForm.tsx`
- Create: `src/components/bk/AngketIsi.tsx` (untuk siswa)
- Create: `src/pages/siswa/SiswaAngketPage.tsx` (untuk portal siswa)

**Interfaces:**
- Consumes: Task 1 (role BK), permission `bk_angket`
- Firestore: `bkAngket/{autoId}` — fields: `judul, kelasId, pertanyaan[{teks, jenis, opsi?}], dibuatOleh, createdAt`
- Firestore subcollection: `bkAngket/{id}/jawaban/{autoId}` — fields: `siswaId, jawaban[{pertanyaanId, jawaban}], diisiPada`

- [ ] **Step 1: Create BKAngketPage.tsx**

Page BK:
- Daftar angket yang sudah dibuat (tabel)
- Tombol "Buat Angket Baru"
- Filter kelas
- Klik angket → lihat hasil (rekap jawaban per pertanyaan, per siswa)
- Export CSV hasil angket

- [ ] **Step 2: Create AngketForm.tsx**

Form builder untuk BK:
- Judul angket
- Pilih kelas target
- Daftar pertanyaan (dinamis):
  - Teks pertanyaan
  - Jenis: Pilihan Ganda / Skala Likert (1-5) / Isian
  - Untuk PG: daftar opsi jawaban
  - Tombol "Tambah Pertanyaan" + "Hapus"
- Tombol Simpan → write ke `bkAngket/{autoId}`

- [ ] **Step 3: Create siswa angket page (optional — depends on portal)**

Add route in app for siswa to fill angket:
`/siswa/angket` → `SiswaAngketPage.tsx`
Tampilkan daftar angket yang tersedia untuk kelas siswa → klik → isi → submit → simpan ke `bkAngket/{id}/jawaban`

- [ ] **Step 4: Build & verify**

Run `npm run build`.

---

### Task 6: Modul Home Visit

**Files:**
- Create: `src/pages/bk/BKHomeVisitPage.tsx`
- Create: `src/components/bk/ModalHomeVisit.tsx`

**Interfaces:**
- Consumes: Task 1 (role BK), permission `bk_homevisit`
- Firestore: `bkHomeVisit/{autoId}` — fields: `siswaId, siswaNama, kelasId, tanggal, alamat, tujuan, hasil, prioritas, dicatatOleh, createdAt`

- [ ] **Step 1: Create BKHomeVisitPage.tsx**

Page:
- Daftar kunjungan rumah + daftar tunggu (prioritas: urgent di atas)
- Filter: kelas, bulan/tahun, status (terlaksana/terjadwal/batal)
- Tombol "Catat Kunjungan Baru"
- Tombol "Export Laporan" → download CSV bulan berjalan

- [ ] **Step 2: Create ModalHomeVisit.tsx**

Form:
- Pilih siswa
- Tanggal kunjungan
- Alamat (prefill dari data siswa, bisa diedit)
- Tujuan: textarea
- Hasil: textarea
- Prioritas: Urgent / Normal

- [ ] **Step 3: Build & verify**

Run `npm run build`.

---

### Task 7: Dashboard BK & Laporan

**Files:**
- Modify: `src/pages/bk/BKDashboardPage.tsx` (full implementation)
- Create: `src/pages/bk/BKLaporanPage.tsx`

**Interfaces:**
- Consumes: Tasks 2-6 (data from all BK collections)
- Permission: `bk_dashboard`

- [ ] **Step 1: Implement BKDashboardPage.tsx**

Dashboard dengan KPI cards:
- Total Pelanggaran bulan ini (dengan breakdown ringan/sedang/berat)
- Total Sesi Konseling bulan ini
- Total Kunjungan Rumah bulan ini
- Jumlah Angket aktif

Daftar "Siswa Butuh Perhatian":
- Query `siswa` where `poinPelanggaran >= 50`
- Tampilkan: Nama, Kelas, Poin, link ke TimelineSiswa

Grafik:
- Pelanggaran per kelas (bar chart — Recharts)
- Tren pelanggaran per minggu (line chart)

Layout: grid 4 kolom KPI di atas, grafik di tengah, daftar siswa butuh perhatian di kanan.

```tsx
// Snippet query pattern
import { collection, query, where, getCountFromServer, Timestamp } from 'firebase/firestore'

const startOfMonth = Timestamp.fromDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
const pelanggaranQuery = query(
  collection(db, 'bkPelanggaran'),
  where('tanggal', '>=', startOfMonth)
)
const snapshot = await getCountFromServer(pelanggaranQuery)
// snapshot.data().count
```

- [ ] **Step 2: Implement BKLaporanPage.tsx**

Page laporan dengan tabs:
1. **Rekap Pelanggaran** — tabel + filter kelas/periode + export CSV
2. **Rekap Konseling** — tabel + filter BK/periode + export CSV
3. **Rekap Home Visit** — tabel + filter bulan + export CSV

Gunakan komponen yang sudah ada dari halaman masing-masing modul (DataTable, filter).

- [ ] **Step 3: Build & verify**

Run `npm run build` — no errors.
Test: navigate all BK pages, verify data loads from Firestore.

---

## Execution Order

```mermaid
graph TD
    T1[Task 1: Pondasi] --> T2[Task 2: Pelanggaran]
    T1 --> T3[Task 3: Konseling]
    T1 --> T4[Task 4: Bimbingan Karir]
    T2 --> T5[Task 5: Angket]
    T3 --> T6[Task 6: Home Visit]
    T4 --> T7[Task 7: Dashboard & Laporan]
```

Tasks 2, 3, 4 are independent of each other (can run in parallel).
Tasks 5, 6, 7 depend on their respective modul data but are independent of each other (can run in parallel).
Each task produces independently testable deliverables — run `npm run build` after each.
