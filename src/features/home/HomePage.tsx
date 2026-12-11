import { ChevronDown, Dices, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { collections } from '@/api/collections'
import { openverseSources, OV_RESULT_CAP, type LicenceFilter } from '@/api/openverse'
import { genreLabel, genres } from '@/api/genres'
import type { MediaKind, SortOrder } from '@/api/ia'
import { usePlayer } from '@/audio/player-context'
import { FilterButton, PickerSheet, SelectChip } from '@/components/PickerSheet'
import { DECADES, decadeYears } from '@/features/crate/seed'
import { ResultRow, ResultRowSkeleton } from '@/components/ResultRow'
import { SaveToggle } from '@/features/library/SaveButton'
import { metaLine } from '@/features/player/names'
import { useDebounced } from '@/lib/useDebounced'
import { cn } from '@/lib/utils'
import { useSearch, type SourceId } from './useSearch'
import { useSuggestions } from './useSuggestions'

type Sort = Exclude<SortOrder, 'identifier'>
const SORT_OPTIONS = [
  ['best', 'Best match'],
  ['popular', 'Most played'],
  ['added', 'Newly added'],
  ['oldest', 'Oldest'],
  ['newest', 'Newest'],
  ['random', 'Shuffle'],
] as const satisfies readonly (readonly [Sort, string])[]

const LICENCE_OPTIONS = [
  ['any', 'Any licence'],
  ['commercial', 'Commercial use'],
  ['free', 'Public domain'],
] as const satisfies readonly (readonly [LicenceFilter, string])[]

const SOURCE_OPTIONS = [
  ['all', 'All sources'],
  ['ia', 'Internet Archive'],
  ...openverseSources.map((s) => [s.id, s.label] as const),
] as const satisfies readonly (readonly [SourceId, string])[]

const newShuffle = () => Math.floor(Math.random() * 2 ** 32).toString(36)

const DECADE_OPTIONS = [['any', 'Any year'], ...DECADES.map((d) => [String(d), `${d}s`] as const)] as const

export function HomePage() {
  const [text, setText] = useState('')
  const [kind, setKind] = useState<MediaKind>('audio')
  // Everything, the Internet Archive, or one of the Openverse sources (Creative Commons audio).
  const [source, setSource] = useState<SourceId>('ia')
  const [iaCollection, setCollection] = useState<string | undefined>(collections[0]?.id)
  const [genre, setGenre] = useState<string | undefined>()
  const [decade, setDecade] = useState('any')
  // Until a sort is picked, browsing shuffles (so Home is different each time the app opens) and a search ranks by best match.
  const [sortPick, setSortPick] = useState<Sort | null>(null)
  // Names the current shuffle; a new key deals a fresh random sample from every match, not only the first 10,000.
  const [shuffle, setShuffle] = useState(newShuffle)
  const [picking, setPicking] = useState<'collections' | 'genres' | null>(null)
  const [licence, setLicence] = useState<LicenceFilter>('any')
  const ofKind = collections.filter((c) => c.kind === kind)
  const ovSource = openverseSources.find((s) => s.id === source)
  const openverse = !!ovSource
  const archiveOnly = source === 'ia'
  const genresOfKind = genres.filter((g) => g.kind === kind)
  const query = useDebounced(text.trim(), 400)
  const sort: Sort = sortPick ?? (query ? 'best' : 'random')
  const browsing = !query && !openverse
  const suggestions = useSuggestions(browsing)
  const years = useMemo(() => (decade === 'any' ? undefined : decadeYears(Number(decade))), [decade])
  // The shuffle key also deals the word an Openverse browse searches (see `dealtTerm`).
  const results = useSearch(
    openverse
      ? { source, text: query, kind: 'audio', licence, shuffle }
      : archiveOnly
        ? { source, text: query, kind, collection: iaCollection, genre, years, sort, shuffle: sort === 'random' ? shuffle : undefined }
        : { source, text: query, kind, collection: iaCollection, sort, shuffle },
  )
  const canShuffle = openverse ? !query : sort === 'random' || (source === 'all' && !query && kind === 'audio')
  const stubs = results.items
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

  const pickCollection = (id: string | undefined) => {
    setCollection(id)
    setPicking(null)
  }
  const pickGenre = (id: string | undefined) => {
    setGenre(id)
    setPicking(null)
  }

  const showSkeleton = results.loading && results.items.length === 0

  return (
    <div className="pb-4">
      {picking === 'collections' && (
        <PickerSheet
          title="Collections"
          list={ofKind}
          isOn={(id) => id === iaCollection}
          any={{ label: kind === 'audio' ? 'All audio' : 'All video', on: !iaCollection, onPick: () => pickCollection(undefined) }}
          onPick={pickCollection}
          onClose={() => setPicking(null)}
        />
      )}
      {picking === 'genres' && (
        <PickerSheet
          title="Genres"
          list={genresOfKind}
          isOn={(id) => id === genre}
          any={{ label: 'Any genre', on: !genre, onPick: () => pickGenre(undefined) }}
          onPick={pickGenre}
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
            placeholder={`Search ${ovSource ? ovSource.label : archiveOnly ? 'the Internet Archive' : 'everything'}`}
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
          {text && (
            <button type="button" onClick={() => setText('')} aria-label="Clear search" className="-mr-1 flex size-8 items-center justify-center">
              <X className="size-5 text-muted-foreground" />
            </button>
          )}
        </label>

        {/* A native select: phones get their own picker, and it leaves room for more sources. */}
        <label className="relative flex h-9 w-fit max-w-full items-center gap-2 text-sm">
          <span className="text-muted-foreground">Source</span>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as SourceId)}
            className="h-full cursor-pointer appearance-none rounded-md bg-transparent pr-6 font-semibold outline-none [field-sizing:content] focus-visible:ring-2 focus-visible:ring-primary"
          >
            {SOURCE_OPTIONS.map(([v, label]) => (
              <option key={v} value={v} className="bg-background font-normal text-foreground">
                {label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-0 size-4 opacity-70" />
        </label>

        {/* Filters wrap onto a second line rather than scrolling sideways. */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Openverse has no collection, genre, year or sort filters; it has licences instead. Genre and
              decade exist only on the archive, so "All sources" leaves them out. */}
          {openverse ? (
            <SelectChip label="Licence" value={licence} options={LICENCE_OPTIONS} onChange={setLicence} active={licence !== 'any'} />
          ) : (
            <>
              <div role="radiogroup" aria-label="Media" className="flex shrink-0 rounded-full bg-card p-0.5">
                {(['audio', 'movies'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={kind === k}
                    onClick={() => switchKind(k)}
                    className={cn('h-8 rounded-full px-3.5 text-sm font-medium', kind === k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
                  >
                    {k === 'audio' ? 'Audio' : 'Video'}
                  </button>
                ))}
              </div>
              {/* With "All sources" the collection narrows the archive's part; Freesound and Commons are mixed in. */}
              <FilterButton
                label="Collection"
                value={(iaCollection && ofKind.find((c) => c.id === iaCollection)?.label) || (kind === 'audio' ? 'All audio' : 'All video')}
                active={!!iaCollection}
                onClick={() => setPicking('collections')}
              />
              {archiveOnly && (
                <FilterButton label="Genre" value={genre ? genreLabel(genre) : 'Any genre'} active={!!genre} onClick={() => setPicking('genres')} />
              )}
            </>
          )}
        </div>
      </div>

      {browsing && (suggestions.items.length > 0 || suggestions.loading) && (
        <section aria-labelledby="like-heading" className="pb-3">
          <div className="flex items-center gap-2 px-4 pb-1">
            <h2 id="like-heading" className="mr-auto min-w-0 truncate text-sm font-semibold">
              {suggestions.seed ? <>More like <span className="text-primary">{suggestions.seed.title}</span></> : 'More like your library'}
            </h2>
            {suggestions.canChange && (
              <button
                type="button"
                onClick={suggestions.another}
                disabled={suggestions.loading}
                aria-label="Suggest something else"
                title="Suggest something else"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card hover:bg-muted disabled:opacity-50"
              >
                <Dices className="size-4" />
              </button>
            )}
          </div>
          <ul>
            {suggestions.loading
              ? Array.from({ length: 3 }, (_, i) => <li key={i}><ResultRowSkeleton /></li>)
              : suggestions.items.map((stub, index) => (
                  <li key={stub.identifier}>
                    <ResultRow
                      title={stub.title}
                      subtitle={metaLine(stub)}
                      thumbnailUrl={stub.thumbnailUrl}
                      active={player.track?.identifier === stub.identifier}
                      onSelect={() => player.open(suggestions.items, index)}
                      action={<SaveToggle stub={stub} />}
                    />
                  </li>
                ))}
          </ul>
        </section>
      )}

      <div className="flex items-center gap-2 px-4 pb-1">
        <p className="mr-auto min-w-0 text-xs text-muted-foreground">
          {!showSkeleton && results.items.length > 0 && (
            <>
              {results.dealt && (
                <>
                  {openverse ? 'Sounds' : 'With sounds'} dealt from <span className="text-foreground">{results.dealt}</span> ·{' '}
                </>
              )}
              {`${results.total.toLocaleString('en-GB')}${openverse && results.total >= OV_RESULT_CAP ? '+' : ''} results`}
            </>
          )}
        </p>
        {canShuffle && (
          <button
            type="button"
            onClick={() => setShuffle(newShuffle())}
            aria-label="Shuffle again"
            title="Shuffle again"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-card hover:bg-muted"
          >
            <Dices className="size-4" />
          </button>
        )}
        {!openverse && (
          <SelectChip
            label="Sort"
            value={sort}
            options={SORT_OPTIONS}
            onChange={(v) => {
              if (v === 'random') setShuffle(newShuffle())
              setSortPick(v)
            }}
            active={sortPick !== null}
          />
        )}
        {archiveOnly && <SelectChip label="Decade" value={decade} options={DECADE_OPTIONS} onChange={setDecade} active={decade !== 'any'} />}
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
