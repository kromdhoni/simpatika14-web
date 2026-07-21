import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './lib/i18n'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'

// Tangkap error global supaya tidak blank
window.addEventListener('error', (e) => {
  document.body.innerHTML = `<div style="padding:2rem;max-width:700px;margin:0 auto;font-family:sans-serif">
    <h2 style="color:#dc2626">Runtime Error</h2>
    <pre style="background:#f1f5f9;padding:1rem;border-radius:8px;font-size:13px;overflow:auto">${e.message || e.error?.stack || e.error || 'Unknown error'}</pre>
  </div>`
  e.preventDefault()
})

window.addEventListener('unhandledrejection', (e) => {
  document.body.innerHTML = `<div style="padding:2rem;max-width:700px;margin:0 auto;font-family:sans-serif">
    <h2 style="color:#dc2626">Unhandled Promise Rejection</h2>
    <pre style="background:#f1f5f9;padding:1rem;border-radius:8px;font-size:13px;overflow:auto">${e.reason?.stack || e.reason || 'Unknown'}</pre>
  </div>`
  e.preventDefault()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
