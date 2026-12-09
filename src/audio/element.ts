/** The single audio element for the app, so playback survives navigation and re-renders. */
export const audio = new Audio()
audio.crossOrigin = 'anonymous'
audio.preload = 'auto'
// Pitch follows speed, as on a turntable or sampler.
audio.preservesPitch = false
