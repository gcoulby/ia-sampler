import { useSyncExternalStore } from 'react'
import type { TrackStub } from '@/audio/player-context'
import { deleteSample, getAllSamples, putSample } from '@/db/db'
import { cleanDraft, newSampleEntry, sortSamples, type SampleDraft, type SampleEntry } from './samples'

interface SamplesState {
  entries: SampleEntry[]
  loaded: boolean
  error: string | null
}

// Module-level store, shared by the player and the Library page.
let state: SamplesState = { entries: [], loaded: false, error: null }
const listeners = new Set<() => void>()
let started = false

function set(next: Partial<SamplesState>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function persistFailed() {
  set({ error: 'Storage is unavailable in this browser mode, so the sample log will not be kept.' })
}

function start() {
  if (started) return
  started = true
  getAllSamples().then(
    (stored) => set({ entries: sortSamples([...state.entries, ...stored.filter((s) => !state.entries.some((e) => e.id === s.id))]), loaded: true }),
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

export function useSamples(): SamplesState {
  return useSyncExternalStore(subscribe, () => state)
}

/** randomUUID only exists in secure contexts, and the phone may reach the dev server over plain http. */
function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function addSample(track: TrackStub, file: string | undefined, draft: SampleDraft): SampleEntry {
  const entry = newSampleEntry(track, file, draft, newId())
  set({ entries: sortSamples([entry, ...state.entries]) })
  putSample(entry).catch(persistFailed)
  return entry
}

export function updateSample(id: string, draft: SampleDraft) {
  const old = state.entries.find((e) => e.id === id)
  if (!old) return
  const entry = { ...old, ...cleanDraft(draft), updatedAt: Date.now() }
  set({ entries: sortSamples(state.entries.map((e) => (e.id === id ? entry : e))) })
  putSample(entry).catch(persistFailed)
}

export function removeSample(id: string) {
  set({ entries: state.entries.filter((e) => e.id !== id) })
  deleteSample(id).catch(persistFailed)
}
