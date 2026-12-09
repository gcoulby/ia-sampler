import { ChevronDown, LoaderCircle, Pause, Play, RotateCcw, RotateCw } from 'lucide-react'
import { hasFiles, usePlayer } from '@/audio/player-context'
import { Artwork } from '@/components/Artwork'
import { formatTime } from '@/lib/time'
import { cn } from '@/lib/utils'
import { VideoSurface } from './VideoSurface'

const rates = [0.5, 0.75, 1, 1.25, 1.5, 2]

/** Filename without folders or extension; some items nest hundreds of files in folders. */
const displayName = (name: string) => (name.split('/').pop() ?? name).replace(/\.[^.]+$/, '')

export function FullPlayer({ onClose }: { onClose: () => void }) {
  const p = usePlayer()
  const { track } = p
  if (!track) return null
  const files = hasFiles(track) ? track.files : []
  const meta = [track.creator, track.year].filter(Boolean).join(' · ') || track.identifier

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background px-6 pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      <div className="flex items-center">
        <button type="button" onClick={onClose} aria-label="Close player" className="-ml-2 flex size-11 items-center justify-center">
          <ChevronDown className="size-7" />
        </button>
      </div>

      <div className="flex flex-1 items-center justify-center py-6">
        {track.kind === 'movies' && hasFiles(track) ? (
          <VideoSurface />
        ) : (
          <Artwork src={track.thumbnailUrl} className="aspect-square w-full max-w-sm" />
        )}
      </div>

      <div className="min-w-0">
        <h2 className="line-clamp-2 text-xl font-semibold">{track.title}</h2>
        <p className="truncate text-muted-foreground">{meta}</p>
        {files.length > 1 && files[p.fileIndex] && (
          <p className="truncate text-sm text-muted-foreground">{displayName(files[p.fileIndex].name)}</p>
        )}
        {p.error && <p className="mt-1 text-sm text-destructive">{p.error}</p>}
      </div>

      {/* Plain scrubber; the waveform replaces this for audio in step 4. */}
      <div className="mt-6">
        <input
          type="range"
          min={0}
          max={p.duration || 0}
          step={0.1}
          value={Math.min(p.currentTime, p.duration || 0)}
          onChange={(e) => p.seek(Number(e.target.value))}
          aria-label="Seek"
          className="w-full accent-primary"
        />
        <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>{formatTime(p.currentTime)}</span>
          <span>{formatTime(p.duration)}</span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-center gap-8">
        <button type="button" onClick={() => p.skip(-10)} aria-label="Back 10 seconds" className="flex size-12 items-center justify-center">
          <RotateCcw className="size-7" />
        </button>
        <button
          type="button"
          onClick={p.toggle}
          disabled={p.loading}
          aria-label={p.playing ? 'Pause' : 'Play'}
          className="flex size-16 items-center justify-center rounded-full bg-foreground text-background"
        >
          {p.loading || p.buffering ? (
            <LoaderCircle className="size-7 animate-spin" />
          ) : p.playing ? (
            <Pause className="size-7 fill-current" />
          ) : (
            <Play className="ml-1 size-7 fill-current" />
          )}
        </button>
        <button type="button" onClick={() => p.skip(10)} aria-label="Forward 10 seconds" className="flex size-12 items-center justify-center">
          <RotateCw className="size-7" />
        </button>
      </div>

      <div className="mt-6 flex justify-center gap-1">
        {rates.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => p.setRate(r)}
            className={cn('h-9 min-w-12 rounded-full px-2 text-sm tabular-nums', r === p.rate ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}
          >
            {r}x
          </button>
        ))}
      </div>

      {files.length > 1 && (
        <ol className="mt-8 border-t pt-2">
          {files.map((f, i) => (
            <li key={f.name}>
              <button
                type="button"
                onClick={() => p.selectFile(i)}
                className={cn('flex w-full items-center gap-3 py-2.5 text-left text-sm', i === p.fileIndex && 'text-primary')}
              >
                <span className="w-6 shrink-0 text-right text-muted-foreground tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{displayName(f.name)}</span>
                {f.length !== undefined && <span className="text-muted-foreground tabular-nums">{formatTime(f.length)}</span>}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
