# Portal Siswa — Design Document

## 1. Role & Permission

**Role baru:** `SISWA` ditambahkan ke `Role` type.

**Permission keys:**
| Key | Halaman |
|-----|---------|
| `dashboard_siswa` | Dashboard |
| `absensi_siswa` | Absensi |
| `nilai_siswa` | Nilai |
| `jadwal_siswa` | Jadwal |
| `profil_siswa` | Profil |

## 2. Login

**Mekanisme:** Firebase Auth dengan email sintetis `{NIS}@ypm14.com`.
- Di layar login siswa: tampilkan input NIS + Password
- Di belakang layar: `signInWithEmailAndPassword(auth, nis + '@ypm14.com', password)`
- Halaman login terpisah dari admin: `/siswa/masuk`

**Akun dibuat oleh Admin** melalui halaman manajemen akun siswa (tanpa Firebase Console).
- Panggil Firebase Cloud Function `createSiswaAccount` yang menggunakan Admin SDK

## 3. Layout

**SiswaAppShell** — sidebar khusus dengan menu:
- 📊 Dashboard (`/siswa/dashboard`)
- 📋 Absensi (`/siswa/absensi`)
- 📝 Nilai (`/siswa/nilai`)
- 📅 Jadwal (`/siswa/jadwal`)
- 👤 Profil (`/siswa/profil`)

## 4. Routes

```
/siswa/masuk          → SiswaLoginPage (standalone, tanpa AppShell)
/siswa/dashboard      → SiswaDashboardPage
/siswa/absensi        → SiswaAbsensiPage
/siswa/nilai          → SiswaNilaiPage
/siswa/jadwal         → SiswaJadwalPage
/siswa/profil         → SiswaProfilPage
```

Semua route `/siswa/*` (kecuali `/siswa/masuk`) dibungkus `RequireAuth<SiswaAppShell>`.

## 5. Halaman Detail

### Dashboard
- **Jadwal hari ini** — ambil dari koleksi `jadwal` filter `kelasId = siswa.kelasId` + `hari = hariIni`
- **Pengumuman terbaru** — 5 pengumuman terakhir dari koleksi `pengumuman`
- **Status Absensi hari ini** — cek koleksi `absensi` untuk tanggal hari ini

### Absensi
- Tabel riwayat kehadiran: tanggal, status (Hadir/Sakit/Izin/Alpa), keterangan
- Data dari koleksi `absensi` filter `siswaId`
- Filter bulan dan tahun ajaran

### Nilai
- Tabel nilai per mata pelajaran
- Data dari koleksi `nilai` atau subkoleksi `attempt` di `kuis`
- Kolom: Mata Pelajaran, Tugas, UH, UTS, PAS, Rata-rata

### Jadwal
- Tampilan jadwal per hari (Senin-Sabtu) atau per minggu
- Data dari koleksi `jadwal` filter `kelasId`
- Format tabel: Jam, Mata Pelajaran, Guru

### Profil
- Data diri: NIS, Nama, Kelas
- Ubah password (via Firebase Auth `updatePassword`)

## 6. Firebase Auth — Pembuatan Akun

Cloud Function `createSiswaAccount`:
- Input: `{ nis, password, nama, kelasId }`
- Buat user di Firebase Auth: `uid = siswa_{nis}`, `email = {nis}@ypm14.com`
- Set custom claims: `{ role: 'SISWA' }`
- Update dokumen `siswa/{nis}` dengan field `authUid`

## 7. Firestore Rules

Tambah aturan untuk role SISWA:
```
match /absensi/{doc} {
  allow read: if request.auth.uid == resource.data.authUid;
}
match /nilai/{doc} {
  allow read: if request.auth.uid == resource.data.authUid;
}
```

## 8. Admin — Manajemen Akun Siswa

Halaman di `/admin/akun-siswa` (atau tab di `/admin/akun`):
- Daftar siswa yang sudah/belum punya akun
- Tombol "Buat Akun" per siswa atau batch
- Reset password
- Generate password acak

## 9. Tidak Berubah

- Data pengerjaan ujian tetap tersimpan di Firestore seperti sekarang
- Halaman `/siswa/kuis` dan `/kuis/:id/kerjakan` tetap berfungsi
- Menu admin/guru tidak berubah
