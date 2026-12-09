import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from '@/App'
import { PlayerProvider } from '@/audio/player'
import { loadTrack } from '@/features/player/load'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PlayerProvider loadTrack={loadTrack}>
      <App />
    </PlayerProvider>
  </StrictMode>,
)

// Offline shell and installability. Production only: in development it would serve stale modules.
// Needs a secure context, so it does nothing over plain http on the LAN.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined)
  })
}
