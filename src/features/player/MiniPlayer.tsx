import { LoaderCircle, Pause, Play, SkipForward } from 'lucide-react'
import { usePlayer } from '@/audio/player-context'
import { Artwork } from '@/components/Artwork'

export function MiniPlayer({ onExpand }: { onExpand: () => void }) {
  const { track, loading, buffering, playing, currentTime, duration, error, toggle, next, hasNext } = usePlayer()
  if (!track) return null
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0

  return (
    <div className="mx-2 mb-1 overflow-hidden rounded-md bg-card">
      <div className="flex items-center gap-3 p-2">
        <button type="button" onClick={onExpand} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <Artwork src={track.thumbnailUrl} className="size-10" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{track.title}</span>
            <span className={`block truncate text-xs ${error ? 'text-destructive' : 'text-muted-foreground'}`}>
              {error ?? track.creator ?? track.identifier}
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={toggle}
          disabled={loading}
          aria-label={playing ? 'Pause' : 'Play'}
          className="flex size-11 items-center justify-center"
        >
          {loading || buffering ? (
            <LoaderCircle className="size-6 animate-spin text-muted-foreground" />
          ) : playing ? (
            <Pause className="size-6 fill-current" />
          ) : (
            <Play className="size-6 fill-current" />
          )}
        </button>
        <button
          type="button"
          onClick={next}
          disabled={!hasNext}
          aria-label="Next track"
          className="-ml-2 flex size-11 items-center justify-center disabled:opacity-30"
        >
          <SkipForward className="size-5 fill-current" />
        </button>
      </div>
      <div className="h-0.5 bg-muted">
        <div className="h-full bg-foreground" style={{ width: `${progress}%` }} />
      </div>
    </div>
  )
}
