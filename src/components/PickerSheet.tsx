import { ChevronDown, Search } from 'lucide-react'
import { useState } from 'react'
import { groupCollections } from '@/api/collections'
import { Chip } from '@/components/Chip'
import { Sheet } from '@/components/Sheet'
import { cn } from '@/lib/utils'

interface Option {
  id: string
  label: string
  group: string
}

/**
 * Every collection or genre, in its groups, with a filter box. One pick (Home) or several (Dig collections).
 * `any` adds a first chip that clears the choice ("All collections", "Any genre").
 */
export function PickerSheet({
  title,
  list,
  isOn,
  onPick,
  onClose,
  any,
  footer,
}: {
  title: string
  list: Option[]
  isOn: (id: string) => boolean
  onPick: (id: string) => void
  onClose: () => void
  any?: { label: string; on: boolean; onPick: () => void }
  footer?: React.ReactNode
}) {
  const [filter, setFilter] = useState('')
  const needle = filter.trim().toLowerCase()
  const shown = needle ? list.filter((o) => o.label.toLowerCase().includes(needle) || o.group.toLowerCase().includes(needle)) : list
  const groups = groupCollections(shown)
  return (
    <Sheet title={title} onClose={onClose}>
      <label className="mb-4 flex h-10 items-center gap-2 rounded-md bg-background px-3">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={`Find ${title.toLowerCase()}`}
          aria-label={`Find ${title.toLowerCase()}`}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      <div className="space-y-4">
        {any && !needle && (
          <Chip on={any.on} onClick={any.onPick} className="bg-background">
            {any.label}
          </Chip>
        )}
        {groups.map((g) => (
          <section key={g.name}>
            {groups.length > 1 && <h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{g.name}</h3>}
            <div className="flex flex-wrap gap-2">
              {g.items.map((c) => (
                <Chip key={c.id} on={isOn(c.id)} onClick={() => onPick(c.id)} className="bg-background">
                  {c.label}
                </Chip>
              ))}
            </div>
          </section>
        ))}
        {!groups.length && <p className="text-sm text-muted-foreground">Nothing matches.</p>}
      </div>
      {footer}
    </Sheet>
  )
}

const filterClass = (active: boolean) =>
  cn('relative flex h-9 max-w-full min-w-0 items-center rounded-full text-sm', active ? 'bg-foreground text-background' : 'bg-card text-foreground')

/** A filter that opens a sheet: shows its current value, highlighted when not on its default. */
export function FilterButton({ label, value, active, onClick }: { label: string; value: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${label}: ${value}`} aria-haspopup="dialog" className={cn(filterClass(active), 'gap-1 pr-2 pl-3.5')}>
      <span className="truncate">{value}</span>
      <ChevronDown className="size-4 shrink-0 opacity-70" />
    </button>
  )
}

/** A native select dressed as a filter, so phones get their own picker. Highlighted when not on its default. */
export function SelectChip<T extends string>({
  label,
  value,
  options,
  onChange,
  active,
}: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (v: T) => void
  active: boolean
}) {
  return (
    <label className={cn(filterClass(active), 'shrink-0')}>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-full cursor-pointer appearance-none rounded-full bg-transparent pr-7 pl-3.5 outline-none [field-sizing:content] focus-visible:ring-2 focus-visible:ring-primary"
      >
        {options.map(([v, text]) => (
          <option key={v} value={v} className="bg-background text-foreground">
            {text}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 size-4 opacity-70" />
    </label>
  )
}
