import { Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { collections, stripCollections } from '@/api/collections'
import { genres } from '@/api/genres'
import type { MediaKind, SortOrder } from '@/api/ia'
import { usePlayer } from '@/audio/player-context'
import { MoreChip, PickerSheet, SelectChip } from '@/components/PickerSheet'
import { DECADES, decadeYears } from '@/features/crate/seed'
import { ResultRow, ResultRowSkeleton } from '@/components/ResultRow'
import { SaveToggle } from '@/features/library/SaveButton'
import { stubFromSearch } from '@/features/player/load'
import { metaLine } from '@/features/player/names'
import { useDebounced } from '@/lib/useDebounced'
import { cn } from '@/lib/utils'
import { useSearch } from './useSearch'

const chip = 'h-8 shrink-0 rounded-full px-3 text-sm whitespace-nowrap'

type Sort = Exclude<SortOrder, 'identifier'>
const SORT_OPTIONS = [
  ['best', 'Best match'],
  ['popular', 'Most played'],
  ['added', 'Newly added'],
  ['oldest', 'Oldest'],
  ['newest', 'Newest'],
] as const satisfies readonly (readonly [Sort, string])[]
/** After a pick from a sheet, scroll the strip so the chosen chip is in view. */
function showPicked(strip: HTMLElement | null) {
  requestAnimationFrame(() => {
    const on = strip?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!strip || !on) return
    strip.scrollTo({ left: on.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' })
  })
}

const DECADE_OPTIONS = [['any', 'Any year'], ...DECADES.map((d) => [String(d), `${d}s`] as const)] as const

export function HomePage() {
  const [text, setText] = useState('')
  const [kind, setKind] = useState<MediaKind>('audio')
  const [collection, setCollection] = useState<string | undefined>(collections[0]?.id)
  const [genre, setGenre] = useState<string | undefined>()
  const [decade, setDecade] = useState('any')
  const [sort, setSort] = useState<Sort>('best')
  const [picking, setPicking] = useState<'collections' | 'genres' | null>(null)
  const chipStrip = useRef<HTMLDivElement>(null)
  const genreStrip = useRef<HTMLDivElement>(null)
  const ofKind = collections.filter((c) => c.kind === kind)
  const strip = stripCollections(ofKind, collection ? [collection] : [])
  const genresOfKind = genres.filter((g) => g.kind === kind)
  const genreChips = stripCollections(genresOfKind, genre ? [genre] : [])
  const query = useDebounced(text.trim(), 400)
  const years = useMemo(() => (decade === 'any' ? undefined : decadeYears(Number(decade))), [decade])
  const results = useSearch({ text: query, kind, collection, genre, years, sort })
  const stubs = useMemo(() => results.items.map((i) => stubFromSearch(i, kind)), [results.items, kind])
  const player = usePlayer()
  const sentinel = useRef<HTMLDivElement>(null)

  const { loadMore } = results
  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadMore(), { rootMargin: '600px' })
    io.observe(el)
    return () => io.disconnect()
  }, [loadMore])

  const switchKind = (k: MediaKind) => {
    if (k === kind) return
    setKind(k)
    setCollection(collections.find((c) => c.kind === k)?.id)
    setGenre(undefined)
  }

  const showSkeleton = results.loading && results.items.length === 0

  return (
    <div className="pb-4">
      {picking === 'collections' && (
        <PickerSheet
          title="Collections"
          list={ofKind}
          isOn={(id) => id === collection}
          onPick={(id) => {
            setCollection(id)
            setPicking(null)
            showPicked(chipStrip.current)
          }}
          onClose={() => setPicking(null)}
        />
      )}
      {picking === 'genres' && (
        <PickerSheet
          title="Genres"
          list={genresOfKind}
          isOn={(id) => id === genre}
          onPick={(id) => {
            setGenre(id === genre ? undefined : id)
            setPicking(null)
            showPicked(genreStrip.current)
          }}
          onClose={() => setPicking(null)}
        />
      )}
      <div className="sticky top-0 z-10 space-y-3 bg-background px-4 pt-4 pb-3">
        <label className="flex h-11 items-center gap-2 rounded-md bg-card px-3">
          <Search className="size-5 shrink-0 text-muted-foreground" />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search the Internet Archive"
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
          {text && (
            <button type="button" onClick={() => setText('')} aria-label="Clear search" className="-mr-1 flex size-8 items-center justify-center">
              <X className="size-5 text-muted-foreground" />
            </button>
          )}
        </label>

        <div ref={chipStrip} className="relative -mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
          {(['audio', 'movies'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => switchKind(k)}
              className={cn(chip, 'font-medium', kind === k ? 'bg-primary text-primary-foreground' : 'bg-card')}
            >
              {k === 'audio' ? 'Audio' : 'Video'}
            </button>
          ))}
          <span className="w-px shrink-0 bg-border" />
          <button type="button" onClick={() => setCollection(undefined)} className={cn(chip, !collection ? 'bg-foreground text-background' : 'bg-card')}>
            All
          </button>
          {strip.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCollection(c.id)}
              aria-pressed={collection === c.id}
              className={cn(chip, collection === c.id ? 'bg-foreground text-background' : 'bg-card')}
            >
              {c.label}
            </button>
          ))}
          <MoreChip onClick={() => setPicking('collections')} count={ofKind.length - strip.length} />
        </div>

        <div ref={genreStrip} className="relative -mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
          <button type="button" onClick={() => setGenre(undefined)} className={cn(chip, !genre ? 'bg-foreground text-background' : 'bg-card')}>
            Any genre
          </button>
          {genreChips.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGenre(g.id === genre ? undefined : g.id)}
              aria-pressed={genre === g.id}
              className={cn(chip, genre === g.id ? 'bg-foreground text-background' : 'bg-card')}
            >
              {g.label}
            </button>
          ))}
          <MoreChip onClick={() => setPicking('genres')} count={genresOfKind.length - genreChips.length} />
        </div>
      </div>

      <div className="flex items-center gap-2 px-4 pb-1">
        <p className="mr-auto text-xs text-muted-foreground">{!showSkeleton && results.items.length > 0 && `${results.total.toLocaleString('en-GB')} results`}</p>
        <SelectChip label="Sort" value={sort} options={SORT_OPTIONS} onChange={setSort} active={sort !== 'best'} />
        <SelectChip label="Decade" value={decade} options={DECADE_OPTIONS} onChange={setDecade} active={decade !== 'any'} />
      </div>

      <ul>
        {stubs.map((stub, index) => (
          <li key={stub.identifier}>
            <ResultRow
              title={stub.title}
              subtitle={metaLine(stub)}
              thumbnailUrl={stub.thumbnailUrl}
              active={player.track?.identifier === stub.identifier}
              onSelect={() => player.open(stubs, index)}
              action={<SaveToggle stub={stub} />}
            />
          </li>
        ))}
        {showSkeleton && Array.from({ length: 10 }, (_, i) => <li key={i}><ResultRowSkeleton /></li>)}
        {results.loading && results.items.length > 0 && <li><ResultRowSkeleton /></li>}
      </ul>

      {!results.loading && !results.error && results.items.length === 0 && (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No results.</p>
      )}
      {results.error && (
        <div className="px-4 py-6 text-center text-sm">
          <p className="text-muted-foreground">{results.error}</p>
          <button type="button" onClick={results.retry} className="mt-2 h-9 rounded-full bg-card px-4">
            Try again
          </button>
        </div>
      )}
      <div ref={sentinel} />
    </div>
  )
}
