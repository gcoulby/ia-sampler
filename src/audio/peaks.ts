/**
 * Reduces decoded audio to `buckets` peak values in 0..1, taking the loudest sample across
 * all channels in each bucket, then normalising so the loudest bucket is 1. Old records are
 * often quiet, and normalising keeps their shape readable.
 */
export function computePeaks(channels: Float32Array[], buckets: number): Float32Array {
  const out = new Float32Array(Math.max(0, Math.floor(buckets)))
  const length = channels.length ? Math.min(...channels.map((c) => c.length)) : 0
  if (!length || !out.length) return out
  let loudest = 0
  for (let i = 0; i < out.length; i++) {
    const start = Math.floor((i * length) / out.length)
    const end = Math.max(start + 1, Math.floor(((i + 1) * length) / out.length))
    let max = 0
    for (const ch of channels) {
      for (let j = start; j < end && j < length; j++) {
        const v = ch[j] < 0 ? -ch[j] : ch[j]
        if (v > max) max = v
      }
    }
    out[i] = max
    if (max > loudest) loudest = max
  }
  if (loudest > 0) for (let i = 0; i < out.length; i++) out[i] /= loudest
  return out
}

/** Peak value for a fractional position, for drawing at any canvas width. */
export function peakAt(peaks: Float32Array, from: number, to: number): number {
  const n = peaks.length
  if (!n) return 0
  const s = Math.max(0, Math.floor(from * n))
  const e = Math.min(n, Math.max(s + 1, Math.ceil(to * n)))
  let max = 0
  for (let i = s; i < e; i++) if (peaks[i] > max) max = peaks[i]
  return max
}
