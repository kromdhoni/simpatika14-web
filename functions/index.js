// Cloud Functions — Simpatik14 Web
//
// >>> BAGIAN YANG PERLU ANDA LAKUKAN SENDIRI (tidak bisa dari sandbox Claude): <<<
// 1. `firebase init functions` di root project (pilih "Use an existing project",
//    JavaScript, jangan overwrite index.js ini)
// 2. `cd functions && npm install`
// 3. Cloud Functions (2nd gen) BUTUH Firebase Blaze plan (pay-as-you-go).
//    Free Spark plan TIDAK BISA deploy functions ini. Cek billing di Firebase Console
//    sebelum deploy, atau `firebase deploy --only functions` akan gagal.
// 4. `firebase deploy --only functions`
// 5. Untuk FCM: dapatkan VAPID key di Firebase Console > Project Settings > Cloud
//    Messaging > Web Push certificates > Generate key pair. Masukkan ke
//    `.env` sebagai VITE_FIREBASE_VAPID_KEY (lihat src/lib/messaging.ts).

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const admin = require('firebase-admin');

admin.initializeApp();

const ADMIN_ROLES = ['KEPSEK', 'TU'];

function assertIsAdmin(request) {
  const role = request.auth?.token?.role;
  if (!request.auth || !ADMIN_ROLES.includes(role)) {
    throw new HttpsError('permission-denied', 'Hanya KEPSEK/TU yang boleh mengelola akun staff.');
  }
}

/**
 * Membuat akun staff baru (Firebase Auth) + set custom claim role + dokumen users/{uid}.
 * Dipanggil dari frontend via httpsCallable('createStaffAccount').
 *
 * Input: { email, password, nama, role }
 * role harus salah satu: KEPSEK | GURU | WALIKELAS | TU
 */
exports.createStaffAccount = onCall(async (request) => {
  assertIsAdmin(request);

  const { email, password, nama, role } = request.data || {};
  const VALID_ROLES = ['KEPSEK', 'GURU', 'WALIKELAS', 'TU'];

  if (!email || !password || !nama || !VALID_ROLES.includes(role)) {
    throw new HttpsError('invalid-argument', 'Data tidak lengkap atau role tidak valid.');
  }
  if (password.length < 6) {
    throw new HttpsError('invalid-argument', 'Password minimal 6 karakter.');
  }

  const userRecord = await admin.auth().createUser({ email, password, displayName: nama });
  await admin.auth().setCustomUserClaims(userRecord.uid, { role });
  await admin.firestore().collection('users').doc(userRecord.uid).set({
    nama,
    email,
    role,
    dibuatPada: admin.firestore.FieldValue.serverTimestamp(),
  });

  return { uid: userRecord.uid };
});

/**
 * Daftar akun staff (dari Firebase Auth, bukan cuma Firestore, supaya status
 * aktif/nonaktif akurat). Dipanggil via httpsCallable('listStaffAccounts').
 */
exports.listStaffAccounts = onCall(async (request) => {
  assertIsAdmin(request);

  const result = await admin.auth().listUsers(1000);
  return result.users.map((u) => ({
    uid: u.uid,
    email: u.email,
    nama: u.displayName ?? '',
    role: u.customClaims?.role ?? '(belum di-set)',
    disabled: u.disabled,
  }));
});

/**
 * Ubah role staff yang sudah ada. Dipanggil via httpsCallable('setStaffRole').
 * Input: { uid, role }
 */
exports.setStaffRole = onCall(async (request) => {
  assertIsAdmin(request);

  const { uid, role } = request.data || {};
  const VALID_ROLES = ['KEPSEK', 'GURU', 'WALIKELAS', 'TU'];
  if (!uid || !VALID_ROLES.includes(role)) {
    throw new HttpsError('invalid-argument', 'uid atau role tidak valid.');
  }

  await admin.auth().setCustomUserClaims(uid, { role });
  await admin.firestore().collection('users').doc(uid).set({ role }, { merge: true });

  return { success: true };
});

/**
 * Nonaktifkan/aktifkan akun staff (bukan hapus permanen — lebih aman).
 * Input: { uid, disabled }
 */
exports.setStaffDisabled = onCall(async (request) => {
  assertIsAdmin(request);

  const { uid, disabled } = request.data || {};
  if (!uid || typeof disabled !== 'boolean') {
    throw new HttpsError('invalid-argument', 'uid atau disabled tidak valid.');
  }

  await admin.auth().updateUser(uid, { disabled });
  return { success: true };
});

/**
 * Trigger otomatis: setiap ada dokumen baru di /pengumuman, kirim FCM push
 * ke semua token yang tersimpan di /fcmTokens.
 * CATATAN: butuh token tersimpan dulu — lihat src/lib/messaging.ts di frontend
 * yang menyimpan token ke koleksi ini saat user mengizinkan notifikasi.
 */
exports.sendPengumumanPush = onDocumentCreated('pengumuman/{pengumumanId}', async (event) => {
  const data = event.data?.data();
  if (!data) return;

  const tokensSnap = await admin.firestore().collection('fcmTokens').get();
  const tokens = tokensSnap.docs.map((d) => d.data().token).filter(Boolean);

  if (tokens.length === 0) {
    console.log('Tidak ada token FCM tersimpan, lewati pengiriman push.');
    return;
  }

  const message = {
    notification: {
      title: `Pengumuman: ${data.judul}`,
      body: data.isi?.slice(0, 100) ?? '',
    },
    tokens,
  };

  const response = await admin.messaging().sendEachForMulticast(message);
  console.log(`Push terkirim: ${response.successCount} berhasil, ${response.failureCount} gagal.`);

  // Bersihkan token yang sudah tidak valid (uninstall app, dsb)
  response.responses.forEach((res, i) => {
    if (!res.success) {
      admin.firestore().collection('fcmTokens').doc(tokensSnap.docs[i].id).delete().catch(() => {});
    }
  });
});
