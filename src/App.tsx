import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from './lib/firebase'
import { useAuthStore } from './store/authStore'
import { resolveUserRole } from './lib/resolveUserRole'
import AppShell from './layouts/AppShell'
import SiswaAppShell from './layouts/SiswaAppShell'
import LoginPage from './pages/auth/LoginPage'
import DashboardPage from './pages/dashboard/DashboardPage'
import GuruPage from './pages/guru/GuruPage'
import KelasPage from './pages/kelas/KelasPage'
import SiswaPage from './pages/siswa/SiswaPage'
import MataPelajaranPage from './pages/mata-pelajaran/MataPelajaranPage'
import JadwalPage from './pages/jadwal/JadwalPage'
import AbsensiPage from './pages/absensi/AbsensiPage'
import NilaiPage from './pages/nilai/NilaiPage'
import TugasPage from './pages/tugas/TugasPage'
import PengumumanPage from './pages/pengumuman/PengumumanPage'
import JurnalPage from './pages/jurnal/JurnalPage'
import NotifikasiPage from './pages/notifikasi/NotifikasiPage'
import KuisPage from './pages/kuis/KuisPage'
import KuisDetailPage from './pages/kuis/KuisDetailPage'
import DokumenPage from './pages/dokumen/DokumenPage'
import PengaturanPage from './pages/pengaturan/PengaturanPage'
import LainnyaPage from './pages/lainnya/LainnyaPage'
import LaporanAbsensiPage from './pages/laporan/LaporanAbsensiPage'
import LaporanNilaiPage from './pages/laporan/LaporanNilaiPage'
import LaporanStatistikPage from './pages/laporan/LaporanStatistikPage'
import LaporanExportPage from './pages/laporan/LaporanExportPage'
import AkunManagementPage from './pages/admin/AkunManagementPage'
import PenggunaPage from './pages/pengguna/PenggunaPage'
import RolePermissionPage from './pages/role-permission/RolePermissionPage'
import BackupPage from './pages/backup/BackupPage'
import ImportMasterPage from './pages/master/ImportMasterPage'
import RaporPage from './pages/rapor/RaporPage'
import KalenderAkademikPage from './pages/kalender-akademik/KalenderAkademikPage'
import LogAktivitasPage from './pages/log-aktivitas/LogAktivitasPage'
import InventarisPage from './pages/inventaris/InventarisPage'
import BKDashboardPage from './pages/bk/BKDashboardPage'
import BKPelanggaranPage from './pages/bk/BKPelanggaranPage'
import BKKonselingPage from './pages/bk/BKKonselingPage'
import BKKarirPage from './pages/bk/BKKarirPage'
import BKAngketPage from './pages/bk/BKAngketPage'
import BKHomeVisitPage from './pages/bk/BKHomeVisitPage'
import BKLaporanPage from './pages/bk/BKLaporanPage'
import SidebarPlaceholder from './pages/_placeholder/SidebarPlaceholder'
import ExamTakingPage from './pages/kuis/ExamTakingPage'
import SiswaExamListPage from './pages/siswa/SiswaExamListPage'
import SiswaLoginPage from './pages/siswa/SiswaLoginPage'
import SiswaDashboardPage from './pages/siswa/SiswaDashboardPage'
import SiswaAbsensiPage from './pages/siswa/SiswaAbsensiPage'
import SiswaNilaiPage from './pages/siswa/SiswaNilaiPage'
import SiswaJadwalPage from './pages/siswa/SiswaJadwalPage'
import SiswaProfilPage from './pages/siswa/SiswaProfilPage'
import SiswaManageAkunPage from './pages/siswa/SiswaManageAkunPage'
import GuruManageAkunPage from './pages/guru/GuruManageAkunPage'
import SiswaTugasPage from './pages/siswa/SiswaTugasPage'
import { useTheme } from './lib/useTheme'
import { usePermission } from './lib/usePermission'
import OfflineBanner from './components/OfflineBanner'
import PwaInstallPrompt from './components/PwaInstallPrompt'
import SwUpdateNotifier from './components/SwUpdateNotifier'

function RequireAuth({ children, role }: { children: React.ReactNode; role?: string }) {
  const { user, loading } = useAuthStore()
  if (loading) return <div className="p-6 text-center text-sm text-slate-500">Memuat...</div>
  if (!user) return <Navigate to="/login" replace />
  if (role && user.role !== role) {
    // Jika role tidak sesuai, redirect ke halaman yang sesuai
    if (user.role === 'SISWA') return <Navigate to="/siswa/dashboard" replace />
    return <Navigate to="/" replace />
  }
  return <>{children}</>
}

export default function App() {
  const setUser = useAuthStore((s) => s.setUser)
  const setLoading = useAuthStore((s) => s.setLoading)
  useTheme()

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null)
        setLoading(false)
        return
      }
      const tokenResult = await firebaseUser.getIdTokenResult()
      const role = await resolveUserRole(
        firebaseUser.uid,
        firebaseUser.email ?? '',
        tokenResult.claims.role as string | undefined,
      )
      setUser({
        uid: firebaseUser.uid,
        email: firebaseUser.email ?? '',
        nama: firebaseUser.displayName ?? (tokenResult.claims.nama as string) ?? firebaseUser.email ?? '',
        role,
      })
      setLoading(false)
    })
    return unsub
  }, [setUser, setLoading])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/kuis/:kuisId/kerjakan" element={<ExamTakingPage />} />
        <Route path="/siswa/kuis" element={<SiswaExamListPage />} />
        <Route
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/guru" element={<GuruPage />} />
          <Route path="/siswa" element={<SiswaPage />} />
          <Route path="/kelas" element={<KelasPage />} />
          <Route path="/mata-pelajaran" element={<MataPelajaranPage />} />
          <Route path="/jadwal" element={<JadwalPage />} />
          <Route path="/absensi" element={<AbsensiPage />} />
          <Route path="/nilai" element={<NilaiPage />} />
          <Route path="/tugas" element={<TugasPage />} />
          <Route path="/pengumuman" element={<PengumumanPage />} />
          <Route path="/jurnal" element={<JurnalPage />} />
          <Route path="/notifikasi" element={<NotifikasiPage />} />
          <Route path="/kuis" element={<KuisPage />} />
          <Route path="/kuis/:kuisId" element={<KuisDetailPage />} />
          <Route path="/dokumen" element={<DokumenPage />} />
          <Route path="/pengaturan" element={<PengaturanPage />} />
          <Route path="/laporan" element={<Navigate to="/laporan/absensi" replace />} />
          <Route path="/laporan/absensi" element={<LaporanAbsensiPage />} />
          <Route path="/laporan/nilai" element={<LaporanNilaiPage />} />
          <Route path="/laporan/statistik" element={<LaporanStatistikPage />} />
          <Route path="/laporan/export" element={<LaporanExportPage />} />
          <Route path="/lainnya" element={<LainnyaPage />} />
          <Route path="/admin/akun" element={<AkunManagementPage />} />
          {/* Sidebar placeholder routes */}
          <Route path="/modul-ajar" element={<SidebarPlaceholder />} />
          <Route path="/inventaris" element={<InventarisPage />} />
          <Route path="/bk/dashboard" element={<BKDashboardPage />} />
          <Route path="/bk/pelanggaran" element={<BKPelanggaranPage />} />
          <Route path="/bk/konseling" element={<BKKonselingPage />} />
          <Route path="/bk/karir" element={<BKKarirPage />} />
          <Route path="/bk/angket" element={<BKAngketPage />} />
          <Route path="/bk/homevisit" element={<BKHomeVisitPage />} />
          <Route path="/bk/laporan" element={<BKLaporanPage />} />
          <Route path="/ruangan" element={<SidebarPlaceholder />} />
          <Route path="/peminjaman" element={<SidebarPlaceholder />} />
          <Route path="/pengguna" element={<PenggunaPage />} />
          <Route path="/role-permission" element={<RolePermissionPage />} />
          <Route path="/backup" element={<BackupPage />} />
          <Route path="/import-master" element={<ImportMasterPage />} />
          <Route path="/rapor" element={<RaporPage />} />
          <Route path="/kalender-akademik" element={<KalenderAkademikPage />} />
          <Route path="/log-aktivitas" element={<LogAktivitasPage />} />
          <Route path="/admin/akun-siswa" element={<SiswaManageAkunPage />} />
          <Route path="/admin/akun-guru" element={<GuruManageAkunPage />} />
          {/* Redirect old /presensi to /absensi */}
          <Route path="/presensi" element={<Navigate to="/absensi" replace />} />
        </Route>

        {/* Portal Siswa */}
        <Route path="/siswa/masuk" element={<SiswaLoginPage />} />
        <Route
          element={
            <RequireAuth role="SISWA">
              <SiswaAppShell />
            </RequireAuth>
          }
        >
          <Route path="/siswa/dashboard" element={<SiswaDashboardPage />} />
          <Route path="/siswa/absensi" element={<SiswaAbsensiPage />} />
          <Route path="/siswa/tugas" element={<SiswaTugasPage />} />
          <Route path="/siswa/nilai" element={<SiswaNilaiPage />} />
          <Route path="/siswa/jadwal" element={<SiswaJadwalPage />} />
          <Route path="/siswa/profil" element={<SiswaProfilPage />} />
        </Route>
      </Routes>
      <OfflineBanner />
      <PwaInstallPrompt />
      <SwUpdateNotifier />
    </BrowserRouter>
  )
}
