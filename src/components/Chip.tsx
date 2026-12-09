import { cn } from '@/lib/utils'

/** Filter chip: white when on, as in Spotify. */
export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn('h-8 shrink-0 rounded-full px-3 text-sm whitespace-nowrap', on ? 'bg-foreground text-background' : 'bg-card text-foreground')}
    >
      {children}
    </button>
  )
}
