import { ChevronDown, LoaderCircle, Pause, Play, Repeat, RotateCcw, RotateCw, X } from 'lucide-react'
import { hasFiles, usePlayer } from '@/audio/player-context'
import { usePeaks } from '@/audio/usePeaks'
import { Artwork } from '@/components/Artwork'
import { formatTime, formatTimePrecise } from '@/lib/time'
import { cn } from '@/lib/utils'
import { VideoSurface } from './VideoSurface'
import { Waveform } from './Waveform'

const rates = [0.5, 0.75, 1, 1.25, 1.5, 2]

/** Filename without folders or extension; some items nest hundreds of files in folders. */
const displayName = (name: string) => (name.split('/').pop() ?? name).replace(/\.[^.]+$/, '')

export function FullPlayer({ onClose }: { onClose: () => void }) {
  const p = usePlayer()
  const { track } = p
  const files = hasFiles(track) ? track.files : []
  const file = files[p.fileIndex]
  const peaks = usePeaks(
    track && track.kind === 'audio' && file
      ? { identifier: track.identifier, filename: file.name, url: file.streamUrl, length: file.length }
      : null,
  )
  if (!track) return null
  // Zoomed view of the loop with half its length either side, at least 1 s wide.
  const { a, b } = p.loop
  const loopView =
    a !== null && b !== null && p.duration > 0
      ? (() => {
          const pad = Math.max((b - a) / 2, (1 - (b - a)) / 2, 0.1)
          return { start: a - pad, end: b + pad }
        })()
      : null
  const meta = [track.creator, track.year].filter(Boolean).join(' · ') || track.identifier

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background px-6 pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      <div className="flex items-center">
        <button type="button" onClick={onClose} aria-label="Close player" className="-ml-2 flex size-11 items-center justify-center">
          <ChevronDown className="size-7" />
        </button>
      </div>

      <div className="flex flex-1 items-center justify-center py-4">
        {track.kind === 'movies' && hasFiles(track) ? (
          <VideoSurface />
        ) : (
          <Artwork src={track.thumbnailUrl} className="aspect-square w-full max-w-[min(24rem,34dvh)]" />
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

      <div className="mt-6">
        <Waveform
          peaks={peaks.status === 'ready' ? peaks.peaks : null}
          loading={peaks.status === 'loading' || p.loading}
          duration={p.duration}
          loop={p.loop}
          getTime={p.getTime}
          onSeek={p.seek}
          onLoopPoint={p.setLoopPoint}
          className={peaks.status === 'ready' || peaks.status === 'loading' ? 'h-20' : 'h-8'}
        />
        <div className="mt-1 flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>{formatTime(p.currentTime)}</span>
          {peaks.status === 'unavailable' && <span>{peaks.reason}</span>}
          <span>{formatTime(p.duration)}</span>
        </div>
        {loopView && (
          <Waveform
            peaks={peaks.status === 'ready' ? peaks.peaks : null}
            duration={p.duration}
            loop={p.loop}
            getTime={p.getTime}
            view={loopView}
            onSeek={p.seek}
            onLoopPoint={p.setLoopPoint}
            className="mt-3 h-16 rounded bg-card"
          />
        )}
      </div>

      <div className="mt-4 flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => p.setLoopPoint('a')}
          className={cn('h-10 min-w-24 rounded-full px-3 text-sm tabular-nums', p.loop.a !== null ? 'bg-card text-primary' : 'bg-card')}
        >
          {p.loop.a !== null ? `A ${formatTimePrecise(p.loop.a)}` : 'Set A'}
        </button>
        <button
          type="button"
          onClick={() => p.setLoopPoint('b')}
          className={cn('h-10 min-w-24 rounded-full px-3 text-sm tabular-nums', p.loop.b !== null ? 'bg-card text-primary' : 'bg-card')}
        >
          {p.loop.b !== null ? `B ${formatTimePrecise(p.loop.b)}` : 'Set B'}
        </button>
        <button
          type="button"
          onClick={p.toggleLoop}
          disabled={p.loop.a === null || p.loop.b === null}
          aria-label={p.loop.enabled ? 'Loop off' : 'Loop on'}
          aria-pressed={p.loop.enabled}
          className={cn(
            'flex size-10 items-center justify-center rounded-full disabled:opacity-30',
            p.loop.enabled ? 'bg-primary text-primary-foreground' : 'bg-card',
          )}
        >
          <Repeat className="size-5" />
        </button>
        {(p.loop.a !== null || p.loop.b !== null) && (
          <button type="button" onClick={p.clearLoop} aria-label="Clear loop" className="flex size-10 items-center justify-center rounded-full bg-card">
            <X className="size-5" />
          </button>
        )}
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
