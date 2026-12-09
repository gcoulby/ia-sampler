import { useEffect, useRef } from 'react'
import type { LoopRegion } from '@/audio/loop'
import { peakAt } from '@/audio/peaks'
import { cn } from '@/lib/utils'

interface Props {
  /** null draws a plain progress bar (video, long files, or when the waveform is unavailable). */
  peaks: Float32Array | null
  loading?: boolean
  duration: number
  loop: LoopRegion
  getTime: () => number
  /** Visible window in seconds; defaults to the whole file. */
  view?: { start: number; end: number }
  onSeek: (t: number) => void
  onLoopPoint: (which: 'a' | 'b', t: number) => void
  className?: string
}

const BAR = 2
const GAP = 1
/** How close, in CSS pixels, a touch must land to grab a loop marker. */
const GRAB = 22

type Drag = { kind: 'seek'; t: number } | { kind: 'a' | 'b' }

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

export function Waveform({ peaks, loading, duration, loop, getTime, view, onSeek, onLoopPoint, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drag = useRef<Drag | null>(null)
  const requested = { start: Math.max(0, view?.start ?? 0), end: Math.min(duration, view?.end ?? duration) }
  // Hold the window still while dragging, or it would slide under the finger.
  const frozen = useRef<{ start: number; end: number } | null>(null)
  // Latest props for the animation loop, which runs outside React renders.
  const live = useRef({ peaks, duration, loop, getTime, win: requested })
  useEffect(() => {
    live.current = { peaks, duration, loop, getTime, win: frozen.current ?? requested }
  })
  const win = () => frozen.current ?? requested

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const colours = {
      played: cssVar('--primary') || '#f5a623',
      unplayed: cssVar('--muted-foreground') || '#888',
      region: cssVar('--primary') || '#f5a623',
      head: cssVar('--foreground') || '#fff',
    }
    let raf = 0
    let last = ''

    const draw = () => {
      raf = requestAnimationFrame(draw)
      const { peaks, duration, loop, getTime } = live.current
      const win = frozen.current ?? live.current.win
      const span = win.end - win.start
      const dpr = window.devicePixelRatio || 1
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      const d = drag.current
      const t = d?.kind === 'seek' ? d.t : getTime()
      const key = `${w}|${h}|${t.toFixed(3)}|${duration}|${win.start}|${win.end}|${loop.a}|${loop.b}|${loop.enabled}|${peaks?.length}|${d?.kind}`
      if (key === last) return
      last = key
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const x = (sec: number) => (span > 0 ? ((sec - win.start) / span) * w : 0)
      const progress = Math.min(w, Math.max(0, x(t)))

      if (loop.a !== null && loop.b !== null) {
        ctx.globalAlpha = loop.enabled ? 0.18 : 0.08
        ctx.fillStyle = colours.region
        ctx.fillRect(x(loop.a), 0, x(loop.b) - x(loop.a), h)
        ctx.globalAlpha = 1
      }

      if (peaks && peaks.length) {
        const bars = Math.max(1, Math.floor(w / (BAR + GAP)))
        for (let i = 0; i < bars; i++) {
          const px = i * (BAR + GAP)
          const from = (win.start + (i / bars) * span) / duration
          const v = peakAt(peaks, from, from + span / bars / duration)
          const bh = Math.max(1.5, v * (h - 8))
          ctx.fillStyle = px + BAR <= progress ? colours.played : colours.unplayed
          ctx.globalAlpha = px + BAR <= progress ? 1 : 0.45
          ctx.fillRect(px, (h - bh) / 2, BAR, bh)
        }
        ctx.globalAlpha = 1
      } else {
        const th = 4
        ctx.fillStyle = colours.unplayed
        ctx.globalAlpha = 0.35
        ctx.fillRect(0, (h - th) / 2, w, th)
        ctx.globalAlpha = 1
        ctx.fillStyle = colours.played
        ctx.fillRect(0, (h - th) / 2, progress, th)
      }

      // Labels only when the markers are far enough apart to read.
      const labels = loop.a === null || loop.b === null || x(loop.b) - x(loop.a) > 30
      for (const [label, sec] of [['S', loop.a], ['E', loop.b]] as const) {
        if (sec === null || sec < win.start || sec > win.end) continue
        const mx = Math.round(x(sec)) + 0.5
        ctx.fillStyle = colours.region
        ctx.fillRect(mx - 1, 0, 2, h)
        if (!labels) continue
        ctx.font = '600 10px system-ui, sans-serif'
        ctx.fillRect(label === 'S' ? mx - 1 : mx - 13, 0, 14, 13)
        ctx.fillStyle = '#000'
        ctx.fillText(label, label === 'S' ? mx + 2 : mx - 10, 10)
      }

      if (duration > 0 && t >= win.start && t <= win.end) {
        ctx.fillStyle = colours.head
        ctx.fillRect(Math.round(progress) - 1, 0, 2, h)
      }
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])

  const timeAt = (clientX: number) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    const f = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    const w = win()
    return w.start + f * (w.end - w.start)
  }

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (duration <= 0) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Not capturable (synthetic events); dragging still works while over the canvas.
    }
    frozen.current = requested
    const rect = e.currentTarget.getBoundingClientRect()
    const px = (sec: number) => rect.left + ((sec - requested.start) / (requested.end - requested.start)) * rect.width
    const near = (sec: number | null) => sec !== null && Math.abs(e.clientX - px(sec)) < GRAB
    // If both markers are within reach, take the nearer one.
    if (near(loop.a) && near(loop.b)) {
      drag.current = { kind: Math.abs(e.clientX - px(loop.a!)) <= Math.abs(e.clientX - px(loop.b!)) ? 'a' : 'b' }
    } else if (near(loop.a)) drag.current = { kind: 'a' }
    else if (near(loop.b)) drag.current = { kind: 'b' }
    else drag.current = { kind: 'seek', t: timeAt(e.clientX) }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current
    if (!d) return
    if (d.kind === 'seek') d.t = timeAt(e.clientX)
    else onLoopPoint(d.kind, timeAt(e.clientX))
  }

  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    frozen.current = null
    if (d?.kind === 'seek') onSeek(d.t)
  }

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        drag.current = null
        frozen.current = null
      }}
      role="slider"
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      className={cn('block w-full touch-none', loading && 'animate-pulse', className)}
    />
  )
}
