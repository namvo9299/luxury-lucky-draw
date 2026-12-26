// Pure model of the half wheel: layout, slot geometry, names of the slots, label fitting.
// Positions are measured in slots: at position `pos` the point of slot `k` seen under the pointer
// (12 o'clock) is its centre when k === pos. The wheel only ever moves forward. Decorative only:
// the winner is decided and saved before anything here runs.

/** Angle between two slots. 26° leaves room for a two-line name and shows about 7 slots. */
export const SLOT_PITCH_DEG = 26

/** Slots that carry a name: floor(pos) - BEHIND … floor(pos) + AHEAD. Everything beyond is below the horizon. */
const BEHIND = 3
const AHEAD = 4

/** DOM elements needed, whatever the number of participants. A multiple of the 4 tones, so an element never changes colour. */
export const SLOT_POOL_SIZE = BEHIND + AHEAD + 1

/** A landing slot is at least this far ahead, so it is still out of sight when it gets the winner's name. */
export const LANDING_LEAD = 6

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

export function slotAngle(slot: number, pos: number): number {
  return (slot - pos) * SLOT_PITCH_DEG
}

/** True when any part of the slot is above the wheel's centre line. Below it the band never shows, also in a lifted wheel. */
export function isSlotVisible(slot: number, pos: number): boolean {
  return Math.abs(slotAngle(slot, pos)) < 90 + SLOT_PITCH_DEG / 2
}

/** First and last slot with a DOM element at `pos` (always SLOT_POOL_SIZE of them). */
export function slotWindow(pos: number): { first: number; last: number } {
  const base = Math.floor(pos)
  return { first: base - BEHIND, last: base + AHEAD }
}

/** The slot a spin of `steps` name changes ends on. */
export function spinTarget(pos: number, steps: number): number {
  return Math.ceil(pos) + Math.max(LANDING_LEAD, Math.round(steps))
}

export const easeOutCubic = (u: number): number => 1 - (1 - u) ** 3
export const easeInOutQuad = (u: number): number => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2)

/** Longest slowing-down phase: over a longer time the last names would crawl by. */
const MAX_BRAKE_MS = 6000

/** Milliseconds at full speed that cover the distance of a spin (slowing down covers a third). */
export function spinUnits(durationMs: number): number {
  const brake = Math.min(durationMs, MAX_BRAKE_MS)
  return durationMs - brake + brake / 3
}

/**
 * Share of the distance covered at time `u` (0..1): full speed first, then an ease-out cubic
 * that starts at that same speed. Up to MAX_BRAKE_MS it is the ease-out alone.
 */
export function spinProgress(u: number, durationMs: number): number {
  const brake = Math.min(durationMs, MAX_BRAKE_MS)
  const cruise = durationMs - brake
  const t = u * durationMs
  const covered = t <= cruise ? t : cruise + (brake / 3) * easeOutCubic((t - cruise) / brake)
  return covered / spinUnits(durationMs)
}

/** Slots per second of a spin over `distance` slots (the derivative of the position). */
export function spinRate(distance: number, u: number, durationMs: number): number {
  if (u >= 1) return 0
  const brake = Math.min(durationMs, MAX_BRAKE_MS)
  const left = Math.min(1, ((1 - u) * durationMs) / brake)
  return (distance * left ** 2) / (spinUnits(durationMs) / 1000)
}

// ------------------------------------------------------------------ names

export interface Landing {
  slot: number
  name: string
}

/**
 * Gives every slot in the window a name when it comes in and keeps it until it leaves.
 * Only the slots in the window are stored, so the pool can have any size.
 */
export class SlotNames {
  private pool: readonly string[] = []
  private cursor = 0
  private readonly slots = new Map<number, string>()
  private target: Landing | null = null

  get landing(): Landing | null {
    return this.target
  }

  /** New filler names. Named slots keep their name; blank ones are filled at the next update. */
  setPool(names: readonly string[]): void {
    this.pool = names
  }

  /** The slot that shows the winner. Must not be in sight (or call `clear` first). */
  land(landing: Landing | null): void {
    this.target = landing
    if (landing && this.slots.has(landing.slot)) this.slots.set(landing.slot, landing.name)
  }

  /** Forgets all names, for a wheel that is not on screen yet or fades to its new names. */
  clear(): void {
    this.slots.clear()
  }

  update(pos: number): void {
    const { first, last } = slotWindow(pos)
    for (const k of this.slots.keys()) if (k < first || k > last) this.slots.delete(k)
    for (let k = first; k <= last; k++) if (!this.slots.get(k)) this.slots.set(k, this.pick(k))
  }

  nameAt(slot: number): string {
    return this.slots.get(slot) ?? ''
  }

  private pick(slot: number): string {
    const { target, pool } = this
    if (target?.slot === slot) return target.name
    if (pool.length === 0) return ''
    const distance = target ? Math.abs(slot - target.slot) : Infinity
    const isWinner = (name: string) => name === target?.name
    const isRepeat = (name: string) => name === this.slots.get(slot - 1) || name === this.slots.get(slot + 1)
    // Best first: no repeats and no second copy of the winner in sight of it. Small pools relax this,
    // but the direct neighbours of the winner differ from it whenever any other name exists.
    return (
      this.take((n) => !isRepeat(n) && !(distance <= AHEAD && isWinner(n))) ??
      this.take((n) => !(distance <= 1 && isWinner(n)) && (distance <= 1 || !isRepeat(n))) ??
      this.take(() => true) ??
      ''
    )
  }

  /** Next name from the pool that passes, going round once at most. */
  private take(ok: (name: string) => boolean): string | undefined {
    const n = this.pool.length
    for (let i = 0; i < n; i++) {
      const at = (this.cursor + i) % n
      const name = this.pool[at] as string
      if (!ok(name)) continue
      this.cursor = (at + 1) % n
      return name
    }
    return undefined
  }
}

// ------------------------------------------------------------------ layout

export interface HubArea {
  width: number
  height: number
  /** Distance of the area from the bottom edge of the box. */
  bottom: number
}

/** All lengths in CSS px of the wheel's own box. The centre is (centerX, centerY). */
export interface WheelLayout {
  width: number
  height: number
  centerX: number
  /** The bottom edge, or above it in a box that is taller than the wheel needs. */
  centerY: number
  /** Free height above the pointer (also when the winning segment pushes it up). */
  above: number
  /** Radius of the outer ring line. */
  radius: number
  ringWidth: number
  dotRadius: number
  /** Name segments run from bandInner to bandOuter. */
  bandOuter: number
  bandInner: number
  /** Baseline radius of the two label lines, and of a label with a single line. */
  baseline1: number
  baseline2: number
  baselineSingle: number
  fontSize1: number
  fontSize2: number
  minFontSize: number
  /** Room for a label along the arc, at each baseline. */
  labelWidth1: number
  labelWidth2: number
  labelWidthSingle: number
  pointerHeight: number
  /** Distance from the centre to the tip of the pointer. */
  pointerTip: number
  /** How far the winning segment moves outwards. */
  pop: number
  hub: HubArea
}

/** Surface-coloured gap between two segments. */
export const SEGMENT_GAP = 2

const MIN_FONT_SIZE = 12
const SLOT_PITCH_RAD = (SLOT_PITCH_DEG * Math.PI) / 180

/**
 * Radius as a share of the width: a full half circle in landscape boxes, wider than the box
 * (cropped at the sides) in portrait ones, with a smooth change in between.
 */
function widthFactor(aspect: number): number {
  return 0.8 - 0.32 * clamp((aspect - 1.15) / 0.55, 0, 1)
}

/** Share of the unused height that goes below the centre: more room in the hub, less above the wheel. */
const LIFT_SHARE = 0.62

/**
 * Works for any size; an unmeasured (zero) box gets a small valid layout. A tall box lifts the
 * wheel, but leaves `minAbove` free above it where that much is free.
 */
export function wheelLayout(boxWidth: number, boxHeight: number, minAbove = 0): WheelLayout {
  const width = Math.max(1, boxWidth)
  const height = Math.max(1, boxHeight)
  const byWidth = width * widthFactor(width / height)

  // Trim around the band, sized from an upper bound of the radius.
  const bound = Math.min(height, byWidth)
  const pointerHeight = clamp(bound * 0.07, 16, 42)
  const ringWidth = clamp(bound * 0.006, 2, 4)
  const dotRadius = clamp(bound * 0.009, 2.5, 5.5)
  const rim = dotRadius + 3
  // The winning segment just covers the ring line.
  const pop = rim + ringWidth / 2 + 1
  const tipDepthOf = (band: number) => band * 0.12
  const thicknessOf = (r: number) => Math.max(46, r * 0.175)
  // Pointer above the ring, plus its outline and the pop on landing.
  const headroom = pointerHeight - rim - tipDepthOf(46) + pop + 3

  const radius = Math.max(60, Math.min(height - headroom, byWidth))
  const band = Math.min(thicknessOf(radius), radius * 0.6)
  const bandOuter = radius - rim
  const bandInner = bandOuter - band

  const fontSize1 = Math.max(MIN_FONT_SIZE, band * 0.23)
  const fontSize2 = Math.max(MIN_FONT_SIZE + 2, band * 0.31)
  // Line boxes for Vietnamese: stacked marks above, dots below.
  const top = band * 0.12 + (band * 0.88 - (1.05 * fontSize1 + 1.24 * fontSize2)) / 2
  const baseline1 = bandOuter - top - 0.8 * fontSize1
  const baseline2 = baseline1 - 0.25 * fontSize1 - 0.99 * fontSize2
  const baselineSingle = bandOuter - band * 0.54 - 0.34 * fontSize2
  const labelPad = Math.max(5, band * 0.08)
  const labelWidth = (r: number) => Math.max(0, r * SLOT_PITCH_RAD - SEGMENT_GAP - 2 * labelPad)

  // Largest upright rectangle standing on the bottom of the hub disc; narrower boxes get a taller one.
  const hubRadius = Math.max(0, bandInner - Math.max(6, radius * 0.02))
  const bottom = clamp(height * 0.02, 4, 16)
  const hubWidth = Math.min(hubRadius * Math.SQRT2, Math.max(0, width - 2 * clamp(width * 0.03, 10, 32)))
  const hubTop = Math.min(Math.sqrt(Math.max(0, hubRadius ** 2 - (hubWidth / 2) ** 2)), height)

  // Lift only while the hub is wider than the box all the way down to the bottom edge: the band and
  // the ring must never curve back in at the sides. That leaves wheels that fit the box where they are.
  const unused = Math.max(0, height - headroom - radius)
  const maxLift = Math.sqrt(Math.max(0, hubRadius ** 2 - (width / 2) ** 2))
  // Fades out towards landscape boxes, so resizing never jumps.
  const portrait = clamp((1.15 - width / height) / 0.1, 0, 1)
  const pointerTip = bandOuter - tipDepthOf(band)
  const above = height - pointerTip - pointerHeight - pop
  const lift = Math.min(unused * LIFT_SHARE * portrait, maxLift, Math.max(0, above - minAbove))

  return {
    width,
    height,
    centerX: width / 2,
    centerY: height - lift,
    above: Math.max(0, above - lift),
    radius,
    ringWidth,
    dotRadius,
    bandOuter,
    bandInner,
    baseline1,
    baseline2,
    baselineSingle,
    fontSize1,
    fontSize2,
    minFontSize: MIN_FONT_SIZE,
    labelWidth1: labelWidth(baseline1),
    labelWidth2: labelWidth(baseline2),
    labelWidthSingle: labelWidth(baselineSingle),
    pointerHeight,
    pointerTip,
    pop,
    hub: { width: hubWidth, height: Math.max(0, hubTop + lift - bottom), bottom },
  }
}

/**
 * Segment outline around 12 o'clock, with the wheel centre at (cx, cy). The sides keep a constant
 * distance to the neighbour (SEGMENT_GAP) instead of a constant angle.
 */
export function segmentPath(cx: number, cy: number, inner: number, outer: number): string {
  const at = (r: number, side: 1 | -1) => {
    const a = side * (SLOT_PITCH_RAD / 2 - SEGMENT_GAP / 2 / r)
    return `${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`
  }
  const o = outer.toFixed(2)
  const i = inner.toFixed(2)
  return `M${at(inner, -1)}L${at(outer, -1)}A${o} ${o} 0 0 1 ${at(outer, 1)}L${at(inner, 1)}A${i} ${i} 0 0 0 ${at(inner, -1)}Z`
}

/** Clockwise arc through 12 o'clock for a line of text, a little longer than a slot. */
export function labelArc(cx: number, cy: number, r: number): string {
  const x = r * Math.sin(SLOT_PITCH_RAD)
  const y = (cy - r * Math.cos(SLOT_PITCH_RAD)).toFixed(2)
  return `M${(cx - x).toFixed(2)} ${y}A${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${(cx + x).toFixed(2)} ${y}`
}

// ------------------------------------------------------------------ text

/** Width of `text` at font size 1. */
export type MeasureText = (text: string) => number

function words(name: string): string[] {
  return name.normalize('NFC').trim().split(/\s+/).filter(Boolean)
}

/** Line 2 holds the last `tail` words (the given name), line 1 the rest (empty for short names). */
export function splitLabel(name: string, tail = 2): [string, string] {
  const w = words(name)
  return [w.slice(0, -tail).join(' '), w.slice(-tail).join(' ')]
}

export interface FittedText {
  text: string
  fontSize: number
}

/** Shrinks the text down to `minSize`, then shortens it with an ellipsis. */
export function fitText(text: string, maxWidth: number, size: number, minSize: number, measure: MeasureText): FittedText {
  const full = measure(text)
  if (full * size <= maxWidth) return { text, fontSize: size }
  if (full * minSize <= maxWidth) return { text, fontSize: Math.max(minSize, Math.floor((maxWidth / full) * 10) / 10) }
  const chars = Array.from(text)
  // Longest prefix that fits.
  let lo = 0
  let hi = chars.length - 1
  const cut = (n: number) => `${chars.slice(0, n).join('').trimEnd()}…`
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (measure(cut(mid)) * minSize <= maxWidth) lo = mid
    else hi = mid - 1
  }
  return { text: lo > 0 ? cut(lo) : '', fontSize: minSize }
}

export interface SlotLabel {
  /** Empty for a name on a single line. */
  line1: FittedText
  line2: FittedText
}

/** The label of a segment. Where the last two words are too wide, line 2 keeps the last one whole. */
export function fitLabel(name: string, l: WheelLayout, measure1: MeasureText, measure2: MeasureText): SlotLabel {
  const width2 = (top: string) => (top ? l.labelWidth2 : l.labelWidthSingle)
  let [top, bottom] = splitLabel(name)
  if (measure2(bottom) * l.minFontSize > width2(top)) [top, bottom] = splitLabel(name, 1)
  return {
    line1: fitText(top, l.labelWidth1, l.fontSize1, l.minFontSize, measure1),
    line2: fitText(bottom, width2(top), l.fontSize2, l.minFontSize, measure2),
  }
}

/** Names of three (`minWords`) or more words in two lines of similar width; shorter ones stay on one line. */
export function splitBalanced(name: string, measure: MeasureText, minWords = 3): string[] {
  const w = words(name)
  if (w.length < minWords) return w.length === 0 ? [] : [w.join(' ')]
  let best: string[] = []
  let bestWidth = Infinity
  for (let i = 1; i < w.length; i++) {
    const lines = [w.slice(0, i).join(' '), w.slice(i).join(' ')]
    const widest = Math.max(...lines.map(measure))
    // On a tie prefer the longer second line: it holds the given name.
    if (widest < bestWidth) {
      best = lines
      bestWidth = widest
    }
  }
  return best
}

export const HUB_LINE_HEIGHT = 1.16
/** The sizing sample is capped: a longer list changes nothing visible. */
const HUB_SAMPLE = 120

function hubFit(lines: readonly string[], area: { width: number }, measure: MeasureText): number {
  const widest = Math.max(0, ...lines.map(measure))
  return widest > 0 ? area.width / widest : Infinity
}

/**
 * One font size for the running name in the hub, so it does not pump while names fly by:
 * nearly all names fit at this size, the few longest are shrunk by `fitHubName`.
 */
export function hubFontSize(names: readonly string[], area: { width: number; height: number }, measure: MeasureText): number {
  const max = (area.height * 0.86) / (2 * HUB_LINE_HEIGHT)
  const sizes = names
    .slice(0, HUB_SAMPLE)
    .map((n) => hubFit(splitBalanced(n, measure), area, measure))
    .sort((a, b) => a - b)
  return Math.min(max, sizes[Math.floor(sizes.length * 0.1)] ?? max)
}

export interface HubName {
  lines: string[]
  fontSize: number
}

/**
 * One line when the name fits at the common size, else two; a single endless word is shortened
 * rather than made unreadable.
 */
export function fitHubName(name: string, area: { width: number }, common: number, measure: MeasureText): HubName {
  const whole = words(name).join(' ')
  if (measure(whole) * common <= area.width) return { lines: whole ? [whole] : [], fontSize: common }
  const lines = splitBalanced(name, measure)
  const fontSize = Math.min(common, hubFit(lines, area, measure))
  const min = Math.min(common, 16)
  if (fontSize >= min) return { lines, fontSize }
  return { lines: lines.map((l) => fitText(l, area.width, min, min, measure).text), fontSize: min }
}
