// The app's media elements live for the whole session, so playback survives navigation
// and re-renders. The video element is moved into the full player when it is open.

function setUp<T extends HTMLMediaElement>(el: T): T {
  el.preload = 'auto'
  // Pitch follows speed, as on a turntable or sampler.
  el.preservesPitch = false
  return el
}

export const audio = setUp(new Audio())
// CORS mode, so the waveform and loop tools can analyse it with Web Audio.
audio.crossOrigin = 'anonymous'

export const video = setUp(document.createElement('video'))
// No crossOrigin: IA serves .mp4 files without CORS headers, so a CORS-mode load fails.
video.playsInline = true
video.className = 'size-full object-contain'

/** A very short silent WAV, played inside a tap so iOS lets later async play() calls through. */
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='

let unlocked = false
export function unlockMedia(): void {
  if (unlocked) return
  unlocked = true
  for (const el of [audio, video]) {
    if (el.src) continue
    el.src = SILENCE
    // Only pause if the real track has not replaced the silence in the meantime.
    el.play().then(() => { if (el.src === SILENCE) el.pause() }, () => undefined)
  }
}
