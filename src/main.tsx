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
