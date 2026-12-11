import type { MediaKind } from '@/api/ia'
import { thumbnailFor } from '@/api/sources'
import type { TrackStub } from '@/audio/player-context'
import type { CrateRecord } from '@/features/crate/buildCrate'
import type { CrateSpec } from '@/features/crate/seed'
import { normaliseTags, savedKey, type SavedItem } from '@/features/library/saved'
import { CLEARANCES, isValidDate, type SampleEntry } from '@/features/samplelog/samples'

export interface BackupData {
  saved: SavedItem[]
  samples: SampleEntry[]
  crates: CrateRecord[]
}

const KIND = 'backup'
const VERSION = 1

/** The whole library as one JSON file: saves, the sample log and crates. Waveforms are left out; they rebuild. */
export function makeBackup(data: BackupData, exportedAt = new Date()): string {
  return JSON.stringify({ app: 'Dig', kind: KIND, version: VERSION, exportedAt: exportedAt.toISOString(), ...data }, null, 2)
}

// A backup file is untrusted: it may be hand-edited, truncated or from a newer version.
// Every record is rebuilt field by field; anything malformed is dropped, not stored.

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max = 2000): string | undefined => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : undefined)
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const kind = (v: unknown): MediaKind | undefined => (v === 'audio' || v === 'movies' ? v : undefined)
const year = (v: unknown): number | undefined => {
  const n = num(v)
  return n !== undefined && Number.isInteger(n) && n > 0 && n < 3000 ? n : undefined
}

/** The fields shared by saves, samples and crate records. The thumbnail is rebuilt, never taken from the file. */
function stub(o: Obj): TrackStub | null {
  const identifier = str(o.identifier, 200)
  const k = kind(o.kind)
  if (!identifier || !k) return null
  return {
    identifier,
    title: str(o.title, 1000) ?? identifier,
    creator: str(o.creator, 1000),
    year: year(o.year),
    kind: k,
    thumbnailUrl: thumbnailFor(identifier),
  }
}

function savedItem(v: unknown): SavedItem | null {
  if (!isObj(v)) return null
  const s = stub(v)
  if (!s) return null
  const file = str(v.file)
  return {
    ...s,
    key: savedKey(s.identifier, file),
    file,
    savedAt: num(v.savedAt) ?? Date.now(),
    tags: normaliseTags(Array.isArray(v.tags) ? v.tags.filter((t): t is string => typeof t === 'string') : []),
  }
}

function sampleEntry(v: unknown): SampleEntry | null {
  if (!isObj(v)) return null
  const s = stub(v)
  const id = str(v.id, 100)
  const date = typeof v.date === 'string' && isValidDate(v.date) ? v.date : undefined
  if (!s || !id || !date) return null
  const loop = isObj(v.loop) ? { start: num(v.loop.start), end: num(v.loop.end) } : null
  const clearance = CLEARANCES.find((c) => c === v.clearance) ?? 'unknown'
  const createdAt = num(v.createdAt) ?? Date.now()
  return {
    ...s,
    id,
    file: str(v.file),
    date,
    note: typeof v.note === 'string' ? v.note.slice(0, 5000) : '',
    loop: loop && loop.start !== undefined && loop.end !== undefined && loop.start >= 0 && loop.end > loop.start ? { start: loop.start, end: loop.end } : undefined,
    clearance,
    createdAt,
    updatedAt: num(v.updatedAt) ?? createdAt,
  }
}

function crateRecord(v: unknown): CrateRecord | null {
  if (!isObj(v) || !isObj(v.spec) || !Array.isArray(v.items)) return null
  const id = str(v.id, 40)
  const seed = num(v.seed)
  const collections = Array.isArray(v.spec.collections) ? v.spec.collections.filter((c): c is string => typeof c === 'string' && c.length <= 200) : []
  const items = v.items.map((i) => (isObj(i) ? stub(i) : null)).filter((i): i is TrackStub => i !== null)
  if (!id || seed === undefined || !collections.length || !items.length) return null
  const spec: CrateSpec = {
    collections,
    decade: year(v.spec.decade) ?? null,
    size: num(v.spec.size) ?? items.length,
    genre: str(v.spec.genre, 100),
  }
  return { id, seed, spec, items, createdAt: num(v.createdAt) ?? Date.now() }
}

function records<T>(v: unknown, parse: (x: unknown) => T | null): { ok: T[]; dropped: number } {
  if (!Array.isArray(v)) return { ok: [], dropped: 0 }
  const ok = v.map(parse).filter((x): x is T => x !== null)
  return { ok, dropped: v.length - ok.length }
}

export type ParsedBackup = BackupData & { dropped: number }

/** Reads a backup file, or explains why it cannot. */
export function parseBackup(text: string): ParsedBackup | { error: string } {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { error: 'That file is not a Dig backup (it is not valid JSON).' }
  }
  if (!isObj(json) || json.kind !== KIND) return { error: 'That file is not a Dig backup.' }
  if (typeof json.version !== 'number' || json.version > VERSION) return { error: 'That backup is from a newer version of Dig. Reload the app and try again.' }
  const saved = records(json.saved, savedItem)
  const samples = records(json.samples, sampleEntry)
  const crates = records(json.crates, crateRecord)
  return { saved: saved.ok, samples: samples.ok, crates: crates.ok, dropped: saved.dropped + samples.dropped + crates.dropped }
}
