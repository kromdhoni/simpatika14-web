// Service Worker: PWA caching + FCM push notification + SW update handling
const CACHE_NAME = 'simpatik14-v2'
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
]

// Install — skip waiting agar langsung aktif
self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {})
    })
  )
})

// Activate — bersihkan cache lama + klaim klien
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  )
  event.waitUntil(clients.claim())
})

// Fetch — strategi hybrid
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Skip non-GET dan API calls
  if (request.method !== 'GET') return
  if (url.hostname.includes('firestore') || url.hostname.includes('firebasestorage')) return
  if (url.hostname.includes('googleapis') || url.hostname.includes('gstatic.com')) return

  // HTML — network-first
  if (request.headers.get('Accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const clone = res.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
          return res
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('/offline.html')))
    )
    return
  }

  // Static assets — cache-first
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone()
          caches.open(CACHE_NAME).then((cache) => {
            try { cache.put(request, clone) } catch {}
          })
        }
        return res
      })
    })
  )
})

// Pesan dari klien — skip waiting
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

// FCM — notifikasi push background
importScripts('https://www.gstatic.com/firebasejs/10.13.0/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.13.0/firebase-messaging-compat.js')

firebase.initializeApp({
  apiKey: 'AIzaSyBgciMfG8hcBGaU82_22I3wzmLCRXLyZHc',
  authDomain: 'simpatika14.firebaseapp.com',
  projectId: 'simpatika14',
  storageBucket: 'simpatika14.firebasestorage.app',
  messagingSenderId: '39689006536',
  appId: '1:39689006536:web:dfaccc5267ff24d067a4fd',
})

const messaging = firebase.messaging()

messaging.onBackgroundMessage((payload) => {
  const { title, body } = payload.notification || {}
  self.registration.showNotification(title || 'Simpatika14', {
    body: body || '',
    icon: '/icons/icon-192.png',
  })
})
