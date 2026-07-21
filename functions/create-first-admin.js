#!/usr/bin/env node
/**
 * Create the first Firebase Auth staff account and set custom claim role.
 *
 * Usage:
 *   node create-first-admin.js --email=user@example.com --password='secret123' --nama='Nama Lengkap' --role=KEPSEK
 *
 * Prerequisites:
 *   1) Download Firebase service account key JSON from:
 *      Firebase Console > Project settings > Service accounts > Generate new private key
 *   2) Save it as: functions/serviceAccountKey.json
 *
 * Notes:
 *   - Role must be one of: KEPSEK, GURU, WALIKELAS, TU
 *   - After running, sign in with the email/password in the web app.
 *   - The user must log out and sign in again after role changes so the ID token refreshes.
 */

const fs = require('fs')
const path = require('path')
const { initializeApp, cert } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const { getFirestore, FieldValue } = require('firebase-admin/firestore')

function usage(exitCode = 0) {
  console.log(`
Create the first Firebase Auth staff account.

Usage:
  node create-first-admin.js --email=user@example.com --password='secret123' --nama='Nama Lengkap' --role=KEPSEK

Required:
  --email      Email login
  --password   Password login (minimum 6 chars)
  --nama       Display name
  --role       KEPSEK | GURU | WALIKELAS | TU

Optional:
  --service-account=/path/to/serviceAccountKey.json
`)
  process.exit(exitCode)
}

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i++) {
    const item = argv[i]
    if (!item.startsWith('--')) continue
    const eq = item.indexOf('=')
    if (eq !== -1) {
      args[item.slice(2, eq)] = item.slice(eq + 1)
      continue
    }
    const key = item.slice(2)
    const next = argv[i + 1]
    if (next && !next.startsWith('--')) {
      args[key] = next
      i++
    } else {
      args[key] = true
    }
  }
  return args
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const email = args.email
  const password = args.password
  const nama = args.nama
  const role = args.role
  const allowedRoles = new Set(['KEPSEK', 'GURU', 'WALIKELAS', 'TU'])

  if (!email || !password || !nama || !role) usage(1)
  if (!allowedRoles.has(role)) {
    console.error('Role tidak valid. Gunakan: KEPSEK, GURU, WALIKELAS, TU')
    process.exit(1)
  }
  if (password.length < 6) {
    console.error('Password minimal 6 karakter.')
    process.exit(1)
  }

  const serviceAccountPath = path.resolve(
    args['service-account'] || path.join(__dirname, 'serviceAccountKey.json'),
  )

  if (!fs.existsSync(serviceAccountPath)) {
    console.error(`Service account tidak ditemukan: ${serviceAccountPath}`)
    console.error('Download dari Firebase Console lalu simpan sebagai functions/serviceAccountKey.json')
    process.exit(1)
  }

  const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'))
  initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.project_id,
  })

  const auth = getAuth()
  const db = getFirestore()

  let userRecord
  try {
    userRecord = await auth.createUser({ email, password, displayName: nama })
  } catch (err) {
    // If user already exists, try to reuse it rather than failing immediately.
    if (String(err?.code || '').includes('auth/email-already-exists')) {
      const existing = await auth.getUserByEmail(email)
      userRecord = existing
      await auth.updateUser(existing.uid, { password, displayName: nama })
    } else {
      throw err
    }
  }

  await auth.setCustomUserClaims(userRecord.uid, { role })
  await db.collection('users').doc(userRecord.uid).set(
    {
      nama,
      email,
      role,
      dibuatPada: FieldValue.serverTimestamp(),
    },
    { merge: true },
  )

  console.log('SUKSES')
  console.log(JSON.stringify({ uid: userRecord.uid, email, nama, role }, null, 2))
  console.log('Login pakai email/password ini, lalu logout-login lagi jika role belum terbaca.')
}

main().catch((err) => {
  console.error('GAGAL:', err && err.stack ? err.stack : err)
  process.exit(1)
})
