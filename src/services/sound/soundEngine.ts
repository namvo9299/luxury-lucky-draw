// Web Audio sound engine (SPEC §3 services/sound). Sounds are synthesized; the music is a track from ./music.
//
// The AudioContext is created lazily inside `unlock()`, which callers invoke from a user
// gesture (draw click / key press) to satisfy browser autoplay rules. Every method is a
// safe no-op while locked, while disabled, or when Web Audio is unavailable (jsdom).
// Randomness here is purely decorative (tick pitch, sparkle timing); it never touches draws.
import type { MusicTrack } from './music'

export interface SoundEngine {
  /** Creates/resumes the AudioContext. Call from a user gesture. */
  unlock(): void
  /** Disabling also stops the roll and the music. */
  setEnabled(enabled: boolean): void
  /** Master volume 0..1. */
  setVolume(volume: number): void
  /** Soft rising swell when a draw starts. */
  playStart(): void
  /** Starts the roulette tick loop (rate set with setRollRate). */
  startRoll(): void
  /** Tick rate of the running roll, in ticks per second (0 = silent). */
  setRollRate(ticksPerSecond: number): void
  /** Stops the roll immediately, including ticks already scheduled. */
  stopRoll(): void
  /** The music startMusic() plays; undefined for none. */
  setMusic(track: MusicTrack | undefined): void
  /** Plays the music from its start, repeating until stopMusic(). A track set later joins in. */
  startMusic(): void
  /** Fades the music out. */
  stopMusic(): void
  /** Warm bell chord for a winner reveal. */
  playReveal(): void
  /** Gentle shimmering arpeggio after a confirmed result. */
  playCelebrate(): void
  /** Stops everything and closes the AudioContext. */
  dispose(): void
  /** True once an AudioContext exists. */
  readonly unlocked: boolean
}

type AudioContextCtor = new () => AudioContext

function audioContextCtor(): AudioContextCtor | undefined {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor }
  return w.AudioContext ?? w.webkitAudioContext
}

const MAX_TICK_RATE = 40
const LOOKAHEAD_S = 0.1
const SCHEDULER_MS = 25
const SILENT = 0.0001
const MUSIC_GAIN = 0.5

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0
}

export interface SoundEngineOptions {
  /** Overrides AudioContext creation (tests). Return undefined when unsupported. */
  createContext?: () => AudioContext | undefined
}

export function createSoundEngine(options: SoundEngineOptions = {}): SoundEngine {
  let ctx: AudioContext | undefined
  let master: GainNode | undefined
  let noise: AudioBuffer | undefined
  let enabled = true
  let volume = 0.7

  // roll state
  let rolling = false
  let rollRate = 0
  let nextTick = 0
  let rollBus: GainNode | undefined
  let schedulerId: ReturnType<typeof setInterval> | undefined

  // music state
  let track: MusicTrack | undefined
  let musicWanted = false
  let music: { source: AudioBufferSourceNode; gain: GainNode } | undefined

  const createContext =
    options.createContext ??
    (() => {
      const Ctor = audioContextCtor()
      return Ctor ? new Ctor() : undefined
    })

  /** Context ready to make sound now. */
  function live(): AudioContext | undefined {
    if (!ctx || !master || !enabled || ctx.state === 'closed') return undefined
    return ctx
  }

  function applyMasterGain(): void {
    if (!ctx || !master) return
    const target = enabled ? volume : 0
    try {
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.setTargetAtTime(target, ctx.currentTime, 0.02)
    } catch {
      master.gain.value = target
    }
  }

  function noiseBuffer(c: AudioContext): AudioBuffer {
    if (!noise) {
      const length = Math.floor(c.sampleRate * 2)
      noise = c.createBuffer(1, length, c.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
    }
    return noise
  }

  /** Sine/triangle tone with a fast attack and exponential decay. */
  function tone(
    c: AudioContext,
    dest: AudioNode,
    freq: number,
    at: number,
    peak: number,
    decay: number,
    type: OscillatorType = 'sine',
    detuneCents = 0,
    attack = 0.006,
  ): void {
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, at)
    if (detuneCents) osc.detune.setValueAtTime(detuneCents, at)
    gain.gain.setValueAtTime(SILENT, at)
    gain.gain.exponentialRampToValueAtTime(peak, at + attack)
    gain.gain.exponentialRampToValueAtTime(SILENT, at + attack + decay)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(at)
    osc.stop(at + attack + decay + 0.05)
  }

  function scheduleTick(c: AudioContext, at: number): void {
    if (!rollBus) return
    // Soft wooden/glass tick: triangle body + faint sine overtone, ~25 ms decay.
    const freq = 1200 + Math.random() * 600
    tone(c, rollBus, freq, at, 0.07, 0.025, 'triangle', 0, 0.002)
    tone(c, rollBus, freq * 2.76, at, 0.012, 0.018, 'sine', 0, 0.002)
  }

  function runScheduler(): void {
    const c = live()
    if (!c || !rolling) return
    if (rollRate <= 0) {
      nextTick = c.currentTime
      return
    }
    if (nextTick < c.currentTime) nextTick = c.currentTime
    const interval = 1 / rollRate
    while (nextTick < c.currentTime + LOOKAHEAD_S) {
      scheduleTick(c, nextTick)
      nextTick += interval
    }
  }

  function stopRoll(): void {
    rolling = false
    rollRate = 0
    if (schedulerId !== undefined) {
      clearInterval(schedulerId)
      schedulerId = undefined
    }
    if (rollBus && ctx) {
      // Silence ticks already scheduled within the lookahead window, right now.
      try {
        rollBus.gain.cancelScheduledValues(ctx.currentTime)
        rollBus.gain.setValueAtTime(0, ctx.currentTime)
      } catch {
        rollBus.gain.value = 0
      }
      const bus = rollBus
      setTimeout(() => {
        try {
          bus.disconnect()
        } catch {
          // already disconnected
        }
      }, 200)
    }
    rollBus = undefined
  }

  function playMusic(): void {
    const c = live()
    if (!c || !master || !track || !musicWanted || music) return
    const source = c.createBufferSource()
    source.buffer = track.buffer
    source.loop = true
    source.loopStart = track.loopStart ?? 0
    source.loopEnd = track.loopEnd ?? 0 // 0: the end of the buffer
    const gain = c.createGain()
    gain.gain.value = MUSIC_GAIN
    source.connect(gain)
    gain.connect(master)
    source.start()
    music = { source, gain }
  }

  function fadeMusic(): void {
    if (!music || !ctx) return
    const { source, gain } = music
    music = undefined
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12)
    source.stop(ctx.currentTime + 0.7)
  }

  function stopMusic(): void {
    musicWanted = false
    fadeMusic()
  }

  return {
    get unlocked() {
      return ctx !== undefined
    },

    unlock() {
      if (!ctx) {
        try {
          const c = createContext()
          if (!c) return
          const m = c.createGain()
          m.gain.value = enabled ? volume : 0
          // Gentle compression keeps overlapping chords from clipping.
          const comp = c.createDynamicsCompressor()
          comp.threshold.value = -14
          comp.ratio.value = 3
          m.connect(comp)
          comp.connect(c.destination)
          ctx = c
          master = m
        } catch {
          ctx = undefined
          master = undefined
          return
        }
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => undefined)
    },

    setEnabled(next) {
      enabled = next
      if (!next) {
        stopRoll()
        stopMusic()
      }
      applyMasterGain()
    },

    setVolume(next) {
      volume = clamp01(next)
      applyMasterGain()
    },

    playStart() {
      const c = live()
      if (!c || !master) return
      const t = c.currentTime + 0.01
      // Filtered-noise swell rising from 400 Hz to 2.4 kHz.
      const src = c.createBufferSource()
      src.buffer = noiseBuffer(c)
      const filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 0.8
      filter.frequency.setValueAtTime(400, t)
      filter.frequency.exponentialRampToValueAtTime(2400, t + 1.4)
      const g = c.createGain()
      g.gain.setValueAtTime(SILENT, t)
      g.gain.exponentialRampToValueAtTime(0.1, t + 1.1)
      g.gain.exponentialRampToValueAtTime(SILENT, t + 1.8)
      src.connect(filter)
      filter.connect(g)
      g.connect(master)
      src.start(t)
      src.stop(t + 1.9)
      // Low sine foundation (A2 + soft fifth).
      tone(c, master, 110, t, 0.16, 2.0, 'sine', 0, 0.5)
      tone(c, master, 164.81, t, 0.05, 1.6, 'sine', 0, 0.6)
    },

    startRoll() {
      const c = live()
      if (!c || !master) return
      stopRoll()
      rollBus = c.createGain()
      rollBus.gain.value = 1
      rollBus.connect(master)
      rolling = true
      nextTick = c.currentTime
      schedulerId = setInterval(runScheduler, SCHEDULER_MS)
    },

    setRollRate(ticksPerSecond) {
      const next = Number.isFinite(ticksPerSecond) ? Math.min(MAX_TICK_RATE, Math.max(0, ticksPerSecond)) : 0
      if (rollRate <= 0 && next > 0 && ctx) nextTick = ctx.currentTime
      rollRate = next
    },

    stopRoll,

    setMusic(next) {
      if (next === track) return
      fadeMusic()
      track = next
      playMusic()
    },

    startMusic() {
      fadeMusic()
      musicWanted = true
      playMusic()
    },

    stopMusic,

    playReveal() {
      const c = live()
      if (!c || !master) return
      const t = c.currentTime + 0.01
      // Warm A-major bell: each partial doubled with a slight detune for shimmer.
      const partials: Array<[number, number]> = [
        [220, 0.07],
        [440, 0.075],
        [554.37, 0.05],
        [659.25, 0.05],
        [880, 0.035],
        [1318.5, 0.014],
      ]
      for (const [freq, amp] of partials) {
        tone(c, master, freq, t, amp, 2.5, 'sine', -4, 0.008)
        tone(c, master, freq, t, amp * 0.7, 2.3, 'sine', 4, 0.008)
      }
    },

    playCelebrate() {
      const c = live()
      const m = master
      if (!c || !m) return
      const t = c.currentTime + 0.02
      const notes = [880, 1108.73, 1318.51, 1760, 2217.46, 2637.02]
      notes.forEach((freq, i) => {
        tone(c, m, freq, t + i * 0.075, 0.035, 0.9, 'sine', i % 2 === 0 ? -3 : 3, 0.01)
      })
      // Faint high noise sparkles.
      for (let i = 0; i < 6; i++) {
        const at = t + 0.1 + Math.random() * 0.7
        const src = c.createBufferSource()
        src.buffer = noiseBuffer(c)
        const hp = c.createBiquadFilter()
        hp.type = 'highpass'
        hp.frequency.value = 7000
        const g = c.createGain()
        g.gain.setValueAtTime(SILENT, at)
        g.gain.exponentialRampToValueAtTime(0.018, at + 0.004)
        g.gain.exponentialRampToValueAtTime(SILENT, at + 0.09)
        src.connect(hp)
        hp.connect(g)
        g.connect(m)
        src.start(at, Math.random())
        src.stop(at + 0.12)
      }
    },

    dispose() {
      stopRoll()
      stopMusic()
      const c = ctx
      ctx = undefined
      master = undefined
      noise = undefined
      if (c && c.state !== 'closed') c.close().catch(() => undefined)
    },
  }
}
