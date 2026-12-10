import { useSyncExternalStore } from 'react'
import { deleteSaved, getAllSaved, putSaved } from '@/db/db'
import type { TrackStub } from '@/audio/player-context'
import { newSavedItem, normaliseTags, sortSaved, type SavedItem } from './saved'

interface LibraryState {
  items: SavedItem[]
  loaded: boolean
  /** Set if IndexedDB is unavailable; saves then last only until the page closes. */
  error: string | null
}

// One module-level store, so every save button and the Library page share it.
let state: LibraryState = { items: [], loaded: false, error: null }
const listeners = new Set<() => void>()
let ready: Promise<void> | null = null

function set(next: Partial<LibraryState>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function persistFailed() {
  set({ error: 'Saving is unavailable in this browser mode, so your library will not be kept.' })
}

function start(): Promise<void> {
  ready ??= getAllSaved().then(
    // Merge in case anything was saved before the load finished.
    (stored) => set({ items: sortSaved([...state.items, ...stored.filter((s) => !state.items.some((i) => i.key === s.key))]), loaded: true }),
    () => {
      set({ loaded: true })
      persistFailed()
    },
  )
  return ready
}

function subscribe(listener: () => void) {
  start()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useLibrary(): LibraryState {
  return useSyncExternalStore(subscribe, () => state)
}

export function isSaved(key: string): boolean {
  return state.items.some((i) => i.key === key)
}

export function save(track: TrackStub, file: string | undefined) {
  const item = newSavedItem(track, file)
  if (isSaved(item.key)) return
  set({ items: [item, ...state.items] })
  putSaved(item).catch(persistFailed)
}

export function remove(key: string) {
  set({ items: state.items.filter((i) => i.key !== key) })
  deleteSaved(key).catch(persistFailed)
}

/** Adds imported saves that are not already in the library. Returns how many were added. */
export async function mergeSaved(items: SavedItem[]): Promise<number> {
  await start()
  const fresh = items.filter((i) => !isSaved(i.key))
  if (!fresh.length) return 0
  set({ items: sortSaved([...state.items, ...fresh]) })
  await Promise.all(fresh.map(putSaved)).catch(persistFailed)
  return fresh.length
}

export function setTags(key: string, tags: string[]) {
  const item = state.items.find((i) => i.key === key)
  if (!item) return
  const next = { ...item, tags: normaliseTags(tags) }
  set({ items: state.items.map((i) => (i.key === key ? next : i)) })
  putSaved(next).catch(persistFailed)
}
