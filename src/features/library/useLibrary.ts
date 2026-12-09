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
let started = false

function set(next: Partial<LibraryState>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function persistFailed() {
  set({ error: 'Saving is unavailable in this browser mode, so your library will not be kept.' })
}

function start() {
  if (started) return
  started = true
  getAllSaved().then(
    // Merge in case anything was saved before the load finished.
    (stored) => set({ items: sortSaved([...state.items, ...stored.filter((s) => !state.items.some((i) => i.key === s.key))]), loaded: true }),
    () => {
      set({ loaded: true })
      persistFailed()
    },
  )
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

export function setTags(key: string, tags: string[]) {
  const item = state.items.find((i) => i.key === key)
  if (!item) return
  const next = { ...item, tags: normaliseTags(tags) }
  set({ items: state.items.map((i) => (i.key === key ? next : i)) })
  putSaved(next).catch(persistFailed)
}
