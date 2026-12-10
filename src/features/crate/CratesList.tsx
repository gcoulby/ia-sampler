import { Ellipsis, Play, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { usePlayer, type TrackStub } from '@/audio/player-context'
import { Artwork } from '@/components/Artwork'
import { hrefFor } from '@/lib/router'
import { cn } from '@/lib/utils'
import { crateDate, describe } from './describe'
import { removeCrate, showCrate, useCrates } from './useCrates'

/** "Clutch, BT, Mae West and 13 more", so crates from the same collection can be told apart. */
function teaser(items: TrackStub[]): string {
  const names = [...new Set(items.map((i) => i.creator ?? i.title))].slice(0, 3)
  const rest = items.length - names.length
  return rest > 0 ? `${names.join(', ')} and ${rest} more` : names.join(', ')
}

/** Every crate, newest first. Tap to reopen it on the Dig page. */
export function CratesList() {
  const { crates, current, loaded } = useCrates()
  const player = usePlayer()
  const [editing, setEditing] = useState<string | null>(null)

  if (!loaded) return null
  if (!crates.length) return <p className="px-4 pt-6 text-sm text-muted-foreground">No crates yet. Tap New crate on the Dig tab.</p>

  return (
    <ul className="mt-3">
      {crates.map((c) => (
        <li key={c.id} className={cn(editing === c.id && 'bg-card')}>
          <div className="flex items-center pr-2">
            <button
              type="button"
              onClick={() => {
                showCrate(c.id)
                location.hash = hrefFor('dig')
              }}
              className="flex min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left active:bg-card"
            >
              <span className="grid size-12 shrink-0 grid-cols-2 overflow-hidden rounded">
                {c.items.slice(0, 4).map((s) => (
                  <Artwork key={s.identifier} src={s.thumbnailUrl} className="size-6 rounded-none" />
                ))}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('block truncate text-[15px]', c.id === current?.id && 'text-primary')}>
                  {describe(c.spec)} <span className="text-muted-foreground">· {crateDate(c.createdAt)}</span>
                </span>
                <span className="block truncate text-[13px] text-muted-foreground">{teaser(c.items)}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setEditing(editing === c.id ? null : c.id)}
              aria-expanded={editing === c.id}
              aria-label={`More for the crate from ${crateDate(c.createdAt)}`}
              className="flex size-11 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <Ellipsis className="size-5" />
            </button>
          </div>
          {editing === c.id && (
            <div className="flex gap-2 px-4 pb-3">
              <button type="button" onClick={() => player.open(c.items, 0)} className="flex h-10 items-center gap-1.5 rounded-md bg-background px-3 text-sm">
                <Play className="size-4 fill-current" strokeWidth={0} />
                Play all
              </button>
              <button type="button" onClick={() => removeCrate(c.id)} className="ml-auto flex h-10 items-center gap-1.5 rounded-md px-3 text-sm text-destructive hover:bg-destructive/10">
                <Trash2 className="size-4" />
                Delete
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
