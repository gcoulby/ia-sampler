import { useState } from 'react'
import { BottomNav } from '@/components/BottomNav'
import { CratePage } from '@/features/crate/CratePage'
import { HomePage } from '@/features/home/HomePage'
import { LibraryPage } from '@/features/library/LibraryPage'
import { FullPlayer } from '@/features/player/FullPlayer'
import { MiniPlayer } from '@/features/player/MiniPlayer'
import { routes, useRoute, type Route } from '@/lib/router'

const pages: Record<Route, () => React.JSX.Element> = { home: HomePage, crate: CratePage, library: LibraryPage }

export default function App() {
  const route = useRoute()
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="flex h-full flex-col pt-[env(safe-area-inset-top)]">
      {/* Tabs stay mounted so search results and scroll position survive switching. */}
      {routes.map((r) => {
        const Page = pages[r]
        return (
          <main key={r} hidden={r !== route} className="min-h-0 flex-1 overflow-y-auto">
            <Page />
          </main>
        )
      })}
      <MiniPlayer onExpand={() => setExpanded(true)} />
      <BottomNav current={route} />
      {expanded && <FullPlayer onClose={() => setExpanded(false)} />}
    </div>
  )
}
