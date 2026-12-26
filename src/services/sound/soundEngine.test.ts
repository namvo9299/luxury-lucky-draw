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
  const sources: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; loop?: boolean; buffer: unknown }> = []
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
    createBufferSource: () => {
      const s = { ...node(), buffer: null, start: vi.fn(), stop: vi.fn() }
      sources.push(s)
      return s
    },
    createBiquadFilter: () => ({ ...node(), type: 'lowpass', Q: param(), frequency: param() }),
    createDynamicsCompressor: () => ({ ...node(), threshold: param(), ratio: param() }),
    createBuffer: (_c: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    resume: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
  }
  return { ctx, oscillators, gains, sources }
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

  describe('music', () => {
    const track = () => ({ buffer: {} as AudioBuffer, loopStart: 1, loopEnd: 2 })
    function setup() {
      const { ctx, sources } = fakeContext()
      const engine = createSoundEngine({ createContext: () => ctx as unknown as AudioContext })
      engine.unlock()
      return { engine, sources }
    }

    it('repeats the track from start to stop', () => {
      const { engine, sources } = setup()
      const t = track()
      engine.setMusic(t)
      expect(sources).toHaveLength(0)
      engine.startMusic()
      expect(sources).toHaveLength(1)
      expect(sources[0]).toMatchObject({ buffer: t.buffer, loop: true, loopStart: 1, loopEnd: 2 })
      expect(sources[0]?.start).toHaveBeenCalledTimes(1)
      engine.stopMusic()
      expect(sources[0]?.stop).toHaveBeenCalledTimes(1)
      engine.stopMusic()
      expect(sources[0]?.stop).toHaveBeenCalledTimes(1)
    })

    it('lets a track that loads late join in, but not after the stop', () => {
      const { engine, sources } = setup()
      engine.startMusic()
      engine.setMusic(track())
      expect(sources).toHaveLength(1)
      engine.stopMusic()
      engine.setMusic(track())
      expect(sources).toHaveLength(1)
    })

    it('stops when the sound is turned off and stays off', () => {
      const { engine, sources } = setup()
      engine.setMusic(track())
      engine.startMusic()
      engine.setEnabled(false)
      expect(sources[0]?.stop).toHaveBeenCalled()
      engine.setEnabled(true)
      expect(sources).toHaveLength(1)
    })
  })

  it('getSoundEngine returns a singleton', () => {
    expect(getSoundEngine()).toBe(getSoundEngine())
  })
})
