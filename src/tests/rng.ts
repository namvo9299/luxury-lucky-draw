// Test RNG helpers. Deterministic; never use for real draws.
import { createRngFromSource, createSeededRng, type Rng } from '@/services/draw/rng'

export { createSeededRng }

/**
 * Uint32 source that returns the given values in order and throws when exhausted.
 * Also records how many values were consumed.
 */
export function createScriptedSource(values: readonly number[]): (() => number) & { consumed: () => number } {
  let i = 0
  const next = () => {
    if (i >= values.length) throw new Error('scripted source exhausted')
    return values[i++] as number
  }
  return Object.assign(next, { consumed: () => i })
}

/** Rng whose randomInt returns the scripted uint32 values (through rejection sampling). */
export function createScriptedRng(values: readonly number[]): Rng {
  return createRngFromSource(createScriptedSource(values))
}
