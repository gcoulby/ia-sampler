import { groupCollections, type Collection } from '@/api/collections'
import { Chip } from '@/components/Chip'
import { Sheet } from '@/components/Sheet'

/** Every collection, in its groups. Single pick (Home) or several (Dig). */
export function CollectionSheet({
  list,
  isOn,
  onPick,
  onClose,
  footer,
}: {
  list: Collection[]
  isOn: (id: string) => boolean
  onPick: (id: string) => void
  onClose: () => void
  footer?: React.ReactNode
}) {
  return (
    <Sheet title="Collections" onClose={onClose}>
      <div className="space-y-4">
        {groupCollections(list).map((g) => (
          <section key={g.name}>
            <h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{g.name}</h3>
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
