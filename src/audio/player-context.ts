import { createContext, useContext } from 'react'
import type { MediaKind } from '@/api/ia'
import type { LoopRegion } from '@/audio/loop'

export interface TrackFile {
  name: string
  streamUrl: string
  /** Seconds, if IA knows it. */
  length?: number
}

/** An item loaded into the player. URLs come from src/api, never built here. */
export interface Track {
  identifier: string
  title: string
  creator?: string
  year?: number
  kind: MediaKind
  thumbnailUrl?: string
  /** Play just this file of the item, as for a library entry, rather than every file. */
  onlyFile?: string
  /** Loop to set when the pinned file starts, as when reopening a logged sample. */
  startLoop?: { a: number; b: number }
  files: TrackFile[]
  /** For Creative Commons sources (Openverse): the licence, so it can be shown and logged. */
  rights?: TrackRights
}

export interface TrackRights {
  /** Such as "CC BY-NC 4.0" or "CC0". */
  licence: string
  /** CC0 or the Public Domain Mark: no clearance needed. */
  publicDomain: boolean
  /** Where it comes from, such as Freesound, and its page there. */
  sourceLabel: string
  pageUrl?: string
}

/** What is known about an item before its metadata has loaded. */
export type TrackStub = Omit<Track, 'files' | 'rights'>

export interface PlayerState {
  track: TrackStub | Track | null
  fileIndex: number
  /** The list the current item was started from, such as search results. */
  queue: TrackStub[]
  queueIndex: number
  loading: boolean
  /** Waiting for the network after play was requested. */
  buffering: boolean
  playing: boolean
  currentTime: number
  duration: number
  rate: number
  loop: LoopRegion
  error: string | null
}

export interface PlayerApi extends PlayerState {
  /**
   * Plays queue[index] and keeps the rest as the queue. Shows the item at once and plays it
   * when its metadata arrives. Call from a tap handler so iOS allows playback.
   */
  open: (queue: TrackStub[], index: number) => void
  selectFile: (index: number) => void
  /** Next file in this item, then the next item in the queue. */
  next: () => void
  /** Restarts the file if more than 3 s in, otherwise the previous file or item. */
  previous: () => void
  hasNext: boolean
  hasPrevious: boolean
  toggle: () => void
  seek: (seconds: number) => void
  skip: (deltaSeconds: number) => void
  setRate: (rate: number) => void
  /** Marks A or B at the given time, or at the playhead if omitted. */
  setLoopPoint: (which: 'a' | 'b', t?: number) => void
  toggleLoop: () => void
  clearLoop: () => void
  /** Live playhead, for drawing at frame rate without re-rendering React. */
  getTime: () => number
}

export const PlayerContext = createContext<PlayerApi | null>(null)

export function usePlayer(): PlayerApi {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider')
  return ctx
}

export function hasFiles(t: PlayerState['track']): t is Track {
  return !!t && 'files' in t
}
