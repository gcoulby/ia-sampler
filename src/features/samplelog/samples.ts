import type { MediaKind } from '@/api/ia'
import type { TrackStub } from '@/audio/player-context'
import { formatTimeMs } from '@/lib/time'

export const CLEARANCES = ['unknown', 'uncleared', 'cleared', 'public-domain'] as const
export type Clearance = (typeof CLEARANCES)[number]

export const CLEARANCE_LABELS: Record<Clearance, string> = {
  unknown: 'Unknown',
  uncleared: 'Uncleared',
  cleared: 'Cleared',
  'public-domain': 'Public domain',
}

/** One logged use of a recording. A track can have several, one per chop. */
export interface SampleEntry {
  id: string
  identifier: string
  title: string
  creator?: string
  year?: number
  kind: MediaKind
  thumbnailUrl?: string
  file?: string
  /** Day sampled, as YYYY-MM-DD in local time. */
  date: string
  /** Free text: MPC pad, project, section used. */
  note: string
  loop?: { start: number; end: number }
  clearance: Clearance
  createdAt: number
  updatedAt: number
}

export type SampleDraft = Pick<SampleEntry, 'date' | 'note' | 'loop' | 'clearance'>

/** Today as YYYY-MM-DD in local time (toISOString would give UTC, which can be yesterday). */
export function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}

export function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

export function newSampleEntry(track: TrackStub, file: string | undefined, draft: SampleDraft, id: string, now = Date.now()): SampleEntry {
  return {
    id,
    identifier: track.identifier,
    title: track.title,
    creator: track.creator,
    year: track.year,
    kind: track.kind,
    thumbnailUrl: track.thumbnailUrl,
    file,
    ...cleanDraft(draft),
    createdAt: now,
    updatedAt: now,
  }
}

/** Validates a draft from the form: bad dates become today, inverted loops are put right. */
export function cleanDraft(draft: SampleDraft): SampleDraft {
  const loop = draft.loop && Number.isFinite(draft.loop.start) && Number.isFinite(draft.loop.end) ? draft.loop : undefined
  return {
    date: isValidDate(draft.date) ? draft.date : today(),
    note: draft.note.trim(),
    clearance: CLEARANCES.includes(draft.clearance) ? draft.clearance : 'unknown',
    loop: loop && { start: Math.max(0, Math.min(loop.start, loop.end)), end: Math.max(loop.start, loop.end) },
  }
}

/** Most recently sampled first; same day, most recently logged first. */
export function sortSamples(entries: readonly SampleEntry[]): SampleEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
}

/** Matches text against title, creator, file, note and identifier, and optionally one clearance. */
export function filterSamples(entries: readonly SampleEntry[], text: string, clearance: Clearance | null): SampleEntry[] {
  const q = text.trim().toLowerCase()
  return entries.filter((e) => {
    if (clearance && e.clearance !== clearance) return false
    if (!q) return true
    return [e.title, e.creator, e.file, e.note, e.identifier].some((f) => f?.toLowerCase().includes(q))
  })
}

/** Player stub that reopens the sampled file with its loop set. */
export function stubFromSample(e: SampleEntry): TrackStub {
  return {
    identifier: e.identifier,
    title: e.title,
    creator: e.creator,
    year: e.year,
    kind: e.kind,
    thumbnailUrl: e.thumbnailUrl,
    onlyFile: e.file,
    startLoop: e.loop && { a: e.loop.start, b: e.loop.end },
  }
}

export const CSV_COLUMNS = [
  'date',
  'title',
  'creator',
  'year',
  'file',
  'loop_start',
  'loop_end',
  'loop_start_seconds',
  'loop_end_seconds',
  'clearance',
  'note',
  'identifier',
  'url',
] as const

/**
 * Quotes a CSV field when needed (RFC 4180), and defuses text that a spreadsheet would run as
 * a formula. Uploader-written titles are untrusted.
 */
export function csvField(value: string | number | undefined): string {
  if (value === undefined) return ''
  let s = String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(entries: readonly SampleEntry[], pageUrl: (identifier: string) => string): string {
  const rows = entries.map((e) =>
    [
      e.date,
      e.title,
      e.creator,
      e.year,
      e.file,
      e.loop && formatTimeMs(e.loop.start),
      e.loop && formatTimeMs(e.loop.end),
      e.loop && e.loop.start.toFixed(3),
      e.loop && e.loop.end.toFixed(3),
      CLEARANCE_LABELS[e.clearance],
      e.note,
      e.identifier,
      pageUrl(e.identifier),
    ]
      .map(csvField)
      .join(','),
  )
  // CRLF and a byte order mark, so Excel opens it as UTF-8 with accents intact.
  return '﻿' + [CSV_COLUMNS.join(','), ...rows].join('\r\n') + '\r\n'
}

export function toJson(entries: readonly SampleEntry[], pageUrl: (identifier: string) => string, exportedAt = new Date()): string {
  return JSON.stringify(
    {
      app: 'Rummage',
      kind: 'sample-log',
      version: 1,
      exportedAt: exportedAt.toISOString(),
      samples: entries.map((e) => ({ ...e, url: pageUrl(e.identifier) })),
    },
    null,
    2,
  )
}
