import { Box, Dices, GalleryHorizontal, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { collections } from '@/api/collections'
import { usePlayer, type TrackStub } from '@/audio/player-context'
import { Artwork } from '@/components/Artwork'
import { Chip } from '@/components/Chip'
import { getRecentCrates, putCrate } from '@/db/db'
import { SaveToggle } from '@/features/library/SaveButton'
import { metaLine } from '@/features/player/names'
import { cn } from '@/lib/utils'
import { buildCrate, type CrateRecord } from './buildCrate'
import { CrateRifle } from './CrateRifle'
import { DEFAULT_CRATE_SIZE, newSeed, type CrateSpec } from './seed'

const DECADES = [1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020]
const OPTIONS_KEY = 'crate:options'
const VIEW_KEY = 'crate:view'

type View = 'strip' | 'rifle'
const loadView = (): View => (localStorage.getItem(VIEW_KEY) === 'rifle' ? 'rifle' : 'strip')

function loadOptions(): CrateSpec {
  const fallback: CrateSpec = { collections: [collections[0].id], decade: null, size: DEFAULT_CRATE_SIZE }
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? 'null')
    if (!raw || typeof raw !== 'object') return fallback
    const o = raw as Partial<CrateSpec>
    const cols = Array.isArray(o.collections) ? o.collections.filter((c) => collections.some((x) => x.id === c)) : []
    return {
      collections: cols.length ? cols : fallback.collections,
      decade: typeof o.decade === 'number' && DECADES.includes(o.decade) ? o.decade : null,
      size: DEFAULT_CRATE_SIZE,
    }
  } catch {
    return fallback
  }
}

const collectionLabel = (id: string) => collections.find((c) => c.id === id)?.label ?? id
const describe = (spec: CrateSpec) => [spec.collections.map(collectionLabel).join(', '), spec.decade ? `${spec.decade}s` : null].filter(Boolean).join(' · ')

function Card({ stub, active, onPlay }: { stub: TrackStub; active: boolean; onPlay: () => void }) {
  return (
    <div className="w-[72%] max-w-64 shrink-0 snap-center">
      <button type="button" onClick={onPlay} aria-label={`Play ${stub.title}`} className="group relative block w-full">
        <Artwork src={stub.thumbnailUrl} className={cn('aspect-square w-full rounded-lg shadow-lg', active && 'ring-2 ring-primary')} />
        <span className="absolute right-2 bottom-2 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform group-active:scale-95">
          <Play className="ml-0.5 size-5 fill-current" strokeWidth={0} />
        </span>
      </button>
      <div className="mt-2 flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <p className={cn('line-clamp-2 text-sm font-medium leading-snug', active && 'text-primary')}>{stub.title}</p>
          <p className="truncate text-xs text-muted-foreground">{metaLine(stub)}</p>
        </div>
        <SaveToggle stub={stub} className="-mt-1.5 -mr-2" />
      </div>
    </div>
  )
}

function CardSkeleton() {
  return (
    <div className="w-[72%] max-w-64 shrink-0">
      <div className="aspect-square w-full animate-pulse rounded-lg bg-muted" />
      <div className="mt-3 h-3.5 w-3/4 animate-pulse rounded bg-muted" />
      <div className="mt-2 h-3 w-1/3 animate-pulse rounded bg-muted" />
    </div>
  )
}

export function CratePage() {
  const player = usePlayer()
  const [options, setOptions] = useState(loadOptions)
  const [crate, setCrate] = useState<CrateRecord | null>(null)
  const [recent, setRecent] = useState<CrateRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [position, setPosition] = useState(0)
  const [view, setView] = useState<View>(loadView)
  const strip = useRef<HTMLDivElement>(null)
  const pending = useRef<AbortController | null>(null)

  // Reopen the most recent crate, so the tab looks as it was left.
  useEffect(() => {
    getRecentCrates().then(
      (list) => {
        setRecent(list)
        setCrate((c) => c ?? list[0] ?? null)
      },
      () => {}, // storage unavailable: crates simply are not kept
    )
  }, [])

  const updateOptions = (next: CrateSpec) => {
    setOptions(next)
    localStorage.setItem(OPTIONS_KEY, JSON.stringify(next))
  }

  const toggleCollection = (id: string) => {
    const has = options.collections.includes(id)
    // Keep at least one collection selected.
    if (has && options.collections.length === 1) return
    updateOptions({ ...options, collections: has ? options.collections.filter((c) => c !== id) : [...options.collections, id] })
  }

  const show = (c: CrateRecord) => {
    setCrate(c)
    setPosition(0)
    strip.current?.scrollTo({ left: 0 })
  }

  const generate = async () => {
    pending.current?.abort()
    const ctrl = new AbortController()
    pending.current = ctrl
    setLoading(true)
    setError(null)
    try {
      const c = await buildCrate(newSeed(), options, ctrl.signal)
      if (ctrl.signal.aborted) return
      if (!c.items.length) {
        setError('Nothing found for those choices. Try another decade or add a collection.')
        return
      }
      show(c)
      setRecent((r) => [c, ...r.filter((x) => x.id !== c.id)])
      putCrate(c).catch(() => {})
    } catch (err) {
      if (ctrl.signal.aborted) return
      setError(err instanceof Error ? err.message : 'Could not build a crate.')
    } finally {
      if (pending.current === ctrl) setLoading(false)
    }
  }

  const onScroll = () => {
    const el = strip.current
    const first = el?.firstElementChild as HTMLElement | null
    if (!el || !first) return
    const step = first.offsetWidth + 16
    setPosition(Math.min((crate?.items.length ?? 1) - 1, Math.max(0, Math.round(el.scrollLeft / step))))
  }

  const play = (index: number) => crate && player.open(crate.items, index)

  return (
    <div className="pb-6">
      <div className="flex items-center justify-between px-4 pt-4">
        <h1 className="text-2xl font-bold">Crate</h1>
        <div role="radiogroup" aria-label="Crate view" className="flex rounded-full bg-card p-1">
          {(
            [
              ['strip', 'Cards', GalleryHorizontal],
              ['rifle', 'Rifle through', Box],
            ] as const
          ).map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              aria-label={label}
              title={label}
              onClick={() => {
                setView(v)
                setPosition(0)
                localStorage.setItem(VIEW_KEY, v)
              }}
              className={cn('flex h-8 w-10 items-center justify-center rounded-full', view === v ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground')}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 max-w-prose px-4 text-sm text-muted-foreground">
        The charity shop bin, online. A crate is {DEFAULT_CRATE_SIZE} records pulled at random from the collections you pick, so you hear things you would never think to search for. Flip
        through, play anything that catches your ear, and save the gems. Every crate is kept, so you can go back to the same one.
      </p>

      <div className="mt-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {collections.map((c) => (
          <Chip key={c.id} on={options.collections.includes(c.id)} onClick={() => toggleCollection(c.id)}>
            {c.label}
          </Chip>
        ))}
      </div>
      <div className="mt-2 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        <Chip on={options.decade === null} onClick={() => updateOptions({ ...options, decade: null })}>
          Any year
        </Chip>
        {DECADES.map((d) => (
          <Chip key={d} on={options.decade === d} onClick={() => updateOptions({ ...options, decade: options.decade === d ? null : d })}>
            {d}s
          </Chip>
        ))}
      </div>

      <div className="mt-4 px-4">
        <button
          type="button"
          onClick={generate}
          disabled={loading}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-60 md:w-auto md:px-8"
        >
          <Dices className={cn('size-5', loading && 'animate-spin')} />
          {loading ? 'Digging…' : 'New crate'}
        </button>
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </div>

      {!loading && !crate && !error && (
        <p className="mt-6 px-4 text-sm text-muted-foreground">Choose where to dig and, if you like, a decade. Then tap New crate.</p>
      )}

      {(loading || crate) && (
        <section className="mt-6">
          <div className="flex items-baseline justify-between gap-3 px-4">
            <p className="min-w-0 truncate text-sm text-muted-foreground">
              {loading ? 'Building a crate…' : crate && `${describe(crate.spec)} · ${crate.id}`}
            </p>
            {!loading && crate && (
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                {position + 1} / {crate.items.length}
              </span>
            )}
          </div>
          {view === 'rifle' && !loading && crate ? (
            <div className="mt-2">
              <CrateRifle key={crate.id} items={crate.items} activeIdentifier={player.track?.identifier} onPlay={play} onPosition={setPosition} />
            </div>
          ) : (
            <div
              ref={strip}
              onScroll={onScroll}
              className="mt-3 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-[14%] pb-2 [scrollbar-width:none] md:px-4"
            >
              {loading
                ? Array.from({ length: 4 }, (_, i) => <CardSkeleton key={i} />)
                : crate?.items.map((stub, i) => (
                    <Card key={stub.identifier} stub={stub} active={player.track?.identifier === stub.identifier} onPlay={() => play(i)} />
                  ))}
            </div>
          )}
          {!loading && crate && (
            <div className="mt-3 px-4">
              <button type="button" onClick={() => play(0)} className="flex h-10 items-center gap-2 rounded-full bg-card px-4 text-sm font-medium">
                <Play className="size-4 fill-current" strokeWidth={0} />
                Play crate
              </button>
            </div>
          )}
        </section>
      )}

      {recent.length > 1 && (
        <section className="mt-8">
          <h2 className="px-4 text-sm font-medium text-muted-foreground">Recent crates</h2>
          <ul className="mt-1">
            {recent.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => show(c)}
                  className={cn('flex w-full items-center gap-3 px-4 py-2 text-left active:bg-card', c.id === crate?.id && 'text-primary')}
                >
                  <div className="grid size-12 shrink-0 grid-cols-2 overflow-hidden rounded">
                    {c.items.slice(0, 4).map((s) => (
                      <Artwork key={s.identifier} src={s.thumbnailUrl} className="size-6 rounded-none" />
                    ))}
                  </div>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{describe(c.spec)}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {c.items.length} records · {new Date(c.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {c.id}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
