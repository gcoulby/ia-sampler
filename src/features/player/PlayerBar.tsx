import { ChevronDown, ChevronUp, ListMusic, LoaderCircle, Pause, Play, Repeat, RotateCcw, RotateCw, SkipBack, SkipForward } from 'lucide-react'
import { usePlayer } from '@/audio/player-context'
import { Artwork } from '@/components/Artwork'
import { SaveButton } from '@/features/library/SaveButton'
import { cn } from '@/lib/utils'
import { metaLine, RATES } from './names'
import { Scrubber } from './Scrubber'


const secondary = 'flex size-10 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:hover:text-muted-foreground'

/** A toggle in the Spotify manner: tinted when on, with a dot underneath. */
function Toggle({ on, label, onClick, disabled, children }: { on: boolean; label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} aria-pressed={on} className={cn(secondary, 'relative', on && 'text-primary hover:text-primary')}>
      {children}
      {on && <span className="absolute bottom-0.5 size-1 rounded-full bg-primary" />}
    </button>
  )
}

/** Native select, so phones get their own picker. Tinted when not at 1x. */
function SpeedSelect() {
  const p = usePlayer()
  return (
    <select
      aria-label="Playback speed"
      value={p.rate}
      onChange={(e) => p.setRate(Number(e.target.value))}
      className={cn(
        'h-10 w-12 cursor-pointer appearance-none rounded bg-transparent text-center text-sm tabular-nums outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary md:h-8',
        p.rate === 1 ? 'text-muted-foreground' : 'text-primary',
      )}
    >
      {RATES.map((r) => (
        <option key={r} value={r} className="bg-background text-foreground">
          {r}x
        </option>
      ))}
    </select>
  )
}

/** Circular arrow with the number of seconds inside, as on podcast players. */
function SkipSeconds({ forward }: { forward?: boolean }) {
  const Icon = forward ? RotateCw : RotateCcw
  return (
    <span className="relative flex items-center justify-center">
      <Icon className="size-6" strokeWidth={1.75} />
      <span className="absolute pt-px text-[8px] font-bold">10</span>
    </span>
  )
}

interface Props {
  expanded: boolean
  onToggleExpanded: () => void
  queueOpen: boolean
  onToggleQueue: () => void
}

/** Always-visible player bar: compact two-row layout on phones, three columns like Spotify on wider screens. */
export function PlayerBar({ expanded, onToggleExpanded, queueOpen, onToggleQueue }: Props) {
  const p = usePlayer()
  const { track } = p
  if (!track) return null
  const busy = p.loading || p.buffering
  const loopReady = p.loop.a !== null && p.loop.b !== null

  return (
    <div className="border-t bg-background px-3 pt-2 pb-1 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,40rem)_minmax(0,1fr)] md:items-center md:gap-6 md:px-4 md:py-3 md:pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <div className="flex min-w-0 items-center gap-1">
        <button type="button" onClick={onToggleExpanded} aria-label={expanded ? 'Close player' : 'Open player'} className="flex min-w-0 flex-1 items-center gap-3 text-left md:flex-initial">
          <Artwork src={track.thumbnailUrl} className="size-11 md:size-14" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium hover:underline">{track.title}</span>
            <span className={cn('block truncate text-xs', p.error ? 'text-destructive' : 'text-muted-foreground')}>{p.error ?? metaLine(track)}</span>
          </span>
        </button>
        <SaveButton />
        <div className="flex md:hidden">
          <SpeedSelect />
          <Toggle on={queueOpen} label="Queue" onClick={onToggleQueue}>
            <ListMusic className="size-5" />
          </Toggle>
        </div>
      </div>

      <div className="flex flex-col-reverse md:flex-col">
        <div className="flex items-center justify-center gap-2 md:gap-3">
          <button type="button" onClick={p.previous} aria-label="Previous track" className={secondary}>
            <SkipBack className="size-5 fill-current" />
          </button>
          <button type="button" onClick={() => p.skip(-10)} aria-label="Back 10 seconds" className={secondary}>
            <SkipSeconds />
          </button>
          <button
            type="button"
            onClick={p.toggle}
            disabled={p.loading}
            aria-label={p.playing ? 'Pause' : 'Play'}
            className="mx-1 flex size-11 items-center justify-center rounded-full bg-foreground text-background transition-transform hover:scale-105 md:size-9"
          >
            {busy ? (
              <LoaderCircle className="size-5 animate-spin" />
            ) : p.playing ? (
              <Pause className="size-5 fill-current" strokeWidth={0} />
            ) : (
              <Play className="ml-0.5 size-5 fill-current" strokeWidth={0} />
            )}
          </button>
          <button type="button" onClick={() => p.skip(10)} aria-label="Forward 10 seconds" className={secondary}>
            <SkipSeconds forward />
          </button>
          <button type="button" onClick={p.next} disabled={!p.hasNext} aria-label="Next track" className={secondary}>
            <SkipForward className="size-5 fill-current" />
          </button>
        </div>
        <Scrubber currentTime={p.currentTime} duration={p.duration} loop={p.loop} onSeek={p.seek} />
      </div>

      <div className="hidden items-center justify-end gap-1 md:flex">
        <Toggle on={p.loop.enabled} label="Loop" onClick={p.toggleLoop} disabled={!loopReady}>
          <Repeat className="size-5" />
        </Toggle>
        <SpeedSelect />
        <Toggle on={queueOpen} label="Queue" onClick={onToggleQueue}>
          <ListMusic className="size-5" />
        </Toggle>
        <button type="button" onClick={onToggleExpanded} aria-label={expanded ? 'Close player' : 'Open player'} className={secondary}>
          {expanded ? <ChevronDown className="size-5" /> : <ChevronUp className="size-5" />}
        </button>
      </div>
    </div>
  )
}
