import { Disc3, Home, Library } from 'lucide-react'
import { cn } from '@/lib/utils'
import { hrefFor, type Route } from '@/lib/router'

const items = [
  { route: 'home', label: 'Home', Icon: Home },
  { route: 'crate', label: 'Crate', Icon: Disc3 },
  { route: 'library', label: 'Library', Icon: Library },
] as const satisfies readonly { route: Route; label: string; Icon: unknown }[]

export function BottomNav({ current }: { current: Route }) {
  return (
    <nav className="grid grid-cols-3 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      {items.map(({ route, label, Icon }) => (
        <a
          key={route}
          href={hrefFor(route)}
          aria-current={current === route ? 'page' : undefined}
          className={cn(
            'flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] text-muted-foreground',
            current === route && 'text-foreground',
          )}
        >
          <Icon className="size-6" strokeWidth={current === route ? 2.4 : 1.8} />
          {label}
        </a>
      ))}
    </nav>
  )
}
