import { ChevronDown, Pause, Play, RotateCcw, RotateCw } from 'lucide-react'
import { usePlayer } from '@/audio/player-context'
import { Artwork } from '@/components/Artwork'
import { formatTime } from '@/lib/time'

const rates = [0.5, 0.75, 1, 1.25, 1.5, 2]

export function FullPlayer({ onClose }: { onClose: () => void }) {
  const { track, playing, currentTime, duration, rate, error, toggle, seek, skip, setRate } = usePlayer()
  if (!track) return null

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background px-6 pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      <div className="flex items-center">
        <button type="button" onClick={onClose} aria-label="Close player" className="-ml-2 flex size-11 items-center justify-center">
          <ChevronDown className="size-7" />
        </button>
      </div>

      <div className="flex flex-1 items-center justify-center py-6">
        <Artwork src={track.thumbnailUrl} className="aspect-square w-full max-w-sm" />
      </div>

      <div className="min-w-0">
        <h2 className="truncate text-xl font-semibold">{track.title}</h2>
        <p className="truncate text-muted-foreground">{track.creator ?? track.identifier}</p>
        {error && <p className="mt-1 text-sm text-destructive">{error}</p>}
      </div>

      {/* Plain scrubber; the waveform replaces this in step 4. */}
      <div className="mt-6">
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={currentTime}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Seek"
          className="w-full accent-primary"
        />
        <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-center gap-8">
        <button type="button" onClick={() => skip(-10)} aria-label="Back 10 seconds" className="flex size-12 items-center justify-center">
          <RotateCcw className="size-7" />
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? 'Pause' : 'Play'}
          className="flex size-16 items-center justify-center rounded-full bg-foreground text-background"
        >
          {playing ? <Pause className="size-7 fill-current" /> : <Play className="ml-1 size-7 fill-current" />}
        </button>
        <button type="button" onClick={() => skip(10)} aria-label="Forward 10 seconds" className="flex size-12 items-center justify-center">
          <RotateCw className="size-7" />
        </button>
      </div>

      <div className="mt-6 flex justify-center gap-1">
        {rates.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRate(r)}
            className={`h-9 min-w-12 rounded-full px-2 text-sm tabular-nums ${r === rate ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
          >
            {r}x
          </button>
        ))}
      </div>
    </div>
  )
}
