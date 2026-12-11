import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { GameProvider } from './lib/store'
import { App } from './App'
import { applyPrefs } from './lib/prefs'

applyPrefs()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProvider>
      <App />
    </GameProvider>
  </StrictMode>,
)

// not inside frames (embedded previews block service workers)
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.top === window) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined)
  })
}
