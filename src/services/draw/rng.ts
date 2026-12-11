// Random number sources for winner selection (SPEC §6). Math.random is never used.

export interface Rng {
  /** Uniform integer in [0, maxExclusive). Throws RangeError unless maxExclusive is an integer in 1..2^32. */
  randomInt(maxExclusive: number): number
}

/** A source of uniform unsigned 32-bit integers (0 .. 2^32 - 1). */
export type Uint32Source = () => number

const TWO_POW_32 = 2 ** 32

function assertBound(n: number): void {
  if (!Number.isInteger(n) || n < 1 || n > TWO_POW_32) {
    throw new RangeError(`randomInt: maxExclusive must be an integer in 1..2^32, got ${n}`)
  }
}

/**
 * Builds an Rng from a uint32 source using rejection sampling:
 * limit = 2^32 - (2^32 mod n); redraw while x >= limit; return x mod n.
 * This removes modulo bias completely.
 */
export function createRngFromSource(next: Uint32Source): Rng {
  return {
    randomInt(n: number): number {
      assertBound(n)
      const limit = TWO_POW_32 - (TWO_POW_32 % n)
      let x = next()
      while (x >= limit) x = next()
      return x % n
    },
  }
}

function cryptoUint32(): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0] as number
}

/** Production RNG: crypto.getRandomValues + rejection sampling. */
export const cryptoRng: Rng = createRngFromSource(cryptoUint32)

/** mulberry32 uint32 generator. NOT cryptographically secure. */
function mulberry32(seed: number): Uint32Source {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return (t ^ (t >>> 14)) >>> 0
  }
}

/**
 * Deterministic RNG (mulberry32) for tests and demo data ONLY.
 * NOT cryptographically secure — never use it for a real draw.
 */
export function createSeededRng(seed: number): Rng {
  return createRngFromSource(mulberry32(seed))
}

/**
 * Picks k distinct elements using a partial Fisher–Yates shuffle on a copy.
 * The input is never mutated. Elements are distinct as long as the input is.
 */
export function pickDistinct<T>(items: readonly T[], k: number, rng: Rng): T[] {
  if (!Number.isInteger(k) || k < 0 || k > items.length) {
    throw new RangeError(`pickDistinct: k must be an integer in 0..${items.length}, got ${k}`)
  }
  const a = items.slice()
  for (let i = 0; i < k; i++) {
    const j = i + rng.randomInt(a.length - i)
    const tmp = a[i] as T
    a[i] = a[j] as T
    a[j] = tmp
  }
  return a.slice(0, k)
}
