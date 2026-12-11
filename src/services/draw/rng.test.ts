import { createScriptedSource, createSeededRng } from '@/tests/rng'
import { createRngFromSource, cryptoRng, pickDistinct } from './rng'

const TWO_32 = 2 ** 32

describe('rejection sampling', () => {
  it('rejects values >= limit and returns x % n of the first accepted value', () => {
    // n = 3: 2^32 % 3 = 1, so limit = 2^32 - 1 and 2^32 - 1 must be rejected.
    const src = createScriptedSource([TWO_32 - 1, TWO_32 - 1, 10])
    const rng = createRngFromSource(src)
    expect(rng.randomInt(3)).toBe(10 % 3)
    expect(src.consumed()).toBe(3)
  })

  it('accepts the largest value below the limit', () => {
    // n = 10: 2^32 % 10 = 6, limit = 2^32 - 6. limit-1 accepted, limit rejected.
    const limit = TWO_32 - 6
    const src = createScriptedSource([limit, limit + 5, limit - 1])
    const rng = createRngFromSource(src)
    expect(rng.randomInt(10)).toBe((limit - 1) % 10)
    expect(src.consumed()).toBe(3)
  })

  it('n = 1 always returns 0 and n = 2^32 accepts every value', () => {
    const rng = createRngFromSource(createScriptedSource([TWO_32 - 1, 123]))
    expect(rng.randomInt(1)).toBe(0)
    expect(rng.randomInt(TWO_32)).toBe(123)
  })

  it.each([0, -1, 1.5, NaN, Infinity, TWO_32 + 1])('throws RangeError for n = %s', (n) => {
    expect(() => cryptoRng.randomInt(n)).toThrow(RangeError)
    expect(() => createSeededRng(1).randomInt(n)).toThrow(RangeError)
  })
})

describe('cryptoRng', () => {
  it('stays in range', () => {
    for (let i = 0; i < 1000; i++) {
      const x = cryptoRng.randomInt(5)
      expect(Number.isInteger(x) && x >= 0 && x < 5).toBe(true)
    }
  })

  it('is roughly uniform (n = 7, 70k draws, each bucket within ±5%)', () => {
    const n = 7
    const draws = 70_000
    const buckets = new Array<number>(n).fill(0)
    for (let i = 0; i < draws; i++) buckets[cryptoRng.randomInt(n)]!++
    const expected = draws / n
    for (const b of buckets) {
      expect(b).toBeGreaterThan(expected * 0.95)
      expect(b).toBeLessThan(expected * 1.05)
    }
  })
})

describe('createSeededRng', () => {
  it('is deterministic per seed', () => {
    const a = createSeededRng(42)
    const b = createSeededRng(42)
    const c = createSeededRng(43)
    const seqA = Array.from({ length: 20 }, () => a.randomInt(1000))
    const seqB = Array.from({ length: 20 }, () => b.randomInt(1000))
    const seqC = Array.from({ length: 20 }, () => c.randomInt(1000))
    expect(seqA).toEqual(seqB)
    expect(seqA).not.toEqual(seqC)
  })
})

describe('pickDistinct', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

  it('returns k distinct members and does not mutate the input', () => {
    const input = Object.freeze([...ids])
    for (let seed = 0; seed < 200; seed++) {
      const k = seed % (ids.length + 1)
      const out = pickDistinct(input, k, createSeededRng(seed))
      expect(out).toHaveLength(k)
      expect(new Set(out).size).toBe(k)
      for (const x of out) expect(ids).toContain(x)
    }
    expect(input).toEqual(ids)
  })

  it('k = 0 returns [] without consuming randomness', () => {
    const rng = { randomInt: vi.fn(() => 0) }
    expect(pickDistinct(ids, 0, rng)).toEqual([])
    expect(rng.randomInt).not.toHaveBeenCalled()
  })

  it('k = len returns a permutation', () => {
    const out = pickDistinct(ids, ids.length, createSeededRng(7))
    expect([...out].sort()).toEqual(ids)
  })

  it('throws when k > len or k is invalid', () => {
    const rng = createSeededRng(1)
    expect(() => pickDistinct(ids, ids.length + 1, rng)).toThrow(RangeError)
    expect(() => pickDistinct(ids, -1, rng)).toThrow(RangeError)
    expect(() => pickDistinct(ids, 1.5, rng)).toThrow(RangeError)
  })

  it('uses partial Fisher–Yates: randomInt(len - i) offsets from i', () => {
    const calls: number[] = []
    const rng = {
      randomInt: (n: number) => {
        calls.push(n)
        return n - 1 // always pick the last remaining slot
      },
    }
    // i=0: swap a<->d → [d,b,c,a]; i=1: j=1+2=3, swap b<->a → [d,a,c,b]
    expect(pickDistinct(['a', 'b', 'c', 'd'], 2, rng)).toEqual(['d', 'a'])
    expect(calls).toEqual([4, 3])
  })

  it('every element can be picked first (seeded smoke test)', () => {
    const firsts = new Set<string>()
    const rng = createSeededRng(99)
    for (let i = 0; i < 500; i++) firsts.add(pickDistinct(ids, 1, rng)[0]!)
    expect(firsts.size).toBe(ids.length)
  })
})
