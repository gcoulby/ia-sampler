import { useSyncExternalStore } from 'react'
import { deleteCrate, getAllCrates, putCrate } from '@/db/db'
import type { CrateRecord } from './buildCrate'


interface CratesState {
  /** Newest first. */
  crates: CrateRecord[]
  /** The crate shown on the Dig page; null means the newest. */
  currentId: string | null
  loaded: boolean
}

// Module-level, so the Dig page and the Library's Crates tab share it.
let state: CratesState = { crates: [], currentId: null, loaded: false }
const listeners = new Set<() => void>()
let ready: Promise<void> | null = null

function set(next: Partial<CratesState>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function start(): Promise<void> {
  ready ??= getAllCrates().then(
    (stored) => set({ crates: [...state.crates, ...stored.filter((s) => !state.crates.some((c) => c.id === s.id))], loaded: true }),
    () => set({ loaded: true }), // storage unavailable: crates last until the page closes
  )
  return ready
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

/** Adds imported crates that are not already kept. Returns how many were added. */
export async function mergeCrates(crates: CrateRecord[]): Promise<number> {
  await start()
  const fresh = crates.filter((c) => !state.crates.some((x) => x.id === c.id))
  if (!fresh.length) return 0
  set({ crates: [...state.crates, ...fresh].sort((a, b) => b.createdAt - a.createdAt) })
  await Promise.all(fresh.map(putCrate)).catch(() => {})
  return fresh.length
}

export function showCrate(id: string): void {
  set({ currentId: id })
}

export function removeCrate(id: string): void {
  set({ crates: state.crates.filter((c) => c.id !== id), currentId: state.currentId === id ? null : state.currentId })
  deleteCrate(id).catch(() => {})
}
