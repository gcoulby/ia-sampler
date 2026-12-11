/**
 * Openverse has no random order and serves only the first 240 results of a search, so with no search
 * text it always offers the same 240 tracks. A crate from Openverse searches a few of these words
 * instead, picked by the seed; each word reaches a different 240. Chosen for sampling: instruments,
 * hits, voices, places, machines and textures, all common on Freesound and Wikimedia Commons.
 */
export const DIG_TERMS = [
  'drum', 'snare', 'kick', 'cymbal', 'percussion', 'tabla', 'conga', 'clap', 'shaker', 'tambourine',
  'bass', 'guitar', 'piano', 'organ', 'synth', 'violin', 'cello', 'trumpet', 'saxophone', 'flute',
  'harp', 'accordion', 'banjo', 'sitar', 'marimba', 'vibraphone', 'glockenspiel', 'bell', 'gong', 'chime',
  'choir', 'voice', 'singing', 'hum', 'chant', 'whisper', 'laugh', 'shout', 'breath', 'speech',
  'loop', 'chord', 'melody', 'arpeggio', 'riff', 'groove', 'beat', 'break', 'stab', 'pad',
  'vinyl', 'record', 'tape', 'cassette', 'radio', 'gramophone', 'music box', 'telephone', 'television', 'static',
  'rain', 'thunder', 'wind', 'water', 'river', 'sea', 'fire', 'birds', 'insects', 'frog',
  'city', 'street', 'market', 'crowd', 'station', 'church', 'school', 'kitchen', 'factory', 'forest',
  'train', 'car', 'engine', 'motor', 'machine', 'clock', 'typewriter', 'door', 'footsteps', 'glass',
  'metal', 'wood', 'paper', 'noise', 'drone', 'hiss', 'crackle', 'scratch', 'impact', 'whoosh',
  'folk', 'jazz', 'blues', 'march', 'anthem', 'hymn', 'waltz', 'orchestra', 'band', 'piano roll',
]
