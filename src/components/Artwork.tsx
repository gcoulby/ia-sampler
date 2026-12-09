import { Disc3 } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'

/** Square artwork with a neutral fallback, since IA thumbnails are often missing. */
export function Artwork({ src, className }: { src?: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded bg-muted', className)}>
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" className="size-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <Disc3 className="size-1/2 text-muted-foreground" />
      )}
    </div>
  )
}
