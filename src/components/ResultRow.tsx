import { Artwork } from '@/components/Artwork'
import { cn } from '@/lib/utils'

interface Props {
  title: string
  subtitle?: string
  thumbnailUrl?: string
  active?: boolean
  onSelect: () => void
  /** Trailing control, such as a save button. */
  action?: React.ReactNode
}

export function ResultRow({ title, subtitle, thumbnailUrl, active, onSelect, action }: Props) {
  return (
    <div className="flex items-center pr-2">
      <button type="button" onClick={onSelect} className={cn('flex min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left active:bg-card', !action && 'pr-4')}>
        <Artwork src={thumbnailUrl} className="size-12" />
        <span className="min-w-0 flex-1">
          <span className={cn('line-clamp-2 text-[15px] leading-snug', active && 'text-primary')}>{title}</span>
          {subtitle && <span className="block truncate text-[13px] text-muted-foreground">{subtitle}</span>}
        </span>
      </button>
      {action}
    </div>
  )
}

export function ResultRowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-2">
      <div className="size-12 animate-pulse rounded bg-muted" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
      </div>
    </div>
  )
}
