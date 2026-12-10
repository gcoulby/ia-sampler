import { cn } from '@/lib/utils'

/** Filter chip: white when on, as in Spotify. `className` sets the off colour. */
export function Chip({ on, onClick, children, className }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn('h-8 shrink-0 rounded-full px-3 text-sm whitespace-nowrap', on ? 'bg-foreground text-background' : cn('bg-card text-foreground', className))}
    >
      {children}
    </button>
  )
}
