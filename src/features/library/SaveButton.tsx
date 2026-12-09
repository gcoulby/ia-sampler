import { CircleCheck, CirclePlus } from 'lucide-react'
import { hasFiles, usePlayer, type TrackStub } from '@/audio/player-context'
import { cn } from '@/lib/utils'
import { savedKey } from './saved'
import { remove, save, useLibrary } from './useLibrary'

interface ToggleProps {
  /** Null while there is nothing to save yet. */
  stub: TrackStub | null
  /** A file to pin the save to; without one the whole record is saved. */
  file?: string
  disabled?: boolean
  className?: string
  iconClassName?: string
}

/** The Spotify + / tick: saves to the library, and tapping again removes it. */
export function SaveToggle({ stub, file, disabled, className, iconClassName = 'size-5' }: ToggleProps) {
  const { items } = useLibrary()
  const key = stub ? savedKey(stub.identifier, file) : ''
  const saved = !!stub && items.some((i) => i.key === key)
  const what = file ? 'track' : 'record'

  return (
    <button
      type="button"
      disabled={disabled || !stub}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${what} from library` : `Save ${what} to library`}
      onClick={(e) => {
        e.stopPropagation()
        if (!stub) return
        if (saved) remove(key)
        else save(stub, file)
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

/** Saves the playing file. Waits for the file list, so the entry records which file was playing. */
export function SaveButton({ className, iconClassName }: { className?: string; iconClassName?: string }) {
  const { track, fileIndex } = usePlayer()
  const file = hasFiles(track) ? track.files[fileIndex]?.name : undefined
  return <SaveToggle stub={track} file={file} disabled={file === undefined} className={className} iconClassName={iconClassName} />
}
