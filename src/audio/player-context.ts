import { createContext, useContext } from 'react'

/** What the player needs to know about a playable file. URLs come from src/api, never built here. */
export interface Track {
  identifier: string
  filename: string
  title: string
  creator?: string
  streamUrl: string
  thumbnailUrl?: string
}

export interface PlayerState {
  track: Track | null
  playing: boolean
  currentTime: number
  duration: number
  rate: number
  error: string | null
}

export interface PlayerApi extends PlayerState {
  play: (track: Track) => void
  toggle: () => void
  seek: (seconds: number) => void
  skip: (deltaSeconds: number) => void
  setRate: (rate: number) => void
}

export const PlayerContext = createContext<PlayerApi | null>(null)

export function usePlayer(): PlayerApi {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider')
  return ctx
}
