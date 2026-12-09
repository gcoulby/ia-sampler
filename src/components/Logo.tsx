import { cn } from '@/lib/utils'

/** The Rummage mark: a record lifted out of a crate. Source: brand/mark.svg (simplified for small sizes). */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className}>
      <circle cx="32" cy="24" r="17" fill="#050505" stroke="#3a3a3a" strokeWidth="1.5" />
      <circle cx="32" cy="24" r="5" fill="#f4a72a" />
      <rect x="12" y="33" width="40" height="21" rx="4" fill="#f4a72a" stroke="var(--background)" strokeWidth="2.5" paintOrder="stroke" />
      <rect x="25.5" y="37.5" width="13" height="4.5" rx="2.25" fill="var(--background)" />
    </svg>
  )
}

/** Mark and wordmark: lowercase "rummage" with an amber full stop. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <Mark className="size-8" />
      <span className="text-xl font-bold tracking-tight">
        rummage<span className="text-primary">.</span>
      </span>
    </span>
  )
}
