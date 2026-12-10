import { ArrowDownUp, Ellipsis, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { usePlayer } from '@/audio/player-context'
import { Artwork } from '@/components/Artwork'
import { Chip } from '@/components/Chip'
import { cn } from '@/lib/utils'
import { displayName, metaLine } from '@/features/player/names'
import { allTags, filterSaved, savedKey, stubFromSaved, type SavedItem } from './saved'
import { TagEditor } from './TagEditor'
import { remove, setTags, useLibrary } from './useLibrary'
import { BackupSheet } from '@/features/backup/BackupSheet'
import { CratesList } from '@/features/crate/CratesList'
import { SampledList } from '@/features/samplelog/SampledList'
import { hrefFor, useSubRoute } from '@/lib/router'

function Row({ item, active, editing, onPlay, onEdit }: { item: SavedItem; active: boolean; editing: boolean; onPlay: () => void; onEdit: () => void }) {
  // The file name says more than the record title for compilations, so show it when there is one.
  const fileName = item.file ? displayName(item.file) : null
  const subtitle = [fileName ? (fileName !== item.title ? fileName : null) : 'Whole record', metaLine(item)].filter(Boolean).join(' · ')
  return (
    <li className={cn(editing && 'bg-card')}>
      <div className="flex items-center pr-2">
        <button type="button" onClick={onPlay} className="flex min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left active:bg-card">
          <Artwork src={item.thumbnailUrl} className="size-12" />
          <span className="min-w-0 flex-1">
            <span className={cn('line-clamp-2 text-[15px] leading-snug', active && 'text-primary')}>{item.title}</span>
            <span className="block truncate text-[13px] text-muted-foreground">{subtitle}</span>
            {item.tags.length > 0 && !editing && <span className="block truncate text-xs text-primary/80">{item.tags.join(' · ')}</span>}
          </span>
        </button>
        <button type="button" onClick={onEdit} aria-expanded={editing} aria-label={`Edit ${item.title}`} className="flex size-11 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground">
          <Ellipsis className="size-5" />
        </button>
      </div>
      {editing && (
        <div className="flex items-start gap-2 px-4 pb-3">
          <div className="min-w-0 flex-1">
            <TagEditor tags={item.tags} onChange={(tags) => setTags(item.key, tags)} />
          </div>
          <button type="button" onClick={() => remove(item.key)} aria-label={`Remove ${item.title} from library`} className="flex h-10 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm text-destructive hover:bg-destructive/10">
            <Trash2 className="size-4" />
            Remove
          </button>
        </div>
      )}
    </li>
  )
}

function SavedList() {
  const { items, loaded, error } = useLibrary()
  const player = usePlayer()
  const [text, setText] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const tags = allTags(items)
  // A tag can vanish when its last use is removed.
  const activeTag = tag && tags.some((t) => t.toLowerCase() === tag.toLowerCase()) ? tag : null
  const shown = filterSaved(items, text, activeTag)
  const current = player.track && 'files' in player.track ? savedKey(player.track.identifier, player.track.files[player.fileIndex]?.name) : null

  return (
    <div>
      <div className="px-4">
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
        {items.length > 0 && (
          <label className="mt-3 flex h-10 items-center gap-2 rounded-md bg-card px-3">
            <Search className="size-4 text-muted-foreground" />
            <input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Filter saved"
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
            />
          </label>
        )}
      </div>

      {tags.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
          <Chip on={!activeTag} onClick={() => setTag(null)}>
            All
          </Chip>
          {tags.map((t) => (
            <Chip key={t} on={activeTag === t} onClick={() => setTag(activeTag === t ? null : t)}>
              {t}
            </Chip>
          ))}
        </div>
      )}

      {loaded && items.length > 0 && (
        <p className="px-4 pt-3 pb-1 text-xs text-muted-foreground">
          {shown.length === items.length ? `${items.length} saved` : `${shown.length} of ${items.length}`}
        </p>
      )}
      {loaded && items.length === 0 && <p className="px-4 pt-3 text-sm text-muted-foreground">Nothing saved yet. Use the + on a result, in the queue or in the player.</p>}
      {loaded && items.length > 0 && shown.length === 0 && <p className="px-4 pt-3 text-sm text-muted-foreground">No matches.</p>}

      <ul>
        {shown.map((item, i) => (
          <Row
            key={item.key}
            item={item}
            active={item.key === current}
            editing={editing === item.key}
            onPlay={() => player.open(shown.map(stubFromSaved), i)}
            onEdit={() => setEditing(editing === item.key ? null : item.key)}
          />
        ))}
      </ul>
    </div>
  )
}

const tabs = [
  ['saved', 'Saved'],
  ['sampled', 'Sampled'],
  ['crates', 'Crates'],
] as const
type Tab = (typeof tabs)[number][0]

export function LibraryPage() {
  // The tab lives in the address (#/library/crates), so other pages can link to it.
  const sub = useSubRoute()
  // #/library/digs was the old name of the Crates tab.
  const [backingUp, setBackingUp] = useState(false)
  const tab: Tab = tabs.find(([t]) => t === (sub === 'digs' ? 'crates' : sub))?.[0] ?? 'saved'
  return (
    <div className="pb-4">
      <div className="px-4 pt-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Library</h1>
          <button
            type="button"
            onClick={() => setBackingUp(true)}
            className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground hover:bg-card hover:text-foreground"
          >
            <ArrowDownUp className="size-4" />
            Backup
          </button>
        </div>
        {backingUp && <BackupSheet onClose={() => setBackingUp(false)} />}
        <div role="tablist" aria-label="Library" className="mt-3 flex gap-2">
          {tabs.map(([t, label]) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => location.replace(hrefFor('library', t))}
              className={cn('h-9 rounded-full px-4 text-sm font-medium', tab === t ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {tab === 'saved' ? <SavedList /> : tab === 'sampled' ? <SampledList /> : <CratesList />}
    </div>
  )
}
