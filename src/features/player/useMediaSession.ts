import { useEffect, useRef } from 'react'
import { hasFiles, usePlayer, type PlayerApi } from '@/audio/player-context'
import { displayName } from './names'

/** What the lock screen, Control Centre and headphone buttons show. */
export function nowPlaying(p: Pick<PlayerApi, 'track' | 'fileIndex'>): { title: string; artist: string; album: string } | null {
  const t = p.track
  if (!t) return null
  const file = hasFiles(t) ? t.files[p.fileIndex] : undefined
  // On a record with several files, the file is the track and the record is the album.
  const many = hasFiles(t) && t.files.length > 1
  return {
    title: many && file ? displayName(file.name) : t.title,
    artist: t.creator ?? (t.year ? String(t.year) : ''),
    album: many ? t.title : '',
  }
}

/**
 * Wires the player to the Media Session API: lock-screen artwork and text, play, pause,
 * previous and next, and a seekable position. Skip ±10 s is left out on purpose: iOS shows
 * those in place of previous and next, and moving through a crate matters more.
 * Also names the tab after the playing track.
 */
export function useMediaSession(): void {
  const p = usePlayer()
  const api = useRef(p)
  useEffect(() => {
    api.current = p
  })

  const info = nowPlaying(p)
  const title = info?.title
  const artist = info?.artist
  const album = info?.album
  const artwork = p.track?.thumbnailUrl

  useEffect(() => {
    document.title = title ? `${title} · Rummage` : 'Rummage'
    if (!('mediaSession' in navigator)) return
    navigator.mediaSession.metadata = title
      ? new MediaMetadata({ title, artist, album, artwork: artwork ? [{ src: artwork, sizes: '180x180' }] : [] })
      : null
  }, [title, artist, album, artwork])

  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    const ms = navigator.mediaSession
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => !api.current.playing && api.current.toggle()],
      ['pause', () => api.current.playing && api.current.toggle()],
      ['previoustrack', () => api.current.previous()],
      ['nexttrack', () => api.current.next()],
      ['seekto', (d) => d.seekTime !== undefined && api.current.seek(d.seekTime)],
    ]
    for (const [action, handler] of handlers) {
      try {
        ms.setActionHandler(action, handler)
      } catch {
        // Older browsers reject actions they do not know.
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          ms.setActionHandler(action, null)
        } catch {
          // As above.
        }
      }
    }
  }, [])

  const { playing, duration, rate, currentTime, track } = p
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    navigator.mediaSession.playbackState = track ? (playing ? 'playing' : 'paused') : 'none'
  }, [playing, track])

  useEffect(() => {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return
    try {
      if (duration > 0 && Number.isFinite(duration)) {
        navigator.mediaSession.setPositionState({ duration, playbackRate: rate, position: Math.min(Math.max(0, currentTime), duration) })
      } else navigator.mediaSession.setPositionState()
    } catch {
      // Throws on inconsistent values mid-load; the next update corrects it.
    }
  }, [duration, rate, currentTime])
}
