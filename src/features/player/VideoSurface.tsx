import { useEffect, useRef } from 'react'
import { video } from '@/audio/element'

/** Hosts the app's single video element while mounted, so playback carries on when it closes. */
export function VideoSurface() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = host.current
    if (!el) return
    el.appendChild(video)
    return () => {
      video.remove()
    }
  }, [])
  return <div ref={host} className="aspect-video w-full overflow-hidden rounded bg-black" />
}
