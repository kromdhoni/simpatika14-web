import { useState, useEffect } from 'react'
import { collection, query, where, getCountFromServer, Timestamp } from 'firebase/firestore'
import { db } from '../../lib/firebase'

export default function BKDashboardPage() {
  const [stats, setStats] = useState({ pelanggaran: 0, konseling: 0, homevisit: 0 })

  useEffect(() => {
    const startOfMonth = Timestamp.fromDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
    async function load() {
      const [p, k, h] = await Promise.all([
        getCountFromServer(query(collection(db, 'bkPelanggaran'), where('tanggal', '>=', startOfMonth))),
        getCountFromServer(query(collection(db, 'bkKonseling'), where('tanggal', '>=', startOfMonth))),
        getCountFromServer(query(collection(db, 'bkHomeVisit'), where('tanggal', '>=', startOfMonth))),
      ])
      setStats({ pelanggaran: p.data().count, konseling: k.data().count, homevisit: h.data().count })
    }
    load()
  }, [])

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Dashboard BK</h1>
      <p className="text-slate-500 dark:text-slate-400 mt-1 mb-6">Bimbingan Konseling — SMK YPM 14 Sumobito</p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="text-sm text-slate-500 dark:text-slate-400">Pelanggaran Bulan Ini</div>
          <div className="text-3xl font-bold text-red-600 mt-1">{stats.pelanggaran}</div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="text-sm text-slate-500 dark:text-slate-400">Sesi Konseling Bulan Ini</div>
          <div className="text-3xl font-bold text-blue-600 mt-1">{stats.konseling}</div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-xl p-5 shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="text-sm text-slate-500 dark:text-slate-400">Home Visit Bulan Ini</div>
          <div className="text-3xl font-bold text-amber-600 mt-1">{stats.homevisit}</div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
        <h2 className="text-lg font-semibold text-slate-700 dark:text-slate-200 mb-2">Selamat Datang di Modul BK</h2>
        <p className="text-slate-500 dark:text-slate-400">
          Gunakan menu sidebar untuk mengelola pelanggaran siswa, sesi konseling, bimbingan karir,
          angket psikologis, kunjungan rumah, dan laporan BK.
        </p>
      </div>
    </div>
  )
}
