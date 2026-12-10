import { ChevronDown } from 'lucide-react'
import { groupCollections } from '@/api/collections'
import { Chip } from '@/components/Chip'
import { Sheet } from '@/components/Sheet'
import { cn } from '@/lib/utils'

interface Option {
  id: string
  label: string
  group: string
}

/** Every collection or genre, in its groups. One pick (Home) or several (Dig collections). */
export function PickerSheet({
  title,
  list,
  isOn,
  onPick,
  onClose,
  footer,
}: {
  title: string
  list: Option[]
  isOn: (id: string) => boolean
  onPick: (id: string) => void
  onClose: () => void
  footer?: React.ReactNode
}) {
  const groups = groupCollections(list)
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="space-y-4">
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
      </div>
      {footer}
    </Sheet>
  )
}

/** The chip at the end of a strip that opens the sheet. */
export function MoreChip({ onClick, count }: { onClick: () => void; count: number }) {
  return (
    <button type="button" onClick={onClick} className="h-8 shrink-0 rounded-full border border-border px-3 text-sm whitespace-nowrap text-muted-foreground hover:text-foreground">
      More · {count}
    </button>
  )
}

/** A native select dressed as a chip, so phones get their own picker. Highlighted when not on its default. */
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
    <label className={cn('relative flex h-8 shrink-0 items-center rounded-full text-sm', active ? 'bg-foreground text-background' : 'bg-card text-foreground')}>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-full cursor-pointer appearance-none rounded-full bg-transparent pr-7 pl-3 outline-none [field-sizing:content] focus-visible:ring-2 focus-visible:ring-primary"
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
