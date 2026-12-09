import { CircleCheck, CirclePlus } from 'lucide-react'
import { hasFiles, usePlayer } from '@/audio/player-context'
import { cn } from '@/lib/utils'
import { savedKey } from './saved'
import { remove, save, useLibrary } from './useLibrary'

/** Saves the playing file to the library; tapping again removes it. */
export function SaveButton({ className, iconClassName = 'size-5' }: { className?: string; iconClassName?: string }) {
  const { track, fileIndex } = usePlayer()
  const { items } = useLibrary()
  // Wait for the file list, so the entry records which file was playing.
  const file = hasFiles(track) ? track.files[fileIndex]?.name : undefined
  const ready = !!track && file !== undefined
  const key = track ? savedKey(track.identifier, file) : ''
  const saved = ready && items.some((i) => i.key === key)

  return (
    <button
      type="button"
      disabled={!ready}
      aria-pressed={saved}
      aria-label={saved ? 'Remove from library' : 'Save to library'}
      onClick={() => {
        if (!track || !ready) return
        if (saved) remove(key)
        else save(track, file)
      }}
      className={cn(
        'flex size-10 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30',
        saved && 'text-primary hover:text-primary',
        className,
      )}
    >
      {saved ? <CircleCheck className={cn(iconClassName, 'fill-primary text-background')} /> : <CirclePlus className={iconClassName} />}
    </button>
  )
}
