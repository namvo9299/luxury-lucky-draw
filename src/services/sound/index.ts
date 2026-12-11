import { createSoundEngine, type SoundEngine } from './soundEngine'

export { createSoundEngine, type SoundEngine, type SoundEngineOptions } from './soundEngine'

let engine: SoundEngine | undefined

/** App-wide sound engine (created on first use; the AudioContext waits for unlock()). */
export function getSoundEngine(): SoundEngine {
  engine ??= createSoundEngine()
  return engine
}
