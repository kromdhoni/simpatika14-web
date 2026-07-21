import { useState, useEffect } from 'react'
import { RefreshCw } from 'lucide-react'

export default function SwUpdateNotifier() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null)

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return

    // Listen for updates on the registration
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      if (reg.waiting) {
        setWaitingWorker(reg.waiting)
        return
      }

      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing
        if (!newWorker) return

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            setWaitingWorker(newWorker)
          }
        })
      })
    })
  }, [])

  const handleUpdate = () => {
    if (!waitingWorker) return
    // Send skip waiting message then reload
    waitingWorker.postMessage({ type: 'SKIP_WAITING' })
    window.location.reload()
  }

  if (!waitingWorker) return null

  return (
    <div className="fixed bottom-20 right-4 z-50 animate-slide-up">
      <div className="bg-white dark:bg-zinc-800 rounded-xl shadow-lg border border-line p-4 flex items-center gap-3 max-w-sm">
        <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center shrink-0">
          <RefreshCw size={18} className="text-blue-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-800 dark:text-zinc-100">Update Tersedia</p>
          <p className="text-xs text-slate-500 dark:text-zinc-400">Versi baru siap digunakan</p>
        </div>
        <button
          onClick={handleUpdate}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-xs font-medium hover:bg-blue-700 transition-colors shrink-0"
        >
          Muat Ulang
        </button>
      </div>
    </div>
  )
}
