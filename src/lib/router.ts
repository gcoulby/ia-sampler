import { useEffect, useState } from 'react'

export const routes = ['home', 'dig', 'library'] as const
export type Route = (typeof routes)[number]

/** Old addresses that still work. */
const aliases: Record<string, Route> = { crate: 'dig' }

function segments(hash: string): string[] {
  return hash.replace(/^#\/?/, '').split('/')
}

function parse(hash: string): Route {
  const name = segments(hash)[0]
  if (name in aliases) return aliases[name]
  return (routes as readonly string[]).includes(name) ? (name as Route) : 'home'
}

function useHash(): string {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const onChange = () => setHash(location.hash)
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return hash
}

/** Minimal hash router: three top-level tabs do not justify a routing library. */
export function useRoute(): Route {
  return parse(useHash())
}

/** The part after the tab, such as "digs" in #/library/digs. */
export function useSubRoute(): string | undefined {
  return segments(useHash())[1] || undefined
}

export function hrefFor(route: Route, sub?: string): string {
  return sub ? `#/${route}/${sub}` : `#/${route}`
}
