#!/usr/bin/env node
/**
 * Seed all data: Guru, Kelas, Siswa
 * Usage: node seed-all.js
 */
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const sa = require('./serviceAccountKey.json');

initializeApp({ credential: cert(sa), projectId: sa.project_id });
const db = getFirestore('simpatik');
const TAHUN = '2026/2027';
const batch = db.batch();

async function main() {
  console.log('=== SEED DATA SMK YPM 14 SUMOBITO ===\n');

  // ========== 1. GURU ==========
  const guruList = [
    'Achmad Siamin, S.Pd',
    'Alfira Tri Emalia, S.Sos',
    'Dra. Tut Wuri',
    'Nur Said, S.Pd',
    'Devi Nur Sugiarti, S.Pd',
    'Mochammad Kholikun Alim, S.Pd',
    'Diyah Ayu Anggraini, S.Pd',
    'Lailiyah Maghfiroh, S.Pd',
    'Dhea Lukita, S.Pd',
    'Nur Kholis, ST',
    'Samiun Alim, ST',
    'Ivan Nur Cahya, A.Md.T',
    'Akhmad Kamaluddin R., S.ST',
    'Hafidz Adiyatma',
    'Candra Cahyono Putra',
    'Badriyah, S.Pd',
    'Deny Saputro, S.Pd',
    "Muhammad Su'ud, S.Pd",
    'Mohammad Zaki Aula Mahsus, S.Pd',
  ];

  console.log('Menyimpan guru...');
  const guruRefs = [];
  for (const nama of guruList) {
    const ref = db.collection('guru').doc();
    batch.set(ref, { nama, email: null });
    guruRefs.push(ref);
  }
  console.log(`  ${guruList.length} guru siap.\n`);

  // ========== 2. KELAS ==========
  const kelasList = [
    'X TJKT',
    'X TKRO 1',
    'X TKRO 2',
    'X TKRO 3',
    'XI TJKT',
    'XI TKRO 1',
    'XI TKRO 2',
    'XI TKRO 3',
    'XII TJKT',
    'XII TKRO 1',
    'XII TKRO 2',
    'XII TKRO 3',
  ];

  console.log('Menyimpan kelas...');
  const kelasMap = {}; // { namaKelas: docRef }
  for (const nama of kelasList) {
    const ref = db.collection('kelas').doc();
    batch.set(ref, { nama, tahunAjaran: TAHUN });
    kelasMap[nama] = ref;
  }
  console.log(`  ${kelasList.length} kelas siap.\n`);

  // ========== 3. SISWA ==========
  const siswaData = {
    'X TJKT': [
      'AKHMAD PUTRA RAMADHAN', 'ALFIN NAZIL', 'ARIF RAHMAN HAKIM',
      'AVRILIA NISFULLAIL', 'BAYU NUH SYAHPUTRA', 'DIANA',
      'FITRIA PUTRI TUNGGA DEWI', 'HILMAN ABD MANAF', 'IKHSAN FIRMANSYAH',
      'IRA PUSPITA', 'M. IBRAHIM AL-GHOZALI', 'M. ZULFAR LATIF RAFIIF BAKHTIAR',
      'MOH AHMAD YOGA BAKTI SETIAWAN', 'MUCHAMMAD KHUSNUL M', 'MUHAMMAD WANDA SYAPUTRA',
      'NENG FIRDA REGINA PUTRI', 'PUTRI KEYSHA SHAKIENA S', 'RAKA IBRAHIM VIRGIAWANSYAH',
      'RIDHO RAHMAT SETIAWAN', 'RYAN ARDIANSYAH', 'SAFAATUL QUSNAH', 'SITI ZUHROTUN DWI R',
    ],
    'X TKRO 1': [
      'A. VABIAN NUR WAKHID', 'ACHMAD CHOIRUMAN', 'ACHMAD NENDI ANDI PRATAMA',
      'ACHMAD RAFLY', 'ADRIANDRA EGI FIRMANSYAH', 'AHMAD RAFI WILDAN',
      'AHMAD ZARONIL MAHBUB', 'AHMAD ZUNAERI ZULMI M', 'AKHMAD ARIL SAILINDRA',
      'AKHMAD FITRA WARDANATA RAMADHAN', 'ANNURIL FIRDIAN', 'DAVA MAULANA IBRAHIM',
      'DERIL EDWIN PRATAMA', 'ERID ASGAD RIDHOMULLOH', 'FAIZAL DWI ALFIANSYAH',
      'FAJAR MUSAFAH', 'FAREL ADITYA', 'HAIKAL ALI IZUDDIN',
      'KAYYIS SABILA ROYAN', 'LEONARDI TITO ADI LEKSONO', 'M. ADAM',
      'M. DAFA VANESA PUTRA', 'M. REVAND ADITAMA R', 'MARDI SUCAHYO',
      'MAULANA RHAMADAN', 'MOCHAMAD AKBAR FIRANSYAH', 'MOCHAMMAD REZA A',
      'MOKHAMMAD ABDUL WAKHID', 'MOKHAMMAD MAHSUN', 'MUCHAMAD PUTRA IRAWAN',
      'MUCHAMMAD FARKHAN PRATAMA', 'MUHAMAD HABIBURROSID', 'MUHAMAD RIKO ARDIANSYAH',
      'MUHAMAD RISQI WIDODO', 'MUHAMMAD ABDILLAH',
    ],
    'X TKRO 2': [
      'MUHAMMAD AGUSTIAN WAHYU RAMADHANI', 'MUHAMMAD AKBAR', 'MUHAMMAD BISYRI',
      'MUHAMMAD FERDIANSYAH', 'MUHAMMAD FURQON ROMADHONI', 'MUHAMMAD ILYAS HIDAYATULLOH',
      'MUHAMMAD NUR SALIM', 'MUHAMMAD RAFEL SAPUTRA', 'MUHAMMAD RENALDO ILHAMZAH',
      'MUHAMMAD RIDHO ALFIANSYAH', 'MUHAMMAD RIFAN', 'MUHAMMAD RISKI ARDIANSYAH',
      'MUHAMMAD SIGIT LAKSONO', 'MUHAMMAD TAUFIK', 'MUHAMMAD WAYSOL QORO',
      'MUHAMMAD ZIDAN RAHMATULLOH', 'MUKHAMAD JAUHAR NEHRU', 'NIKO PUTRA BASUNJAYA',
      'NOVAL WAHYU NIRWANA', 'NOVAN ARDIANSYAH', 'PUTRA FAREL ALFARIZKY',
      'RADITYA PRATAMA PUTRA', 'RAHMAD AGUNG RAMADHANI', 'RANGGA PANATA GAMA',
      'RASYA DWI OKTAVIAN', 'RAYHAN ADITYA', 'RIDHO BAYU SANTOSO',
      'RIGANO AL RAMDHAN', 'RISKY ADITYA FIRMANSYAH', 'RISKY SAIFULLOH',
      'RIZQI ADITYA VIRMANSYAH', 'SATRIA AZAM FALENTINO', 'SATRIO AJI BAGASKORO',
      'VARID DWI PRASETYO',
    ],
    'XI TJKT': [
      'Adinda Dwi Salsabila', 'Ahmad Miqdar Zulfikar', 'Akhmad Yulianto Cahyono Adi',
      'Arga Alfian Agustino', 'Desta Zarqy Amaliyah', 'Evan Setiawan',
      'Gadis Nazwa Ainis Racham', 'Hilmi Ahmad Kholil', 'Lian Novia Muslim',
      'M. Fitrah Ubaidillah', 'M. Seftyan Aunur Rohman', 'Muhammad Zidan Amrulloh',
      'Mukhammat Wahyu Dwi Saputra', 'Raka Setiyawan', 'Rehan Sebastian Salim',
      'Reza Hijrotul Islamiyah', 'Erick Raffisha Putra Pratama', 'Natasya Viviana Aviva',
    ],
    'XI TKRO 1': [
      'Abdul Wahab', 'Achmad Lukman Nur Afandi', 'Achmad Renno Firansyah Putra',
      'Achmad Rizal Zulianto', 'Aditya Setiawan', 'Ahcmat Muhajir',
      'Ahmad Diki Santoso', 'Ahmad Febianto Agustina', 'Ahmad Ibrahim',
      'Ahmad Ikmaludin Arsafi', 'Ahmad Rifki Firmansyah', 'Ahmad Zendi Saputra',
      'Alfan Wahyu Octa', 'Alfin Wahyu Octa', 'Alhabsi Alfian Suseno',
      'Ali Nur Faizin', 'Alif Ardiansyah Saputra', 'Alvian Dwi Permana',
      'Alvino Nauval Dzaki', 'Bambang Ardiansyah Putra', 'Bara Baja Andromeda',
      'Bima Ade Jabbarudin Akbar', 'Catur Putra Adi Nata', 'Dimas Andrian Maulana Putra',
      'Dino Anjasari', 'Dion Adit Yulianto', 'Dygto Fausta Yudhistira',
      'Fahri Aditya Putra Pratama', 'Faisal Ibrahim', 'Faizul Anwar Algifari',
      'Fajar Dwie Febriantoh', 'Muhammad Hanafi Setiawa', 'Ovino Andra Putra',
    ],
    'XI TKRO 2': [
      'Farhan Hidayatulloh Ramadhan', 'Feri Dwi Aldi', 'Fernanda Hansyaraj',
      'Ganni Takbiron Firsatulloh', 'Hafid Darma Maulana', 'Hafiz Larooybavi Pasa',
      'Heri Dwi Prasetio', 'Imam Arroyyan', 'Iqbal Dwi Julianto',
      'Isyroqi Ramadhani', 'Kus Dwi Juneadi Rohits Wahyudi', 'Lutfi Fiqhan Fiddin',
      'Lutfi Herianto', 'M. Alif Romansyah Al Faruq', 'M. Ariel Sunandri',
      'M. Nasril Huda', 'M. Praz Argana', 'M. Raja Ali Aziz',
      'M. Rangga Hidayah Ramadhani', 'M. Riski Maulana Putra', 'M. Shobib As Syafa',
      'Miftakhur Rozak', 'Misbahrul Ulum', 'Mochamad Nazril Ariya Bima',
      'Mohammad Akbar A', 'Mohammad Irfansyah', 'Muchammad Dedik Kurniawan',
      'Muchammad Reyhan Ardiansyah', 'Muhamad Arif Ardiansyah', 'Muhammad Adbul Rasyid',
      'Muhammad Aditya Saputra', 'Rahmat Ramadhan', 'Muhammad Galih Naufalhudin',
    ],
    'XI TKRO 3': [
      'Achmad Bihaqi', 'Agyes Zulviar', 'Fabian Rezan Naxel',
      'Gabrielle Romans Putra Wibowo', 'M. Yusuf Idul Adha', 'Muhammad Choiri',
      'Muhammad Duta Setiawan', 'Muhammad Hafian Khamlul Faqih', 'Muhammad Maulana Zakaria',
      'Muhammad Nuzulul Rahmadhani', 'Muhammad Rajib', 'Muhammad Rifki Hisam',
      'Muhammad Rizki', 'Muhammad Syafaat Ramadhan', 'Nicolas Saputra',
      'Novan Pandya Pratama', 'Nur Faizin Putra Ardita Muchsin', 'Prakasya Wahyu Pratama',
      'Radho Triantana', 'Radit Ardiansyah', 'Raditya Galih Pratama',
      'Raditya Yuga Pratama', 'Rafa Ardianyah', 'Rafael Randika Rafandi Putra',
      'Rafi Dwi Andhika', 'Rangga Alfito', 'Rehan Adi Dewangga Pranata',
      'Rizal Fatkhur Rokhman', 'Rohmat Riski Sugiarto', 'Syam Surya Adi Erlingo',
      'Taufik Bastian', 'Zuan Wisnu Wardana',
    ],
    'XII TJKT': [
      'Abdul Rozak', 'Abu Roffi Dafa Ramadhani', 'Aditiya Putra Pratama',
      'Agus Styo Budi', 'Akbar Havid Ramadhan', 'Andin Putri Agnesia R',
      'Arina Alva Rahmatika', 'Arista Ana Putri', 'Ayu Noviyanti',
      'Danys Aspriyaningsih', 'Dimas Kusuma Putra', 'Fabian Putra Pratama',
      'Fandiego Arva Al Akbar', 'Fira Dewi Lasmana', 'Galoh Husono Adi',
      'Hilmi Yahya Abadi', 'Intan Nur Aini', 'Muhammad Ainul Muzaki',
      'Muhammad Akbar Sampurno', 'Muhammad Andika Pratama', 'Muhammad Dava Rahma Aulia',
      'Muhammad Hafid Faikhi', 'Putri Ayu Wulandhari', 'Putri Najwa Salsabila',
      'Putri Nur Hayati', 'Rega Ardias Ardianto', 'Renata Dwi Febri Hapsari',
      'Rendi Puji Julianingsih', 'Rendy Eka Aditya', 'Risma Ramadhani',
      'Safira Putri Cahya Ningrum', 'Toni Ferdiyansah', 'Wiwit Aura Sagita',
      'Zahrothussyta Rahmawati', 'Wahyu Agung Santoso',
    ],
    'XII TKRO 1': [
      'Afifudin Fihza Priyanto', 'Ahmad Fahri Nur Ilham', 'Ahmad Hafidl Al-Jamil',
      'Ahmad Juan Alieffirano', 'Ahmad Zidan Al Fais', 'Al Hadi Susanto',
      'Alief Muhammad Ibrahim', 'Anas Rudin Abdulloh', 'Andika Putra Prastiya',
      'Arga Mahesa Peratama', 'Arman Bagus Putra', 'Arval Andi Firmansyah',
      'Arvan Agustino Septiyanto', 'Aziz Rehan Yoga Pratama', 'Bagus Budi Ardiyan Sah',
      'Bayu Aji Kusuma', 'Bimo Zeky Hermawan', 'Dafin Bara Aditiya',
      'Dava Ariska Pratama', 'Dennisa Hafiz Pratama', 'Dinda Riko Adi Saputra',
      'Dwi Heru Prasetiyo', 'Dwi Rahmat Iswandiono', 'Dzidane Maulana',
      'Edho Andika Putra', 'Idfan Asril Ridwansyah', 'M. Rizky Yohganes Junivio S',
      'Muhammad Aditya Pratama', 'Muhammad Ali Irfan',
    ],
    'XII TKRO 2': [
      'Fabian Dafa Arbiansyah', 'Farel Adi Adha', 'Farrel Abhipraya Putra A',
      'Galih Wahyu Ardiansyah', 'Imam Shofriaji', "Imam Syafi'i",
      'Iqbal Nur Ridho', 'Kamis Abi Biantoro', 'Louis Putra Prameswara',
      'M Gilang Adi Sauma', 'M. Akbar Ramadani', 'M. Guntur Bawono',
      'M. Nanda Ramadani', 'M. Rivaldo Prastiyo Budi', 'M. Zudha Pratama P',
      'M. Fahri Nur Cahyo', 'M. Nabil Rasyad W', 'M. Rhava Daneskie',
      'M. Syafiq Al Ar Zaqi', 'M. Syifa Ul Khuluq', 'Moch. Bashir',
      'Mochamad Agung Lastiyo', 'Mochamad Dimas Fathur R', 'Mochamad Fauzan Manyila',
      'Muchamad Dava Perdana', 'Muhamad Adam Setiawan', 'Muhammad Raffi Cahyo S',
      'Muhammad Riko Saputro', 'Yogi Aringgah Putra',
    ],
    'XII TKRO 3': [
      'Galang Arya Putra', 'M. Calvin Dwi Aldiansyah', 'M. Dwi Bagus Saputra',
      'M. Fahri Abdul Karim', 'M. Fandi Hidayatulloh', 'M. Farhan Seftio Ramadhani',
      'M. Reyhan Dwi Andika', 'M. Rifqi Kukuh Akbar S', 'M. Rifqi Puguh Akbar S',
      'Muhammad Azka Pratama', 'Muhammad Dwi Andrian', 'Muhammad Erda Ramadhani',
      'Nur Muhamad Ibrahim', 'Puji Setiawan', 'Rahmad Andrian Arifin',
      'Rangga Dany Saputra', 'Reival Mei Hermawan', 'Rizki Dwi Syaputra',
      'Robert Theo Dwi Harianto', 'Rohmad Hadi Suyanto', 'Sasmita Nugraha',
      'Vildayulianto', 'Zaki Nuzulul Amrulloh', 'Zidan Afrian Galih W',
      'Denis Julian Saputra', 'Muhammad Hendra Firmansyah', 'Riyan Subekti',
      'Bagus Satria Mahardika',
    ],
  };

  let totalSiswa = 0;
  console.log('Menyimpan siswa...');
  for (const [kelasNama, siswaNamaList] of Object.entries(siswaData)) {
    const kelasRef = kelasMap[kelasNama];
    if (!kelasRef) {
      console.error(`  ⚠️ Kelas "${kelasNama}" tidak ditemukan, skip ${siswaNamaList.length} siswa`);
      continue;
    }
    for (const nama of siswaNamaList) {
      const ref = db.collection('siswa').doc();
      batch.set(ref, {
        nama,
        kelasId: kelasRef.id,
        kelasNama,
      });
      totalSiswa++;
    }
  }
  console.log(`  ${totalSiswa} siswa siap.\n`);

  // ========== COMMIT ==========
  console.log('Menulis ke Firestore...');
  await batch.commit();
  console.log('\n✅ SEED SELESAI!');
  console.log(`   Guru: ${guruList.length}`);
  console.log(`   Kelas: ${kelasList.length}`);
  console.log(`   Siswa: ${totalSiswa}`);
  console.log(`   Tahun Ajaran: ${TAHUN}`);
}

main().catch((err) => {
  console.error('❌ GAGAL:', err.message);
  process.exit(1);
});
