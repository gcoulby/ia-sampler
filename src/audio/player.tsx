import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { audio, unlockMedia, video } from '@/audio/element'
import { emptyLoop, isActive, loopTarget, setLoopPoint as nextLoop } from '@/audio/loop'
import { hasFiles, PlayerContext, type PlayerApi, type PlayerState, type Track, type TrackStub } from '@/audio/player-context'

const initial: PlayerState = {
  track: null,
  fileIndex: 0,
  queue: [],
  queueIndex: 0,
  loading: false,
  buffering: false,
  playing: false,
  currentTime: 0,
  duration: 0,
  rate: 1,
  loop: emptyLoop,
  error: null,
}

/** Seconds into a file after which "previous" restarts it rather than going back. */
const RESTART_THRESHOLD = 3

interface Props {
  children: ReactNode
  /** Fetches an item's files. Injected so the player does not depend on the IA client. */
  loadTrack: (stub: TrackStub) => Promise<Track>
}

export function PlayerProvider({ children, loadTrack }: Props) {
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
    // A reopened sample starts on its loop, already looping.
    const start = track.startLoop && track.onlyFile === file.name ? track.startLoop : null
    if (start) el.currentTime = start.a
    setState((s) => ({
      ...s,
      track,
      fileIndex: index,
      loading: false,
      buffering: true,
      loop: start ? { a: start.a, b: start.b, enabled: true } : emptyLoop,
      error: null,
      currentTime: start?.a ?? 0,
      duration: file.length ?? 0,
    }))
    el.play().catch((err: unknown) => {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setState((s) => ({ ...s, playing: false, buffering: false }))
    })
  }, [])

  /** Loads and plays queue[index]; `fromEnd` starts on its last file, for "previous". */
  const playQueueItem = useCallback(
    (queue: TrackStub[], index: number, fromEnd = false) => {
      const stub = queue[index]
      if (!stub) return
      const token = ++openToken.current
      active.current.pause()
      setState((s) => ({
        ...s,
        track: stub,
        queue,
        queueIndex: index,
        fileIndex: 0,
        loading: true,
        loop: emptyLoop,
        error: null,
        currentTime: 0,
        duration: 0,
      }))
      loadTrack(stub).then(
      (track) => {
        if (token !== openToken.current) return // a later tap won
        if (!track.files.length) {
          setState((s) => ({ ...s, track, loading: false, error: 'No playable file in this item.' }))
          return
        }
        playFile(track, fromEnd ? track.files.length - 1 : 0)
      },
      (err: unknown) => {
        if (token !== openToken.current) return
        setState((s) => ({ ...s, loading: false, error: err instanceof Error ? err.message : 'Could not load this item.' }))
      },
    )
    },
    [loadTrack, playFile],
  )

  const open = useCallback(
    (queue: TrackStub[], index: number) => {
      unlockMedia()
      playQueueItem(queue, index)
    },
    [playQueueItem],
  )

  const next = useCallback(() => {
    const s = stateRef.current
    if (hasFiles(s.track) && s.fileIndex < s.track.files.length - 1) playFile(s.track, s.fileIndex + 1)
    else if (s.queueIndex < s.queue.length - 1) playQueueItem(s.queue, s.queueIndex + 1)
  }, [playFile, playQueueItem])

  const previous = useCallback(() => {
    const s = stateRef.current
    const el = active.current
    if (el.currentTime > RESTART_THRESHOLD) el.currentTime = 0
    else if (hasFiles(s.track) && s.fileIndex > 0) playFile(s.track, s.fileIndex - 1)
    else if (s.queueIndex > 0) playQueueItem(s.queue, s.queueIndex - 1, true)
    else el.currentTime = 0
  }, [playFile, playQueueItem])

  // The ended listener is attached once, so it reaches next() through a ref.
  const nextRef = useRef(next)
  useEffect(() => {
    nextRef.current = next
  }, [next])

  useEffect(() => {
    const update = (e: Event) => {
      const el = e.currentTarget as HTMLMediaElement
      if (el !== active.current) return
      // Only wrap while playing, so the user can move freely while paused.
      const jump = el.paused ? null : loopTarget(el.currentTime, stateRef.current.loop)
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
    // Carry on through the record, then the queue.
    const onEnded = (e: Event) => {
      if (e.currentTarget === active.current) nextRef.current()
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
  }, [])

  const selectFile = useCallback((index: number) => {
    const t = stateRef.current.track
    if (hasFiles(t) && t.files[index]) playFile(t, index)
  }, [playFile])

  const toggle = useCallback(() => {
    const el = active.current
    if (!el.src.startsWith('http')) return
    if (el.paused) {
      // With a loop on, play always starts from the loop start.
      const loop = stateRef.current.loop
      if (isActive(loop)) el.currentTime = loop.a
      el.play().catch(() => undefined)
    } else el.pause()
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

  const hasNext = (hasFiles(state.track) && state.fileIndex < state.track.files.length - 1) || state.queueIndex < state.queue.length - 1
  const hasPrevious = state.fileIndex > 0 || state.queueIndex > 0

  const api = useMemo<PlayerApi>(
    () => ({
      ...state,
      open,
      selectFile,
      next,
      previous,
      hasNext,
      hasPrevious,
      toggle,
      seek,
      skip,
      setRate,
      setLoopPoint,
      toggleLoop,
      clearLoop,
      getTime,
    }),
    [state, open, selectFile, next, previous, hasNext, hasPrevious, toggle, seek, skip, setRate, setLoopPoint, toggleLoop, clearLoop, getTime],
  )

  return <PlayerContext.Provider value={api}>{children}</PlayerContext.Provider>
}
