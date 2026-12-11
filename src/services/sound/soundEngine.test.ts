import { createSoundEngine } from './soundEngine'
import { getSoundEngine } from './index'

/** Minimal AudioContext stand-in recording created oscillators. */
function fakeContext() {
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  })
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn() })
  const oscillators: unknown[] = []
  const gains: Array<{ gain: ReturnType<typeof param> }> = []
  const ctx = {
    state: 'running' as AudioContextState,
    currentTime: 0,
    sampleRate: 8000,
    destination: node(),
    createGain: () => {
      const g = { ...node(), gain: param() }
      gains.push(g)
      return g
    },
    createOscillator: () => {
      const o = { ...node(), type: 'sine', frequency: param(), detune: param(), start: vi.fn(), stop: vi.fn() }
      oscillators.push(o)
      return o
    },
    createBufferSource: () => ({ ...node(), buffer: null, start: vi.fn(), stop: vi.fn() }),
    createBiquadFilter: () => ({ ...node(), type: 'lowpass', Q: param(), frequency: param() }),
    createDynamicsCompressor: () => ({ ...node(), threshold: param(), ratio: param() }),
    createBuffer: (_c: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    resume: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
  }
  return { ctx, oscillators, gains }
}

describe('soundEngine', () => {
  it('is a safe no-op in jsdom (no Web Audio)', () => {
    const engine = createSoundEngine()
    expect(() => {
      engine.unlock()
      engine.setEnabled(true)
      engine.setVolume(0.5)
      engine.playStart()
      engine.startRoll()
      engine.setRollRate(20)
      engine.stopRoll()
      engine.playReveal()
      engine.playCelebrate()
      engine.dispose()
    }).not.toThrow()
    expect(engine.unlocked).toBe(false)
  })

  it('does nothing before unlock', () => {
    const { ctx, oscillators } = fakeContext()
    const create = vi.fn(() => ctx as unknown as AudioContext)
    const engine = createSoundEngine({ createContext: create })
    engine.playReveal()
    engine.startRoll()
    expect(create).not.toHaveBeenCalled()
    expect(oscillators).toHaveLength(0)
  })

  it('creates the context once on unlock and plays when enabled', () => {
    const { ctx, oscillators } = fakeContext()
    const create = vi.fn(() => ctx as unknown as AudioContext)
    const engine = createSoundEngine({ createContext: create })
    engine.unlock()
    engine.unlock()
    expect(create).toHaveBeenCalledTimes(1)
    expect(engine.unlocked).toBe(true)
    engine.playReveal()
    expect(oscillators.length).toBeGreaterThan(0)

    const before = oscillators.length
    engine.setEnabled(false)
    engine.playCelebrate()
    engine.playStart()
    expect(oscillators).toHaveLength(before)
  })

  it('schedules roll ticks and silences them immediately on stopRoll', () => {
    vi.useFakeTimers()
    try {
      const { ctx, oscillators, gains } = fakeContext()
      const engine = createSoundEngine({ createContext: () => ctx as unknown as AudioContext })
      engine.unlock()
      engine.startRoll()
      const bus = gains[gains.length - 1]
      engine.setRollRate(30)
      vi.advanceTimersByTime(30)
      expect(oscillators.length).toBeGreaterThan(0)
      engine.stopRoll()
      expect(bus?.gain.setValueAtTime).toHaveBeenCalledWith(0, 0)
      const after = oscillators.length
      vi.advanceTimersByTime(500)
      expect(oscillators).toHaveLength(after)
    } finally {
      vi.useRealTimers()
    }
  })

  it('disabling sound stops a running roll', () => {
    vi.useFakeTimers()
    try {
      const { ctx, oscillators } = fakeContext()
      const engine = createSoundEngine({ createContext: () => ctx as unknown as AudioContext })
      engine.unlock()
      engine.startRoll()
      engine.setRollRate(20)
      engine.setEnabled(false)
      const n = oscillators.length
      engine.setEnabled(true)
      vi.advanceTimersByTime(500)
      expect(oscillators).toHaveLength(n)
    } finally {
      vi.useRealTimers()
    }
  })

  it('getSoundEngine returns a singleton', () => {
    expect(getSoundEngine()).toBe(getSoundEngine())
  })
})
