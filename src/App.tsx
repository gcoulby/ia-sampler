import { useState } from 'react'
import { BottomNav } from '@/components/BottomNav'
import { CratePage } from '@/features/crate/CratePage'
import { HomePage } from '@/features/home/HomePage'
import { LibraryPage } from '@/features/library/LibraryPage'
import { FullPlayer } from '@/features/player/FullPlayer'
import { PlayerBar } from '@/features/player/PlayerBar'
import { QueuePanel } from '@/features/player/QueuePanel'
import { useMediaSession } from '@/features/player/useMediaSession'
import { useShortcuts } from '@/features/player/useShortcuts'
import { routes, useRoute, type Route } from '@/lib/router'

const pages: Record<Route, () => React.JSX.Element> = { home: HomePage, crate: CratePage, library: LibraryPage }

export default function App() {
  const route = useRoute()
  useMediaSession()
  useShortcuts()
  const [expanded, setExpanded] = useState(false)
  const [queueOpen, setQueueOpen] = useState(false)
  // On phones the queue and the full player share the main area, so opening one closes the other.
  const isNarrow = () => !matchMedia('(min-width: 64rem)').matches
  const navigate = () => {
    setExpanded(false)
    if (isNarrow()) setQueueOpen(false)
  }

  return (
    <div className="flex h-full flex-col pt-[env(safe-area-inset-top)]">
      <div className="relative flex min-h-0 flex-1">
        <BottomNav variant="rail" current={route} onNavigate={navigate} />
        <div className="relative min-w-0 flex-1">
          {/* Tabs stay mounted so search results and scroll position survive switching. */}
          {routes.map((r) => {
            const Page = pages[r]
            return (
              <main key={r} hidden={r !== route || expanded} className="h-full overflow-y-auto">
                <Page />
              </main>
            )
          })}
          {expanded && <FullPlayer onClose={() => setExpanded(false)} className="absolute inset-0" />}
        </div>
        {/* Beside the content on wide screens; over it on phones, leaving the player bar visible. */}
        {queueOpen && (
          <QueuePanel
            onClose={() => setQueueOpen(false)}
            className="absolute inset-0 z-10 lg:static lg:w-80 lg:shrink-0 lg:border-l xl:w-96"
          />
        )}
      </div>
      <PlayerBar
        expanded={expanded}
        onToggleExpanded={() => {
          setExpanded((e) => !e)
          if (isNarrow()) setQueueOpen(false)
        }}
        queueOpen={queueOpen}
        onToggleQueue={() => setQueueOpen((q) => !q)}
      />
      <BottomNav variant="bar" current={route} onNavigate={navigate} />
    </div>
  )
}
