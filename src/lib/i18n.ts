import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

// CATATAN CAKUPAN: baru string UI umum yang di-translate (lihat resources di bawah).
// Menerjemahkan seluruh teks di 13 modul adalah pekerjaan terpisah yang lebih besar —
// belum dikerjakan di sini, supaya tidak terkesan "selesai" padahal baru sebagian.
const resources = {
  id: {
    translation: {
      settings: 'Pengaturan',
      language: 'Bahasa',
      theme: 'Tampilan',
      light: 'Terang',
      dark: 'Gelap',
      system: 'Ikuti Sistem',
      account: 'Akun',
      logout: 'Keluar',
    },
  },
  en: {
    translation: {
      settings: 'Settings',
      language: 'Language',
      theme: 'Appearance',
      light: 'Light',
      dark: 'Dark',
      system: 'System',
      account: 'Account',
      logout: 'Log out',
    },
  },
  jv: {
    translation: {
      settings: 'Setelan',
      language: 'Basa',
      theme: 'Tampilan',
      light: 'Padhang',
      dark: 'Peteng',
      system: 'Miturut Sistem',
      account: 'Akun',
      logout: 'Metu',
    },
  },
}

i18n.use(initReactI18next).init({
  resources,
  lng: localStorage.getItem('simpatik14-lang') || 'id',
  fallbackLng: 'id',
  interpolation: { escapeValue: false },
})

export default i18n
