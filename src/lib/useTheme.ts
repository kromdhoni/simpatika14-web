import { useEffect, useState } from 'react'

export type ThemePref = 'light' | 'dark' | 'system'
const STORAGE_KEY = 'simpatik14-theme'

function applyTheme(pref: ThemePref) {
  const isDark =
    pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', isDark)
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemePref>(
    () => (localStorage.getItem(STORAGE_KEY) as ThemePref) || 'system',
  )

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  function setTheme(pref: ThemePref) {
    localStorage.setItem(STORAGE_KEY, pref)
    setThemeState(pref)
  }

  return { theme, setTheme }
}
