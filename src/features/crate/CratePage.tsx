import { Box, ChevronDown, ChevronRight, Dices, GalleryHorizontal, Play, SlidersHorizontal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { collectionLabel, collections, crateSources } from '@/api/collections'
import { genres } from '@/api/genres'
import { usePlayer, type TrackStub } from '@/audio/player-context'
import { Artwork } from '@/components/Artwork'
import { FilterButton, PickerSheet, SelectChip } from '@/components/PickerSheet'
import { SaveToggle } from '@/features/library/SaveButton'
import { metaLine } from '@/features/player/names'
import { hrefFor } from '@/lib/router'
import { cn } from '@/lib/utils'
import { buildCrate } from './buildCrate'
import { CrateRifle } from './CrateRifle'
import { describe } from './describe'
import { DECADES, DEFAULT_CRATE_SIZE, newSeed, type CrateSpec } from './seed'
import { addCrate, useCrates } from './useCrates'

// Genres apply to audio collections; video ones in the same crate ignore them.
const GENRE_OPTIONS = [['any', 'Any genre'] as const, ...genres.filter((g) => g.kind === 'audio').map((g) => [g.id, g.label] as const)]
const DECADE_OPTIONS = [['any', 'Any year'] as const, ...DECADES.map((d) => [String(d), `${d}s`] as const)]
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
    const cols = Array.isArray(o.collections) ? o.collections.filter((c) => crateSources.some((x) => x.id === c)) : []
    return {
      collections: cols.length ? cols : fallback.collections,
      decade: typeof o.decade === 'number' && DECADES.includes(o.decade) ? o.decade : null,
      genre: typeof o.genre === 'string' && genres.some((g) => g.id === o.genre) ? o.genre : undefined,
      size: DEFAULT_CRATE_SIZE,
    }
  } catch {
    return fallback
  }
}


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
  const { current: crate, crates } = useCrates()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [position, setPosition] = useState(0)
  const [view, setView] = useState<View>(loadView)
  const strip = useRef<HTMLDivElement>(null)
  const pending = useRef<AbortController | null>(null)

  // A different crate (a new one, or one opened from the Library) starts at its first record.
  const [shownId, setShownId] = useState(crate?.id)
  if (crate?.id !== shownId) {
    setShownId(crate?.id)
    setPosition(0)
  }
  useEffect(() => {
    strip.current?.scrollTo({ left: 0 })
  }, [shownId])

  const updateOptions = (next: CrateSpec) => {
    setOptions(next)
    localStorage.setItem(OPTIONS_KEY, JSON.stringify(next))
  }

  const [picking, setPicking] = useState(false)
  const [first, ...others] = options.collections
  const collectionsValue = `${collectionLabel(first)}${others.length ? ` +${others.length}` : ''}`

  const toggleCollection = (id: string) => {
    const has = options.collections.includes(id)
    // Keep at least one collection selected.
    if (has && options.collections.length === 1) return
    updateOptions({ ...options, collections: has ? options.collections.filter((c) => c !== id) : [...options.collections, id] })
  }

  // The choices fold away while a crate is showing; the summary line opens them again.
  const [panelOpen, setPanelOpen] = useState(false)
  const compact = !!crate && !panelOpen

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
      addCrate(c)
      setPanelOpen(false)
    } catch (err) {
      if (ctrl.signal.aborted) return
      setError(err instanceof Error ? err.message : 'Could not dig anything up. Try again.')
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

  const newCrateButton = (
    <button
      type="button"
      onClick={generate}
      disabled={loading}
      className={cn(
        'flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground disabled:opacity-60',
        compact ? 'h-10 px-4 text-sm' : 'h-12 w-full md:w-auto md:px-8',
      )}
    >
      <Dices className={cn('size-5', loading && 'animate-spin')} />
      {loading ? 'Digging…' : 'New crate'}
    </button>
  )

  return (
    <div className="pb-6">
      <div className="flex items-center justify-between px-4 pt-4">
        <h1 className="text-2xl font-bold">Dig</h1>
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
      {!crate && (
        <p className="mt-1 max-w-prose px-4 text-sm text-muted-foreground">
          The charity shop bin, online. Each crate holds {DEFAULT_CRATE_SIZE} records pulled at random from the collections you pick, so you hear things you would never think to search for. Flip
          through, play anything that catches your ear, and save the gems. Every crate is kept in your Library.
        </p>
      )}
      {/* Once a crate is showing, the choices fold into one line to leave room for browsing it. */}
      {crate && (
        <div className="mt-3 flex items-center gap-2 px-4">
          <button
            type="button"
            onClick={() => setPanelOpen((o) => !o)}
            aria-expanded={panelOpen}
            className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-card pr-3 pl-4 text-left text-sm"
          >
            <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">{describe(options)}</span>
            <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', panelOpen && 'rotate-180')} />
          </button>
          {compact && newCrateButton}
        </div>
      )}
      {(!crate || panelOpen) && (
        <>
          {picking && (
            <PickerSheet
              title="Collections"
              list={crateSources}
              isOn={(id) => options.collections.includes(id)}
              onPick={toggleCollection}
              onClose={() => setPicking(false)}
              footer={
                <div className="sticky -bottom-[max(env(safe-area-inset-bottom),1.25rem)] -mx-5 mt-2 bg-card px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
                  <button type="button" onClick={() => setPicking(false)} className="h-11 w-full rounded-full bg-foreground font-semibold text-background">
                    Done · {options.collections.length} selected
                  </button>
                </div>
              }
            />
          )}
          {/* Filters wrap onto a second line rather than scrolling sideways. */}
          <div className="mt-4 flex flex-wrap items-center gap-2 px-4">
            <FilterButton label="Collections" value={collectionsValue} active onClick={() => setPicking(true)} />
            <SelectChip
              label="Genre"
              value={options.genre ?? 'any'}
              options={GENRE_OPTIONS}
              onChange={(g) => updateOptions({ ...options, genre: g === 'any' ? undefined : g })}
              active={!!options.genre}
            />
            <SelectChip
              label="Decade"
              value={options.decade === null ? 'any' : String(options.decade)}
              options={DECADE_OPTIONS}
              onChange={(d) => updateOptions({ ...options, decade: d === 'any' ? null : Number(d) })}
              active={options.decade !== null}
            />
          </div>
          {!compact && <div className="mt-4 px-4">{newCrateButton}</div>}
        </>
      )}
      {error && <p className="mt-2 px-4 text-sm text-destructive">{error}</p>}

      {!loading && !crate && !error && (
        <p className="mt-6 px-4 text-sm text-muted-foreground">Choose where to dig and, if you like, a decade. Then tap New crate.</p>
      )}

      {(loading || crate) && (
        <section className="mt-6">
          <div className="flex items-baseline justify-between gap-3 px-4">
            <p className="min-w-0 truncate text-sm text-muted-foreground">
              {loading ? 'Digging…' : crate && `${describe(crate.spec)} · ${crate.id}`}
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
                Play all
              </button>
            </div>
          )}
        </section>
      )}

      {crates.length > 1 && (
        <a href={hrefFor('library', 'crates')} className="mx-4 mt-6 flex items-center justify-between rounded-lg bg-card px-4 py-3 text-sm hover:bg-muted">
          <span>
            Your crates <span className="text-muted-foreground">· {crates.length}</span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </a>
      )}
    </div>
  )
}
