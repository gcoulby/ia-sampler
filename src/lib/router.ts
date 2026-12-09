import { useEffect, useState } from 'react'

export const routes = ['home', 'crate', 'library'] as const
export type Route = (typeof routes)[number]

function parse(hash: string): Route {
  const name = hash.replace(/^#\/?/, '').split('/')[0]
  return (routes as readonly string[]).includes(name) ? (name as Route) : 'home'
}

/** Minimal hash router: three top-level tabs do not justify a routing library. */
export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parse(location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function hrefFor(route: Route): string {
  return `#/${route}`
}
