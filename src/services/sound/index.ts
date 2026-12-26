import { createSoundEngine, type SoundEngine } from './soundEngine'

export { createSoundEngine, type SoundEngine, type SoundEngineOptions } from './soundEngine'

export { canDecodeMusic, decodeMusic, loadBuiltInMusic, MAX_MUSIC_BYTES, type MusicTrack } from './music'

let engine: SoundEngine | undefined

/** App-wide sound engine (created on first use; the AudioContext waits for unlock()). */
export function getSoundEngine(): SoundEngine {
  engine ??= createSoundEngine()
  return engine
}
