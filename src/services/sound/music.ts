// Music for the wheel: a synthesized built-in loop, or a file chosen by the operator.
// Both become an AudioBuffer up front (no user gesture needed), so a draw starts in time.

export interface MusicTrack {
  buffer: AudioBuffer
  /** Part that repeats, in seconds; the whole buffer when absent. */
  loopStart?: number
  loopEnd?: number
}

export const MAX_MUSIC_BYTES = 10 * 1024 * 1024
/** Longer than the longest spin; the rest of a decoded file would only cost memory. */
const KEEP_SECONDS = 40
const SAMPLE_RATE = 44100

function offlineContext(channels: number, seconds: number): OfflineAudioContext | undefined {
  if (typeof OfflineAudioContext === 'undefined') return undefined
  return new OfflineAudioContext(channels, Math.max(1, Math.ceil(seconds * SAMPLE_RATE)), SAMPLE_RATE)
}

/** Whether this browser can decode audio at all (false in jsdom). */
export function canDecodeMusic(): boolean {
  return typeof OfflineAudioContext !== 'undefined'
}

/** The start of an audio file, ready to play; undefined when the browser cannot decode it. */
export async function decodeMusic(file: Blob): Promise<MusicTrack | undefined> {
  const ctx = offlineContext(2, 0)
  if (!ctx) return undefined
  try {
    const full = await ctx.decodeAudioData(await file.arrayBuffer())
    if (full.length === 0) return undefined
    const length = Math.min(full.length, KEEP_SECONDS * full.sampleRate)
    if (length === full.length) return { buffer: full }
    const channels = Math.min(2, full.numberOfChannels)
    const buffer = ctx.createBuffer(channels, length, full.sampleRate)
    for (let i = 0; i < channels; i++) buffer.copyToChannel(full.getChannelData(i).subarray(0, length), i)
    return { buffer }
  } catch {
    return undefined
  }
}

// ------------------------------------------------------------------ built-in loop

const BPM = 126
const BEAT = 60 / BPM
const BAR = 4 * BEAT
/** Root of the bass and the chord above it, one per bar (Am F C G), as MIDI notes. */
const BARS: ReadonlyArray<{ bass: number; chord: readonly [number, number, number] }> = [
  { bass: 33, chord: [57, 60, 64] },
  { bass: 29, chord: [57, 60, 65] },
  { bass: 36, chord: [55, 60, 64] },
  { bass: 31, chord: [55, 59, 62] },
]
const LOOP = BARS.length * BAR

const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12)

function compose(ctx: OfflineAudioContext): void {
  const out = ctx.createDynamicsCompressor()
  out.threshold.value = -16
  out.ratio.value = 4
  out.connect(ctx.destination)

  const noise = ctx.createBuffer(1, SAMPLE_RATE, SAMPLE_RATE)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

  const envelope = (at: number, peak: number, decay: number, dest: AudioNode) => {
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(peak, at + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.004 + decay)
    g.connect(dest)
    return g
  }
  // One filter per instrument, not per note: hundreds of them take a phone seconds to render.
  const filter = (type: BiquadFilterType, freq: number) => {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.connect(out)
    return f
  }
  const snare = filter('bandpass', 1900)
  const hat = filter('highpass', 8000)
  const low = filter('lowpass', 420)
  const stab = filter('lowpass', 2400)
  const lead = filter('lowpass', 5000)
  const hit = (at: number, dest: AudioNode, peak: number, decay: number) => {
    const src = ctx.createBufferSource()
    src.buffer = noise
    src.connect(envelope(at, peak, decay, dest))
    src.start(at, (at * 0.37) % 0.5, decay + 0.05)
  }
  const note = (at: number, midi: number, type: OscillatorType, dest: AudioNode, peak: number, decay: number, detune = 0) => {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.value = hz(midi)
    osc.detune.value = detune
    osc.connect(envelope(at, peak, decay, dest))
    osc.start(at)
    osc.stop(at + decay + 0.05)
  }
  const kick = (at: number) => {
    const osc = ctx.createOscillator()
    osc.frequency.setValueAtTime(150, at)
    osc.frequency.exponentialRampToValueAtTime(46, at + 0.11)
    osc.connect(envelope(at, 0.8, 0.26, out))
    osc.start(at)
    osc.stop(at + 0.32)
  }

  // Twice: the second pass starts with the tails of the first, so repeating it has no seam.
  for (let bar = 0; bar < BARS.length * 2; bar++) {
    const { bass, chord } = BARS[bar % BARS.length] as (typeof BARS)[number]
    const start = bar * BAR
    for (let beat = 0; beat < 4; beat++) {
      const at = start + beat * BEAT
      kick(at)
      if (beat % 2 === 1) hit(at, snare, 0.5, 0.15)
      hit(at + BEAT / 2, hat, 0.2, 0.06)
      for (const step of [0.25, 0.5, 0.75]) note(at + step * BEAT, bass + (step === 0.75 ? 12 : 0), 'sawtooth', low, 0.36, 0.12)
    }
    for (const step of [0, 0.75, 1.5, 2.5, 3.25]) {
      for (const n of chord) {
        note(start + step * BEAT, n + 12, 'sawtooth', stab, 0.06, 0.2, -7)
        note(start + step * BEAT, n + 12, 'sawtooth', stab, 0.06, 0.2, 7)
      }
    }
    for (let i = 0; i < 16; i++) {
      const n = chord[[0, 1, 2, 1][i % 4] as 0 | 1 | 2]
      note(start + (i * BEAT) / 4, n + (i % 8 < 4 ? 24 : 12), 'triangle', lead, 0.11, 0.11)
    }
  }
}

let builtIn: Promise<MusicTrack | undefined> | undefined

/** The built-in loop, rendered once; undefined when Web Audio is unavailable. */
export function loadBuiltInMusic(): Promise<MusicTrack | undefined> {
  builtIn ??= (async () => {
    const ctx = offlineContext(1, 2 * LOOP)
    if (!ctx) return undefined
    try {
      compose(ctx)
      return { buffer: await ctx.startRendering(), loopStart: LOOP, loopEnd: 2 * LOOP }
    } catch {
      return undefined
    }
  })()
  return builtIn
}
