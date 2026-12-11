import { ChevronDown, ExternalLink } from 'lucide-react'
import { hasFiles, usePlayer } from '@/audio/player-context'
import { usePeaks } from '@/audio/usePeaks'
import { Artwork } from '@/components/Artwork'
import { formatTime } from '@/lib/time'
import { SaveButton } from '@/features/library/SaveButton'
import { DownloadButton } from '@/features/download/DownloadButton'
import { LogSampleButton } from '@/features/samplelog/LogSampleButton'
import { cn } from '@/lib/utils'
import { LoopEditor } from './LoopEditor'
import { displayName, metaLine, RATES } from './names'
import { VideoSurface } from './VideoSurface'
import { Waveform } from './Waveform'

export function FullPlayer({ onClose, className }: { onClose: () => void; className?: string }) {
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

  return (
    <div className={cn('overflow-y-auto bg-background', className)}>
      <div className="mx-auto flex min-h-full max-w-xl flex-col px-6 pt-2 pb-6">
        <div className="flex items-center">
          <button type="button" onClick={onClose} aria-label="Close player" className="-ml-2 flex size-11 items-center justify-center">
            <ChevronDown className="size-7" />
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center py-3">
          {track.kind === 'movies' && hasFiles(track) ? (
            <VideoSurface />
          ) : (
            <Artwork src={track.thumbnailUrl} className="aspect-square w-full max-w-[min(24rem,30dvh)]" />
          )}
        </div>

        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 text-xl font-semibold">{track.title}</h2>
            <p className="truncate text-muted-foreground">{metaLine(track)}</p>
            {hasFiles(track) && track.rights && (
              <p className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
                <span className={cn('shrink-0', track.rights.publicDomain && 'text-primary')}>{track.rights.licence}</span>
                <span aria-hidden>·</span>
                {track.rights.pageUrl ? (
                  <a href={track.rights.pageUrl} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center gap-1 hover:text-foreground">
                    <span className="truncate">{track.rights.sourceLabel}</span>
                    <ExternalLink className="size-3.5 shrink-0" />
                  </a>
                ) : (
                  <span className="truncate">{track.rights.sourceLabel}</span>
                )}
              </p>
            )}
            {files.length > 1 && file && (
              <p className="truncate text-sm text-muted-foreground">
                {p.fileIndex + 1}/{files.length} · {displayName(file.name)}
              </p>
            )}
            {p.error && <p className="mt-1 text-sm text-destructive">{p.error}</p>}
          </div>
          <SaveButton className="-mr-2 size-11" iconClassName="size-7" />
        </div>

        <div className="mt-5">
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
        </div>

        <div role="group" aria-label="Playback speed" className="mt-4 flex justify-center gap-1">
          {RATES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => p.setRate(r)}
              className={cn('h-9 min-w-12 rounded-full px-2 text-sm tabular-nums', r === p.rate ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground')}
            >
              {r}x
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-3">
          <LoopEditor />
          {loopView && (
            <Waveform
              peaks={peaks.status === 'ready' ? peaks.peaks : null}
              duration={p.duration}
              loop={p.loop}
              getTime={p.getTime}
              view={loopView}
              onSeek={p.seek}
              onLoopPoint={p.setLoopPoint}
              className="h-16 rounded bg-card"
            />
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <LogSampleButton />
          <DownloadButton />
        </div>
      </div>
    </div>
  )
}
