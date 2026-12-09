/** Filename without folders or extension; some items nest hundreds of files in folders. */
export const displayName = (name: string) => (name.split('/').pop() ?? name).replace(/\.[^.]+$/, '')

/** Creator and year, falling back to the identifier since IA metadata is often missing. */
export const metaLine = (t: { creator?: string; year?: number; identifier: string }) =>
  [t.creator, t.year].filter(Boolean).join(' · ') || t.identifier

/** Playback speeds; speed changes pitch, as on a sampler. */
export const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2]
