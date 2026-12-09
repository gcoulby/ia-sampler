import { useState } from 'react'
import type { LoopRegion } from '@/audio/loop'
import { formatTime } from '@/lib/time'
import { cn } from '@/lib/utils'

interface Props {
  currentTime: number
  duration: number
  loop: LoopRegion
  onSeek: (t: number) => void
  className?: string
}

/** Thin Spotify-style progress bar. Seeks on release so dragging does not stutter the stream. */
export function Scrubber({ currentTime, duration, loop, onSeek, className }: Props) {
  const [drag, setDrag] = useState<number | null>(null)
  const shown = drag ?? currentTime
  const pct = (t: number) => (duration > 0 ? Math.min(100, Math.max(0, (t / duration) * 100)) : 0)

  const timeAt = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * duration
  }

  return (
    <div className={cn('flex items-center gap-2 text-[11px] text-muted-foreground tabular-nums', className)}>
      <span className="w-10 text-right">{formatTime(shown)}</span>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(shown)}
        aria-valuetext={formatTime(shown)}
        onPointerDown={(e) => {
          if (duration <= 0) return
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {
            // Synthetic pointers cannot be captured; dragging still works inside the bar.
          }
          setDrag(timeAt(e))
        }}
        onPointerMove={(e) => drag !== null && setDrag(timeAt(e))}
        onPointerUp={() => {
          if (drag !== null) onSeek(drag)
          setDrag(null)
        }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') onSeek(Math.max(0, currentTime - 5))
          if (e.key === 'ArrowRight') onSeek(Math.min(duration, currentTime + 5))
        }}
        className="group relative flex h-4 flex-1 touch-none items-center outline-none"
      >
        <div className="relative h-1 w-full overflow-hidden rounded-full bg-muted">
          {loop.a !== null && loop.b !== null && (
            <div
              className={cn('absolute inset-y-0 bg-primary', loop.enabled ? 'opacity-40' : 'opacity-20')}
              style={{ left: `${pct(loop.a)}%`, width: `${pct(loop.b) - pct(loop.a)}%` }}
            />
          )}
          <div
            className={cn('absolute inset-y-0 left-0 rounded-full bg-foreground group-hover:bg-primary', drag !== null && 'bg-primary')}
            style={{ width: `${pct(shown)}%` }}
          />
        </div>
        <div
          className={cn(
            'absolute size-3 -translate-x-1/2 rounded-full bg-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
            drag !== null && 'opacity-100',
          )}
          style={{ left: `${pct(shown)}%` }}
        />
      </div>
      <span className="w-10">{formatTime(duration)}</span>
    </div>
  )
}
