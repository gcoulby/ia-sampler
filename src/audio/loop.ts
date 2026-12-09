export interface LoopRegion {
  a: number | null
  b: number | null
  enabled: boolean
}

export const emptyLoop: LoopRegion = { a: null, b: null, enabled: false }

/** Shortest loop allowed, so a mistaken double tap cannot make a stuck loop. */
export const MIN_LOOP = 0.05

/**
 * Sets point A or B, swapping them if they cross. Setting the second point turns the loop on,
 * as on a sampler: mark A, mark B, and it is already looping.
 */
export function setLoopPoint(loop: LoopRegion, which: 'a' | 'b', t: number, duration: number): LoopRegion {
  const clamped = Math.min(Math.max(0, t), duration > 0 ? duration : t)
  let a = which === 'a' ? clamped : loop.a
  let b = which === 'b' ? clamped : loop.b
  if (a !== null && b !== null && a > b) [a, b] = [b, a]
  if (a !== null && b !== null && b - a < MIN_LOOP) {
    // Too short: keep the point just set and push the other away.
    if (which === 'a') b = Math.min(a + MIN_LOOP, duration > 0 ? duration : a + MIN_LOOP)
    else a = Math.max(0, b - MIN_LOOP)
  }
  const complete = a !== null && b !== null
  return { a, b, enabled: complete ? loop.enabled || loop.a === null || loop.b === null : false }
}

export function isActive(loop: LoopRegion): loop is { a: number; b: number; enabled: true } {
  return loop.enabled && loop.a !== null && loop.b !== null && loop.b - loop.a >= MIN_LOOP
}

/** Where playback should jump to, or null to carry on. */
export function loopTarget(t: number, loop: LoopRegion): number | null {
  if (!isActive(loop)) return null
  return t >= loop.b ? loop.a : null
}
