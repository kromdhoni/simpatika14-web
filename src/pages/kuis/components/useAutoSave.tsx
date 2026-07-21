import { useRef, useEffect, useCallback, useState } from 'react'

type SaveStatus = 'saved' | 'saving' | 'error' | 'idle'

interface AutoSaveOptions<T> {
  data: T
  onSave: (data: T) => Promise<void>
  delay?: number // ms
  enabled?: boolean
}

export function useAutoSave<T>({ data, onSave, delay = 3000, enabled = true }: AutoSaveOptions<T>) {
  const [status, setStatus] = useState<SaveStatus>('idle')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dataRef = useRef(data)
  dataRef.current = data
  const savingRef = useRef(false)

  const save = useCallback(async () => {
    if (savingRef.current) return
    savingRef.current = true
    setStatus('saving')
    try {
      await onSave(dataRef.current)
      setStatus('saved')
    } catch {
      setStatus('error')
    }
    savingRef.current = false
  }, [onSave])

  // Auto-save on data change
  useEffect(() => {
    if (!enabled) return
    if (timerRef.current) clearTimeout(timerRef.current)
    setStatus('idle')
    timerRef.current = setTimeout(save, delay)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [data, delay, enabled, save])

  // Manual save trigger
  const triggerSave = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    save()
  }, [save])

  // Reset status after showing "saved" for a bit
  useEffect(() => {
    if (status === 'saved') {
      const t = setTimeout(() => setStatus('idle'), 2000)
      return () => clearTimeout(t)
    }
  }, [status])

  // Keyboard shortcut: Ctrl+S
  useEffect(() => {
    if (!enabled) return
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        triggerSave()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [enabled, triggerSave])

  return { status, triggerSave }
}

export function SaveIndicator({ status }: { status: SaveStatus }) {
  if (status === 'idle') return null
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded ${
      status === 'saved' ? 'text-green-600 bg-green-50 dark:bg-green-900/20' :
      status === 'saving' ? 'text-amber-600 bg-amber-50 dark:bg-amber-900/20' :
      'text-red-600 bg-red-50 dark:bg-red-900/20'
    }`}>
      {status === 'saved' && '🟢 Tersimpan'}
      {status === 'saving' && '🟡 Menyimpan...'}
      {status === 'error' && '🔴 Gagal simpan'}
    </span>
  )
}
