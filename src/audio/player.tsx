import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { audio, unlockMedia, video } from '@/audio/element'
import { emptyLoop, isActive, loopTarget, setLoopPoint as nextLoop } from '@/audio/loop'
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
  loop: emptyLoop,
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
      loop: emptyLoop,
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
      const jump = loopTarget(el.currentTime, stateRef.current.loop)
      if (jump !== null) el.currentTime = jump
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

  const setLoopPoint = useCallback((which: 'a' | 'b', t?: number) => {
    const el = active.current
    const duration = Number.isFinite(el.duration) ? el.duration : 0
    setState((s) => ({ ...s, loop: nextLoop(s.loop, which, t ?? el.currentTime, duration) }))
  }, [])

  const toggleLoop = useCallback(() => {
    setState((s) => (s.loop.a !== null && s.loop.b !== null ? { ...s, loop: { ...s.loop, enabled: !s.loop.enabled } } : s))
  }, [])

  const clearLoop = useCallback(() => setState((s) => ({ ...s, loop: emptyLoop })), [])

  const getTime = useCallback(() => active.current.currentTime, [])

  // timeupdate fires only about four times a second, too coarse for a tight loop,
  // so check every frame while a loop is active and playing.
  const loopOn = isActive(state.loop)
  useEffect(() => {
    if (!loopOn || !state.playing) return
    let raf = 0
    const tick = () => {
      const el = active.current
      const jump = loopTarget(el.currentTime, stateRef.current.loop)
      if (jump !== null) el.currentTime = jump
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [loopOn, state.playing])

  const api = useMemo<PlayerApi>(
    () => ({ ...state, open, selectFile, toggle, seek, skip, setRate, setLoopPoint, toggleLoop, clearLoop, getTime }),
    [state, open, selectFile, toggle, seek, skip, setRate, setLoopPoint, toggleLoop, clearLoop, getTime],
  )

  return <PlayerContext.Provider value={api}>{children}</PlayerContext.Provider>
}
