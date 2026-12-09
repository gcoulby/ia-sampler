import { AudioLines, X } from 'lucide-react'
import { hasFiles, usePlayer } from '@/audio/player-context'
import { Artwork } from '@/components/Artwork'
import { formatTime } from '@/lib/time'
import { cn } from '@/lib/utils'
import { displayName, metaLine } from './names'

/** How many upcoming records to list. */
const UP_NEXT = 50

export function QueuePanel({ onClose, className }: { onClose: () => void; className?: string }) {
  const p = usePlayer()
  const { track } = p
  const files = hasFiles(track) ? track.files : []
  const upNext = p.queue.slice(p.queueIndex + 1, p.queueIndex + 1 + UP_NEXT)

  return (
    <aside aria-label="Queue" className={cn('flex min-h-0 flex-col bg-background', className)}>
      <div className="flex items-center justify-between px-4 pt-3 pb-1">
        <h2 className="font-semibold">Queue</h2>
        <button type="button" onClick={onClose} aria-label="Close queue" className="-mr-2 flex size-10 items-center justify-center text-muted-foreground hover:text-foreground">
          <X className="size-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {track && (
          <>
            <h3 className="px-2 pt-3 pb-1 text-xs font-medium text-muted-foreground">Now playing</h3>
            <div className="flex items-center gap-3 rounded-md px-2 py-2">
              <Artwork src={track.thumbnailUrl} className="size-10" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-primary">{track.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{metaLine(track)}</span>
              </span>
              {p.playing && <AudioLines className="size-4 shrink-0 text-primary" />}
            </div>
          </>
        )}

        {files.length > 1 && (
          <>
            <h3 className="px-2 pt-4 pb-1 text-xs font-medium text-muted-foreground">On this record</h3>
            <ol>
              {files.map((f, i) => (
                <li key={f.name}>
                  <button
                    type="button"
                    onClick={() => p.selectFile(i)}
                    className={cn('flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left text-sm hover:bg-card', i === p.fileIndex && 'text-primary')}
                  >
                    <span className="w-6 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{displayName(f.name)}</span>
                    {f.length !== undefined && <span className="text-xs text-muted-foreground tabular-nums">{formatTime(f.length)}</span>}
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}

        {upNext.length > 0 ? (
          <>
            <h3 className="px-2 pt-4 pb-1 text-xs font-medium text-muted-foreground">Next up</h3>
            <ul>
              {upNext.map((item, i) => (
                <li key={item.identifier}>
                  <button
                    type="button"
                    onClick={() => p.open(p.queue, p.queueIndex + 1 + i)}
                    className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-card"
                  >
                    <Artwork src={item.thumbnailUrl} className="size-10" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{item.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{metaLine(item)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          files.length <= 1 && <p className="px-2 py-4 text-sm text-muted-foreground">Nothing queued.</p>
        )}
      </div>
    </aside>
  )
}
