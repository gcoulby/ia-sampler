import { useSyncExternalStore } from 'react'
import { deleteCrate, getAllCrates, putCrate } from '@/db/db'
import type { CrateRecord } from './buildCrate'

// Digs are called crates in code: a dig is one crate of random records.

interface CratesState {
  /** Newest first. */
  crates: CrateRecord[]
  /** The dig shown on the Dig page; null means the newest. */
  currentId: string | null
  loaded: boolean
}

// Module-level, so the Dig page and the Library's Digs tab share it.
let state: CratesState = { crates: [], currentId: null, loaded: false }
const listeners = new Set<() => void>()
let started = false

function set(next: Partial<CratesState>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function start() {
  if (started) return
  started = true
  getAllCrates().then(
    (stored) => set({ crates: [...state.crates, ...stored.filter((s) => !state.crates.some((c) => c.id === s.id))], loaded: true }),
    () => set({ loaded: true }), // storage unavailable: digs last until the page closes
  )
}

function subscribe(listener: () => void) {
  start()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useCrates(): CratesState & { current: CrateRecord | null } {
  const s = useSyncExternalStore(subscribe, () => state)
  return { ...s, current: s.crates.find((c) => c.id === s.currentId) ?? s.crates[0] ?? null }
}

export function addCrate(crate: CrateRecord): void {
  set({ crates: [crate, ...state.crates.filter((c) => c.id !== crate.id)], currentId: crate.id })
  putCrate(crate).catch(() => {})
}

export function showCrate(id: string): void {
  set({ currentId: id })
}

export function removeCrate(id: string): void {
  set({ crates: state.crates.filter((c) => c.id !== id), currentId: state.currentId === id ? null : state.currentId })
  deleteCrate(id).catch(() => {})
}
