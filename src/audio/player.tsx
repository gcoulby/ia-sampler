import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { audio, unlockMedia, video } from '@/audio/element'
import { hasFiles, PlayerContext, type PlayerApi, type PlayerState, type Track, type TrackStub } from '@/audio/player-context'

const initial: PlayerState = {
  track: null,
  fileIndex: 0,
  loading: false,
  buffering: false,
  playing: false,
  currentTime: 0,
  duration: 0,
  rate: 1,
  error: null,
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PlayerState>(initial)
  const active = useRef<HTMLMediaElement>(audio)
  const stateRef = useRef(state)
  const openToken = useRef(0)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const playFile = useCallback((track: Track, index: number) => {
    const file = track.files[index]
    const el = track.kind === 'movies' ? video : audio
    const other = el === audio ? video : audio
    other.pause()
    active.current = el
    el.src = file.streamUrl
    el.playbackRate = stateRef.current.rate
    setState((s) => ({
      ...s,
      track,
      fileIndex: index,
      loading: false,
      buffering: true,
      error: null,
      currentTime: 0,
      duration: file.length ?? 0,
    }))
    el.play().catch((err: unknown) => {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setState((s) => ({ ...s, playing: false, buffering: false }))
    })
  }, [])

  useEffect(() => {
    const update = (e: Event) => {
      const el = e.currentTarget as HTMLMediaElement
      if (el !== active.current) return
      setState((s) => ({
        ...s,
        playing: !el.paused,
        currentTime: el.currentTime,
        duration: Number.isFinite(el.duration) ? el.duration : s.duration,
      }))
    }
    const onError = (e: Event) => {
      const el = e.currentTarget as HTMLMediaElement
      if (el !== active.current || !el.src.startsWith('http')) return
      setState((s) => ({ ...s, playing: false, loading: false, buffering: false, error: 'Could not play this file.' }))
    }
    // Albums and multi-part recordings carry on to the next file.
    const onEnded = (e: Event) => {
      if (e.currentTarget !== active.current) return
      const s = stateRef.current
      if (hasFiles(s.track) && s.fileIndex < s.track.files.length - 1) playFile(s.track, s.fileIndex + 1)
    }
    const setBuffering = (buffering: boolean) => (e: Event) => {
      if (e.currentTarget === active.current) setState((s) => (s.buffering === buffering ? s : { ...s, buffering }))
    }
    const onWaiting = setBuffering(true)
    const onPlaying = setBuffering(false)
    const events = ['play', 'pause', 'timeupdate', 'durationchange', 'loadedmetadata', 'seeked'] as const
    for (const el of [audio, video]) {
      events.forEach((ev) => el.addEventListener(ev, update))
      el.addEventListener('error', onError)
      el.addEventListener('ended', onEnded)
      el.addEventListener('ended', update)
      el.addEventListener('waiting', onWaiting)
      el.addEventListener('playing', onPlaying)
      el.addEventListener('pause', onPlaying)
    }
    return () => {
      for (const el of [audio, video]) {
        events.forEach((ev) => el.removeEventListener(ev, update))
        el.removeEventListener('error', onError)
        el.removeEventListener('ended', onEnded)
        el.removeEventListener('ended', update)
        el.removeEventListener('waiting', onWaiting)
        el.removeEventListener('playing', onPlaying)
        el.removeEventListener('pause', onPlaying)
      }
    }
  }, [playFile])

  const open = useCallback((stub: TrackStub, load: () => Promise<Track>) => {
    unlockMedia()
    const token = ++openToken.current
    active.current.pause()
    setState((s) => ({ ...s, track: stub, fileIndex: 0, loading: true, error: null, currentTime: 0, duration: 0 }))
    load().then(
      (track) => {
        if (token !== openToken.current) return // a later tap won
        if (!track.files.length) {
          setState((s) => ({ ...s, track, loading: false, error: 'No playable file in this item.' }))
          return
        }
        playFile(track, 0)
      },
      (err: unknown) => {
        if (token !== openToken.current) return
        setState((s) => ({ ...s, loading: false, error: err instanceof Error ? err.message : 'Could not load this item.' }))
      },
    )
  }, [playFile])

  const selectFile = useCallback((index: number) => {
    const t = stateRef.current.track
    if (hasFiles(t) && t.files[index]) playFile(t, index)
  }, [playFile])

  const toggle = useCallback(() => {
    const el = active.current
    if (!el.src.startsWith('http')) return
    if (el.paused) el.play().catch(() => undefined)
    else el.pause()
  }, [])

  const seek = useCallback((seconds: number) => {
    const el = active.current
    const max = Number.isFinite(el.duration) ? el.duration : seconds
    el.currentTime = Math.min(Math.max(0, seconds), max)
  }, [])

  const skip = useCallback((delta: number) => seek(active.current.currentTime + delta), [seek])

  const setRate = useCallback((rate: number) => {
    active.current.playbackRate = rate
    setState((s) => ({ ...s, rate }))
  }, [])

  const api = useMemo<PlayerApi>(
    () => ({ ...state, open, selectFile, toggle, seek, skip, setRate }),
    [state, open, selectFile, toggle, seek, skip, setRate],
  )

  return <PlayerContext.Provider value={api}>{children}</PlayerContext.Provider>
}
