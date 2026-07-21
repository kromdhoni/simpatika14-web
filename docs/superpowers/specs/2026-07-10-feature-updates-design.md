# Feature Updates — Simpatik Web v12

## 1. Filter Siswa per Kelas
- Dropdown select di atas tabel SiswaPage
- Opsi: "Semua Kelas" + daftar kelas dari collection `kelas` (format "X TJKT", "X TKRO 1", dll)
- Pilih kelas → filter `rows.filter(s => s.kelasId === selectedId)`

## 2. Sort by Data Siswa
- Klik header kolom (Nama, NIS) untuk sort ASC/DESC
- Indikator panah ▲/▼ pada kolom aktif
- Sort lokal (client-side), data sudah termuat semua

## 3. Urutan Kelas
- Sort array di frontend (KelasPage)
- Urutan: X → XI → XII; dalam tiap tingkat: TJKT → TKRO; dalam TKRO: 1 → 2 → 3
- Murni sorting display, tidak mengubah data di Firestore

## 4. Edit Tahun Ajaran
- Global: collection `pengaturan` → dokumen `tahunAjaran` (`{ key: 'tahunAjaran', value: '2026/2027' }`)
- Settings page: input teks + tombol simpan untuk tahun ajaran global
- Per kelas: field `tahunAjaran` di form edit kelas, default dari global
- Auto-apply global saat create kelas baru

## 5. Login Title "Simpatik14"
- Ganti teks di LoginPage dari "SIMPATIK" menjadi "Simpatik14"
- Font display (Space Grotesk/Inter) bold, ukuran besar, cocok dengan style sidebar

## 6. Nonaktifkan Keuangan
- Hapus menu Keuangan dari sidebar (AppShell.tsx) dan bottom nav
- Route `/keuangan` tetap ada tapi diarahkan ke page-not-found atau hidden
