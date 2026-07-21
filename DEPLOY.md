# Panduan Deploy — Simpatika14 Web

Semua langkah di sini **harus dijalankan di komputer Anda sendiri** (bukan di sandbox
Claude), karena butuh akses ke akun Firebase & Cloudflare Anda yang tidak bisa
diakses dari sini.

---

## 1. Setup Firebase Project

Kalau belum ada project Firebase (atau ingin pakai project yang sama dengan
Simpatik14 Android supaya data lama langsung terpakai):

1. Buka [Firebase Console](https://console.firebase.google.com)
2. Aktifkan produk berikut jika belum: **Authentication** (Email/Password),
   **Firestore Database**, **Storage**, **Cloud Messaging**
3. Project Settings > General > scroll ke "Your apps" > tambah **Web app** baru
   (ikon `</>`) jika belum ada — akan muncul object `firebaseConfig`
4. Salin nilai-nilainya ke file `.env` di root project (contoh ada di `.env.example`,
   buat baru jika belum ada):
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

## 2. Deploy Firestore & Storage Security Rules

```bash
npm install -g firebase-tools
firebase login
```

Edit `.firebaserc` — ganti `GANTI_DENGAN_PROJECT_ID_FIREBASE_ANDA` dengan project ID
Firebase Anda (terlihat di Project Settings > General).

**Sebelum deploy ke production, tes dulu di emulator:**
```bash
firebase emulators:start --only firestore,storage
```
Coba login sebagai tiap role (KEPSEK/GURU/WALIKELAS/TU) dan pastikan akses sesuai
harapan sebelum lanjut ke langkah deploy sungguhan.

Deploy rules:
```bash
firebase deploy --only firestore:rules,storage
```

## 3. Set Custom Claim Role untuk Setiap Akun

**Cara A — lewat UI (setelah Cloud Functions di-deploy, lihat langkah 3b):**
Login sebagai KEPSEK/TU → menu "Manajemen Akun" → buat akun staff baru, role
langsung ter-set otomatis. Ini cara yang direkomendasikan.

**Cara B — manual sekali jalan (kalau belum mau deploy Cloud Functions dulu):**
```js
// scripts/set-role.mjs — contoh, sesuaikan uid & role
import { initializeApp, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { readFileSync } from 'fs'

const serviceAccount = JSON.parse(readFileSync('./scripts/serviceAccountKey.json', 'utf-8'))
initializeApp({ credential: cert(serviceAccount) })

await getAuth().setCustomUserClaims('UID_USER_DI_SINI', { role: 'KEPSEK' })
console.log('Selesai. User harus logout-login ulang agar token ter-refresh.')
```

## 3b. Deploy Cloud Functions (Manajemen Akun Staff + FCM Push)

Ini WAJIB kalau ingin memakai menu "Manajemen Akun" atau notifikasi push.
Tanpa ini, tombol-tombol terkait akan menampilkan pesan error yang jelas
(bukan diam-diam gagal), tapi fiturnya tidak akan berfungsi.

```bash
cd functions
npm install
cd ..
firebase deploy --only functions
```

**PENTING — Cloud Functions (2nd gen) butuh Firebase Blaze plan (pay-as-you-go).**
Free Spark plan tidak bisa deploy functions ini sama sekali. Cek Firebase Console
> Usage and billing sebelum deploy. Blaze plan tetap ada free tier bulanan yang
cukup besar untuk skala 1 sekolah — kemungkinan besar tidak akan kena biaya,
tapi Anda perlu daftarkan kartu untuk mengaktifkan plan-nya.

**Catatan keamanan**: `npm audit` di folder `functions/` akan menunjukkan
~8 kerentanan moderate (transitif dari `uuid` di dalam SDK resmi
`firebase-admin`/`@google-cloud/*`). Ini bukan sesuatu yang bisa saya
hindari — ini dependency resmi Google yang wajib dipakai untuk Cloud
Functions, bukan pilihan library pihak ketiga seperti kasus `xlsx`
sebelumnya. Severity-nya moderate (bukan high/critical), khusus di sisi
server (bukan kode yang jalan di browser pengguna), dan akan otomatis
membaik saat Google merilis update. Jalankan `npm audit` sendiri sebelum
deploy untuk cek status terbaru.

## 3c. Setup FCM Web Push (opsional, untuk notifikasi push sungguhan)

1. Firebase Console > Project Settings > Cloud Messaging > Web Push certificates
   > Generate key pair → salin "Key pair" yang muncul
2. Tambahkan ke `.env`:
   ```
   VITE_FIREBASE_VAPID_KEY=isi_dengan_key_pair_tadi
   ```
3. Edit `public/firebase-messaging-sw.js` — ganti semua `GANTI_DENGAN_...`
   dengan nilai `firebaseConfig` Anda yang sama seperti di `.env`
   (file ini TIDAK bisa baca `.env`, jadi nilainya harus ditulis literal)
4. Setelah deploy, coba di halaman Pengaturan → "Aktifkan Notifikasi Push"
5. Untuk tes: buat Pengumuman baru → Cloud Function `sendPengumumanPush`
   akan otomatis mengirim push ke semua yang sudah mengaktifkan notifikasi

## 4. Seed Data Awal (opsional)

Kalau mau isi data Kelas/Siswa/Guru dari data yang sudah Anda berikan:
```bash
node scripts/seed.mjs
```
(butuh `scripts/serviceAccountKey.json` — lihat komentar di dalam file tersebut)

## 5. Deploy ke Cloudflare Pages

### Opsi A — lewat dashboard (paling mudah)
1. Push project ini ke repo GitHub
2. Cloudflare Dashboard > Workers & Pages > Create > Pages > Connect to Git
3. Pilih repo, isi build settings:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Tambahkan environment variables (`VITE_FIREBASE_*`) di Pages > Settings > Environment variables
5. Deploy

### Opsi B — lewat CLI (`wrangler`)
```bash
npm install -g wrangler
wrangler login
npm run build
wrangler pages deploy dist --project-name=simpatik-web
```

### Custom domain
Di Cloudflare Pages > project > Custom domains > tambahkan `simpatik.anyclaw.store`
(asumsikan domain `anyclaw.store` sudah terdaftar di akun Cloudflare `kromdhoni10` yang sama).

## 6. Setelah Deploy — Checklist Verifikasi

- [ ] Login dengan masing-masing role, cek menu & akses sesuai `firestore.rules`
- [ ] Coba check-in Presensi dengan akun yang email-nya cocok dengan data Guru → dropdown harus terkunci otomatis
- [ ] Upload dokumen — cek muncul di Firebase Storage Console
- [ ] Buka dari HP → coba "Add to Home Screen" → pastikan ikon & nama muncul benar
- [ ] Matikan koneksi internet sebentar → pastikan data terakhir masih terbaca (offline persistence)
