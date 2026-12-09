import { useEffect, useRef } from 'react'
import { usePlayer } from '@/audio/player-context'

/**
 * Desktop keys: Space plays or pauses, the arrows skip 10 s, Shift with the arrows changes track,
 * L turns the loop on or off. Only when nothing has focus, so typing, sliders, the crate view
 * and dialogs keep their own keys.
 */
export function useShortcuts(): void {
  const p = usePlayer()
  const api = useRef(p)
  useEffect(() => {
    api.current = p
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target !== document.body && e.target !== document.documentElement) return
      if (document.querySelector('dialog[open]')) return
      const a = api.current
      if (!a.track) return
      if (e.key === ' ') a.toggle()
      else if (e.key === 'ArrowLeft' && e.shiftKey) a.previous()
      else if (e.key === 'ArrowLeft') a.skip(-10)
      else if (e.key === 'ArrowRight' && e.shiftKey) a.next()
      else if (e.key === 'ArrowRight') a.skip(10)
      else if (e.key === 'l' || e.key === 'L') a.toggleLoop()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
