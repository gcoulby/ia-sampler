import { Minus, Plus, Repeat, X } from 'lucide-react'
import { useState } from 'react'
import { usePlayer } from '@/audio/player-context'
import { formatTimeMs, parseTime } from '@/lib/time'
import { cn } from '@/lib/utils'

const NUDGE = 0.01

function TimeField({ value, onCommit, label }: { value: number | null; onCommit: (t: number) => void; label: string }) {
  // Only holds text while the user is editing; otherwise shows the live value.
  const [draft, setDraft] = useState<string | null>(null)
  // Reads the input itself rather than draft state, which can lag a fast type-and-blur.
  const commit = (text: string) => {
    const t = parseTime(text)
    if (t !== undefined && (value === null || Math.abs(t - value) >= 0.0005)) onCommit(t)
    setDraft(null)
  }
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      placeholder="-:--.---"
      value={draft ?? (value === null ? '' : formatTimeMs(value))}
      onFocus={(e) => {
        setDraft(e.currentTarget.value)
        e.currentTarget.select()
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={(e) => commit(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          e.currentTarget.value = value === null ? '' : formatTimeMs(value)
          e.currentTarget.blur()
        }
      }}
      className={cn(
        'h-10 w-28 min-w-0 rounded-md bg-card px-2 text-center text-base tabular-nums outline-none focus:ring-2 focus:ring-primary',
        value !== null && 'text-primary',
      )}
    />
  )
}

function PointRow({ which, label }: { which: 'a' | 'b'; label: string }) {
  const p = usePlayer()
  const value = which === 'a' ? p.loop.a : p.loop.b
  const nudge = (d: number) => p.setLoopPoint(which, (value ?? p.getTime()) + d)
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-20 shrink-0 text-sm text-muted-foreground">{label}</span>
      <button type="button" onClick={() => nudge(-NUDGE)} aria-label={`${label} back 10 ms`} className="flex size-10 items-center justify-center rounded-md bg-card">
        <Minus className="size-4" />
      </button>
      <TimeField value={value} onCommit={(t) => p.setLoopPoint(which, t)} label={label} />
      <button type="button" onClick={() => nudge(NUDGE)} aria-label={`${label} forward 10 ms`} className="flex size-10 items-center justify-center rounded-md bg-card">
        <Plus className="size-4" />
      </button>
      <button type="button" onClick={() => p.setLoopPoint(which)} className="ml-auto h-10 shrink-0 rounded-md bg-card px-3 text-sm">
        Set
      </button>
    </div>
  )
}

export function LoopEditor() {
  const p = usePlayer()
  const complete = p.loop.a !== null && p.loop.b !== null
  return (
    <section className="space-y-2">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-medium">Loop</h3>
        <div className="ml-auto flex gap-1.5">
          {(p.loop.a !== null || p.loop.b !== null) && (
            <button type="button" onClick={p.clearLoop} aria-label="Clear loop" className="flex size-9 items-center justify-center rounded-full bg-card">
              <X className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={p.toggleLoop}
            disabled={!complete}
            aria-label={p.loop.enabled ? 'Loop off' : 'Loop on'}
            aria-pressed={p.loop.enabled}
            className={cn(
              'flex size-9 items-center justify-center rounded-full disabled:opacity-30',
              p.loop.enabled ? 'bg-primary text-primary-foreground' : 'bg-card',
            )}
          >
            <Repeat className="size-4" />
          </button>
        </div>
      </div>
      <PointRow which="a" label="Loop start" />
      <PointRow which="b" label="Loop end" />
    </section>
  )
}
