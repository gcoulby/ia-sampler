import { Disc3, Home, Library } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { cn } from '@/lib/utils'
import { hrefFor, type Route } from '@/lib/router'

const items = [
  { route: 'home', label: 'Home', Icon: Home },
  { route: 'crate', label: 'Crate', Icon: Disc3 },
  { route: 'library', label: 'Library', Icon: Library },
] as const satisfies readonly { route: Route; label: string; Icon: unknown }[]

interface Props {
  current: Route
  /** Called on any tap, so the app can close the full player even when the tab is unchanged. */
  onNavigate: () => void
  /** Bottom bar on phones, left rail on wider screens. */
  variant: 'bar' | 'rail'
}

export function BottomNav({ current, onNavigate, variant }: Props) {
  const rail = variant === 'rail'
  return (
    <nav
      className={cn(
        rail
          ? 'hidden w-52 shrink-0 flex-col gap-1 border-r p-3 md:flex'
          : 'grid grid-cols-3 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden',
      )}
    >
      {rail && (
        <a href={hrefFor('home')} onClick={onNavigate} aria-label="Rummage home" className="px-2 pt-1 pb-4">
          <Logo />
        </a>
      )}
      {items.map(({ route, label, Icon }) => (
        <a
          key={route}
          href={hrefFor(route)}
          onClick={onNavigate}
          aria-current={current === route ? 'page' : undefined}
          className={cn(
            'text-muted-foreground hover:text-foreground',
            rail
              ? 'flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium'
              : 'flex h-14 flex-col items-center justify-center gap-0.5 text-[11px]',
            current === route && 'text-foreground',
            rail && current === route && 'bg-card',
          )}
        >
          <Icon className={rail ? 'size-5' : 'size-6'} strokeWidth={current === route ? 2.4 : 1.8} />
          {label}
        </a>
      ))}
    </nav>
  )
}
