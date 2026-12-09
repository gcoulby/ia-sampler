/** Formats seconds as m:ss or h:mm:ss. */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const s = Math.floor(seconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** m:ss.t, for loop points where tenths matter. */
export function formatTimePrecise(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.0'
  const tenths = Math.floor(seconds * 10) % 10
  return `${formatTime(seconds)}.${tenths}`
}

/** m:ss.mmm, for typed loop points. */
export function formatTimeMs(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.000'
  const ms = Math.round(seconds * 1000)
  return `${formatTime(Math.floor(ms / 1000))}.${String(ms % 1000).padStart(3, '0')}`
}

/**
 * Parses typed times: "62.5", "1:02.5", "1:02:03.250", also with a comma as the decimal mark.
 * Returns undefined for anything else.
 */
export function parseTime(input: string): number | undefined {
  const t = input.trim().replace(',', '.')
  if (!/^\d+(?::\d{1,2}(?:\.\d+)?){0,2}$|^\d*\.\d+$|^\d+(?:\.\d+)?$/.test(t)) return undefined
  const nums = t.split(':').map(Number)
  // Minutes and seconds after the first field must be under 60.
  if (nums.slice(1).some((n) => n >= 60)) return undefined
  return nums.reduce((acc, n) => acc * 60 + n, 0)
}
