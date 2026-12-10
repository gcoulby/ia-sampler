import { ChevronDown, ChevronUp, Play } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { TrackStub } from '@/audio/player-context'
import { Artwork } from '@/components/Artwork'
import { SaveToggle } from '@/features/library/SaveButton'
import { metaLine } from '@/features/player/names'
import { cn } from '@/lib/utils'

/** Pixels of drag per record. */
const STEP = 70
/** Records drawn behind the current one, and flipped ones kept in front. */
const BEHIND = 7
const FRONT = 2

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

/**
 * Pose of a sleeve `d` places from the playhead of the rifle (0 is the record you are looking at,
 * positive is further back in the crate, negative has been flipped forward).
 * Each sleeve pivots on its bottom edge, like a record standing in a bin.
 */
function sleeveStyle(d: number, size: number): React.CSSProperties {
  // Every record sits raised so its cover clears the front of the crate; each one further back
  // stands a little higher and further away, so their top edges show as a stack.
  const base = size * 0.22
  if (d >= 0) {
    const back = Math.min(d, BEHIND + 1)
    const lean = d < 1 ? -8 + d * 26 : 18 // the current record tips towards you
    return {
      transform: `translate3d(0, ${-base - back * size * 0.065}px, ${-back * size * 0.1}px) rotateX(${lean}deg)`,
      filter: `brightness(${1 - Math.min(back * 0.12, 0.7)})`,
      zIndex: 500 - Math.round(d * 10),
      opacity: d > BEHIND ? clamp(BEHIND + 1 - d, 0, 1) : 1,
    }
  }
  // Flipped forward: it stays in the crate, leaning towards you on the ones flipped before it.
  // It is painted under the front of the crate (z-index 600), which hides its lower part, so it
  // never passes through the box; only its top shows above the edge.
  const t = Math.min(-d, 1)
  const past = Math.max(0, -d - 1)
  return {
    transform: `translate3d(0, ${-base + t * size * 0.05 + past * size * 0.015}px, ${t * size * 0.05 + past * size * 0.02}px) rotateX(${-8 - t * 26 - past * 4}deg)`,
    filter: `brightness(${1 - t * 0.35 - past * 0.15})`,
    zIndex: 590 - Math.round(-d * 10),
    opacity: clamp(FRONT + 1 + d, 0, 1),
  }
}

interface Props {
  items: TrackStub[]
  activeIdentifier?: string
  onPlay: (index: number) => void
  /** Reports the record in view, for the shared counter. */
  onPosition?: (index: number) => void
}

/** A crate you rifle through: drag down (or scroll, or use the arrow keys) to flip records towards you. */
export function CrateRifle({ items, activeIdentifier, onPlay, onPosition }: Props) {
  const [pos, setPos] = useState(0)
  const [size, setSize] = useState(260)
  const stage = useRef<HTMLDivElement>(null)
  const posRef = useRef(0)
  const target = useRef(0)
  const frame = useRef(0)
  const drag = useRef<{ y: number; x: number; start: number; moved: boolean; t: number; v: number } | null>(null)
  const wheel = useRef(0)
  const last = items.length - 1
  const current = clamp(Math.round(pos), 0, Math.max(0, last))

  const apply = useCallback((p: number) => {
    posRef.current = p
    setPos(p)
  }, [])

  const animate = useCallback(() => {
    cancelAnimationFrame(frame.current)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const tick = () => {
      const p = posRef.current
      const diff = target.current - p
      if (reduce || Math.abs(diff) < 0.002) return apply(target.current)
      apply(p + diff * 0.2)
      frame.current = requestAnimationFrame(tick)
    }
    tick()
  }, [apply])

  const go = useCallback(
    (index: number) => {
      target.current = clamp(index, 0, Math.max(0, last))
      animate()
    },
    [animate, last],
  )

  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  useEffect(() => onPosition?.(current), [current, onPosition])

  // Sleeve size follows the available width, within phone-friendly limits.
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize(clamp(e.contentRect.width * 0.64, 170, 300)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const onPointerDown = (e: React.PointerEvent) => {
    cancelAnimationFrame(frame.current)
    drag.current = { y: e.clientY, x: e.clientX, start: posRef.current, moved: false, t: e.timeStamp, v: 0 }
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      // Synthetic pointers cannot be captured.
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    // Pull down or swipe left to flip forward.
    const delta = (e.clientY - d.y - (e.clientX - d.x)) / STEP
    if (Math.abs(e.clientY - d.y) + Math.abs(e.clientX - d.x) > 6) d.moved = true
    const next = clamp(d.start + delta, -0.4, last + 0.4)
    const dt = Math.max(1, e.timeStamp - d.t)
    d.v = (next - posRef.current) / dt
    d.t = e.timeStamp
    apply(next)
  }

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (!d.moved) {
      // A tap: play the record in view, or jump to one peeking out behind it.
      const hit = (e.target as HTMLElement).closest<HTMLElement>('[data-index]')
      const index = hit ? Number(hit.dataset.index) : current
      if (index === current) onPlay(current)
      else go(index)
      return
    }
    // A flick carries on a few records, as when rifling quickly.
    go(Math.round(posRef.current + clamp(d.v * 180, -4, 4)))
  }

  // Interrupted (by the system or a scroll): settle on the nearest record, never treat it as a tap.
  const onPointerCancel = () => {
    if (!drag.current) return
    drag.current = null
    go(Math.round(posRef.current))
  }

  const onWheel = (e: React.WheelEvent) => {
    wheel.current += e.deltaY
    if (Math.abs(wheel.current) < 40) return
    go(Math.round(target.current) + Math.sign(wheel.current))
    wheel.current = 0
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (step) {
      e.preventDefault()
      go(Math.round(target.current) + step)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onPlay(current)
    }
  }

  const stub = items[current]
  const height = size * 1.78

  return (
    <div>
      <div
        ref={stage}
        tabIndex={0}
        role="listbox"
        aria-label="Crate. Drag down or use the arrow keys to flip through records."
        aria-activedescendant={stub ? `rifle-${current}` : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        // Covers are images, and a native image drag would cancel the pointer mid-flip.
        onDragStart={(e) => e.preventDefault()}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
        data-pos={pos.toFixed(2)}
        className="relative mx-auto touch-none overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-primary"
        style={{ height, perspective: size * 2.6, perspectiveOrigin: '50% -10%' }}
      >
        {items.map((s, i) => {
          const d = i - pos
          if (d < -FRONT - 1 || d > BEHIND + 1) return null
          return (
            <div
              key={s.identifier}
              id={`rifle-${i}`}
              data-index={i}
              role="option"
              aria-selected={i === current}
              aria-label={s.title}
              className="absolute left-1/2 cursor-grab active:cursor-grabbing"
              style={{
                width: size,
                height: size,
                marginLeft: -size / 2,
                bottom: size * 0.12,
                transformOrigin: '50% 100%',
                ...sleeveStyle(d, size),
              }}
            >
              <Artwork
                src={s.thumbnailUrl}
                className={cn(
                  'size-full rounded-[3px] shadow-[0_-2px_12px_rgba(0,0,0,0.6)] ring-1 ring-white/10',
                  s.identifier === activeIdentifier && 'ring-2 ring-primary',
                )}
              />
            </div>
          )
        })}

        {/* The front of the crate: records behind it are hidden below its top edge. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto rounded-t-sm"
          style={{
            zIndex: 600,
            width: size * 1.34,
            height: size * 0.5,
            background: 'linear-gradient(180deg, oklch(0.36 0.04 60) 0%, oklch(0.27 0.035 55) 55%, oklch(0.2 0.02 50) 100%)',
            boxShadow: '0 -10px 24px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,255,255,0.08)',
          }}
        >
          {/* Hand hole. */}
          <div className="absolute top-[22%] left-1/2 h-[16%] w-[34%] -translate-x-1/2 rounded-full bg-black/55 shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)]" />
          {/* Slats. */}
          <div className="absolute inset-x-0 top-[58%] h-px bg-black/40" />
          <div className="absolute inset-x-0 top-[80%] h-px bg-black/40" />
        </div>
      </div>

      {stub && (
        <div className="mx-auto mt-3 flex max-w-sm items-center gap-2 px-4">
          <button
            type="button"
            onClick={() => onPlay(current)}
            aria-label={`Play ${stub.title}`}
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <Play className="ml-0.5 size-5 fill-current" strokeWidth={0} />
          </button>
          <div className="min-w-0 flex-1">
            <p className={cn('truncate font-medium', stub.identifier === activeIdentifier && 'text-primary')}>{stub.title}</p>
            <p className="truncate text-sm text-muted-foreground">{metaLine(stub)}</p>
          </div>
          <SaveToggle stub={stub} />
          <div className="flex flex-col">
            <button type="button" onClick={() => go(current - 1)} disabled={current === 0} aria-label="Previous record" className="flex h-7 w-10 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30">
              <ChevronUp className="size-5" />
            </button>
            <button type="button" onClick={() => go(current + 1)} disabled={current === last} aria-label="Next record" className="flex h-7 w-10 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30">
              <ChevronDown className="size-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
