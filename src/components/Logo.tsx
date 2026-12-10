import { cn } from '@/lib/utils'

/**
 * The small mark, the same drawing as public/favicon.svg: the record alone on amber.
 * At this size the record over the crate (public/icons/icon.svg) reads as a padlock.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className}>
      <rect width="64" height="64" rx="14" fill="#f4a72a" />
      <circle cx="32" cy="32" r="25" fill="#050505" />
      <circle cx="32" cy="32" r="18" fill="none" stroke="#2c2c2c" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="8.5" fill="#f4a72a" />
      <circle cx="32" cy="32" r="2" fill="#050505" />
    </svg>
  )
}

/** Mark and wordmark: "Dig" with an amber full stop. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <Mark className="size-8" />
      <span className="text-xl font-bold tracking-tight">
        Dig<span className="text-primary">.</span>
      </span>
    </span>
  )
}
