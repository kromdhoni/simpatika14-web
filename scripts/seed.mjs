// Script seed data awal (Kelas, Siswa, Guru) ke Firestore.
//
// CARA PAKAI:
// 1. Download service account key dari Firebase Console:
//    Project Settings > Service Accounts > Generate New Private Key
// 2. Simpan sebagai scripts/serviceAccountKey.json (JANGAN di-commit ke git)
// 3. Jalankan: node scripts/seed.mjs
//
// Script ini TIDAK dijalankan otomatis — perlu kredensial Firebase project asli.

import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))

const serviceAccount = JSON.parse(
  readFileSync(join(__dirname, 'serviceAccountKey.json'), 'utf-8'),
)

initializeApp({ credential: cert(serviceAccount) })
const db = getFirestore()

const siswaPerKelas = JSON.parse(
  readFileSync(join(__dirname, '../src/data/seed-siswa.json'), 'utf-8'),
)
const guruList = JSON.parse(
  readFileSync(join(__dirname, '../src/data/seed-guru.json'), 'utf-8'),
)

async function seed() {
  // Tahun ajaran saat data ini dikumpulkan — sesuaikan jika perlu sebelum menjalankan seed.
  const TAHUN_AJARAN = '2025/2026'

  console.log('Seeding Kelas...')
  const kelasIdMap = {}
  for (const namaKelas of Object.keys(siswaPerKelas)) {
    const ref = await db.collection('kelas').add({ nama: namaKelas, tahunAjaran: TAHUN_AJARAN })
    kelasIdMap[namaKelas] = ref.id
    console.log(`  + ${namaKelas} (${ref.id})`)
  }

  console.log('Seeding Siswa...')
  let totalSiswa = 0
  for (const [namaKelas, siswaArr] of Object.entries(siswaPerKelas)) {
    for (const namaSiswa of siswaArr) {
      await db.collection('siswa').add({
        nama: namaSiswa,
        kelasId: kelasIdMap[namaKelas],
        kelasNama: namaKelas,
      })
      totalSiswa++
    }
  }
  console.log(`  + ${totalSiswa} siswa`)

  console.log('Seeding Guru...')
  for (const namaGuru of guruList) {
    await db.collection('guru').add({ nama: namaGuru })
  }
  console.log(`  + ${guruList.length} guru`)

  console.log('Selesai.')
}

seed().catch((err) => {
  console.error('Seed gagal:', err)
  process.exit(1)
})
