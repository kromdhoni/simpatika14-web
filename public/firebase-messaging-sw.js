// Service worker Firebase Cloud Messaging — nama file HARUS persis
// "firebase-messaging-sw.js" dan diakses dari root domain (public/ -> root saat build).

importScripts('https://www.gstatic.com/firebasejs/10.13.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyBgciMfG8hcBGaU82_22I3wzmLCRXLyZHc',
  authDomain: 'simpatika14.firebaseapp.com',
  projectId: 'simpatika14',
  storageBucket: 'simpatika14.firebasestorage.app',
  messagingSenderId: '39689006536',
  appId: '1:39689006536:web:dfaccc5267ff24d067a4fd',
});

const messaging = firebase.messaging();

// Notifikasi saat app di background/tertutup
messaging.onBackgroundMessage((payload) => {
  const { title, body } = payload.notification || {};
  self.registration.showNotification(title || 'Simpatik14', {
    body: body || '',
    icon: '/icons/icon-192.png',
  });
});
