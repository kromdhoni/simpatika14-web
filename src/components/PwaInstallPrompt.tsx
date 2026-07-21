import { useState, useEffect, useCallback } from 'react'
import { Download } from 'lucide-react'

let deferredPrompt: any = null

export default function PwaInstallPrompt() {
  const [show, setShow] = useState(false)
  const [installed, setInstalled] = useState(localStorage.getItem('pwa-installed') === 'true')

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      deferredPrompt = e
      setShow(true)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  // Detect install success
  useEffect(() => {
    const handler = () => {
      setShow(false)
      setInstalled(true)
      localStorage.setItem('pwa-installed', 'true')
    }
    window.addEventListener('appinstalled', handler)
    return () => window.removeEventListener('appinstalled', handler)
  }, [])

  const handleInstall = useCallback(async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const result = await deferredPrompt.userChoice
    if (result.outcome === 'accepted') {
      deferredPrompt = null
    } else {
      setShow(false) // Jangan ganggu lagi kalo ditolak
      localStorage.setItem('pwa-dismissed', 'true')
    }
  }, [])

  if (!show || installed || localStorage.getItem('pwa-dismissed') === 'true') return null

  return (
    <div className="fixed bottom-4 right-4 z-50 animate-slide-up">
      <div className="bg-white dark:bg-zinc-800 rounded-xl shadow-lg border border-line p-4 flex items-center gap-3 max-w-sm">
        <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900/30 rounded-full flex items-center justify-center shrink-0">
          <Download size={18} className="text-brand-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-800 dark:text-zinc-100">Install Aplikasi</p>
          <p className="text-xs text-slate-500 dark:text-zinc-400">Akses lebih cepat dari layar depan</p>
        </div>
        <button
          onClick={handleInstall}
          className="bg-brand-600 text-white px-4 py-2 rounded-lg text-xs font-medium hover:bg-brand-700 transition-colors shrink-0"
        >
          Install
        </button>
        <button
          onClick={() => setShow(false)}
          className="text-slate-400 hover:text-slate-600 shrink-0"
        >
          ✕
        </button>
      </div>
    </div>
  )
}
