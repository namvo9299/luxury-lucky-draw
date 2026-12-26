// Pure sizes of the texts in the wheel's hub. The hub ranges from about 150×70 px (phone held
// sideways) to 900×440 px (projector), so everything is derived from its measured size.
import { splitBalanced, type MeasureText } from './wheelGeometry'

const HEADLINE_LINE_HEIGHT = 1.16

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

/** Font size at which `length` characters of body text fill the width (an estimate). */
function sizeForWidth(width: number, length: number): number {
  return width / (Math.max(1, length) * 0.57)
}

interface Area {
  width: number
  height: number
}

export interface Headline {
  lines: string[]
  /** Undefined while the hub is not measured. */
  fontSize: number | undefined
}

/** The text as large as it fits, on one line or on two balanced ones. */
export function fitHeadline(text: string, area: Area, maxSize: number, measure: MeasureText): Headline {
  const whole = text.trim().split(/\s+/).join(' ')
  const sizeOf = (lines: readonly string[]) => {
    const widest = Math.max(0.01, ...lines.map(measure))
    // 2% spare: rounding and hinting must never push a line over the edge.
    return Math.min(maxSize, (area.width * 0.98) / widest, area.height / (lines.length * HEADLINE_LINE_HEIGHT))
  }
  const two = splitBalanced(whole, measure, 2)
  if (area.width <= 0 || area.height <= 0) return { lines: two.length ? two : [whole], fontSize: undefined }
  const single = sizeOf([whole])
  const double = two.length === 2 ? sizeOf(two) : 0
  const lines = double > single * 1.12 ? two : [whole]
  return { lines, fontSize: Math.floor(Math.max(8, lines === two ? double : single) * 10) / 10 }
}

export function headlineStyle({ fontSize }: Headline): { fontSize: number | undefined; lineHeight: number } {
  return { fontSize, lineHeight: HEADLINE_LINE_HEIGHT }
}

export interface RevealLayout {
  headline: Area
  headlineMax: number
  metaSize: number
  statusSize: number
  progressSize: number
  metaLine: number
  statusLine: number
  gap: number
  /** Too narrow for the full "Winner confirmed" line. */
  short: boolean
  /** Lines at the bottom may be wider than the hub: the disc is wider there. */
  bottomWidth: number
}

/** Nothing is ever dropped here: the lines shrink to 12 px and the name takes what is left. */
export function revealLayout({ width, height }: Area, has: { meta: string; progress: boolean }): RevealLayout {
  const metaSize = clamp(Math.min(height * 0.08, sizeForWidth(width, has.meta.length)), 12, 30)
  // The full line is about 20 em wide.
  const statusSize = clamp(Math.min(height * 0.062, width / 20), 12, 24)
  const progressSize = clamp(height * 0.06, 12, 22)
  const gap = clamp((height - 80) * 0.05, 0, 18)
  // Very low hubs: tight lines, so the name keeps a readable size.
  const tight = height > 0 && height < 100
  const metaLine = tight ? 1.2 : 1.35
  const statusLine = tight ? 1.35 : 1.6
  const rows = 2 + (has.meta ? 1 : 0) + (has.progress ? 1 : 0)
  const used =
    statusSize * statusLine +
    (has.meta ? metaSize * metaLine : 0) +
    (has.progress ? progressSize * metaLine : 0) +
    gap * (rows - 1)
  return {
    headline: { width, height: Math.max(0, height - used) },
    headlineMax: height * 0.36,
    metaSize,
    statusSize,
    progressSize,
    metaLine,
    statusLine,
    gap,
    short: width > 0 && width < 260,
    bottomWidth: width < 300 ? width * 1.25 : width,
  }
}

export interface IdleLayout {
  headline: Area
  headlineMax: number
  imageHeight: number
  valueSize: number
  hintSize: number
  gap: number
  image: boolean
  value: boolean
  hint: boolean
}

/** Low hubs drop the hint first, then the image, then the value. */
export function idleLayout({ width, height }: Area, has: { image: boolean; value: string }): IdleLayout {
  const measured = height > 0
  const hint = !measured || height >= 110
  const image = has.image && (!measured || height >= 230)
  const value = has.value !== '' && (!measured || height >= 72)
  const valueSize = clamp(Math.min(height * 0.075, sizeForWidth(width, has.value.length)), 13, 30)
  const hintSize = clamp(Math.min(height * 0.05, width / 20), 12, 20)
  const imageHeight = height * 0.34
  const gap = clamp((height - 60) * 0.05, 2, 20)
  const rows = 1 + Number(hint) + Number(image) + Number(value)
  const used =
    (hint ? hintSize * 1.4 : 0) + (value ? valueSize * 1.4 : 0) + (image ? imageHeight : 0) + gap * (rows - 1)
  return {
    headline: { width, height: Math.max(0, height - used) },
    // The width cap keeps short prize names on one line in a tall, narrow hub.
    headlineMax: Math.min(height * (image ? 0.24 : 0.32), width * 0.16),
    imageHeight,
    valueSize,
    hintSize,
    gap,
    image,
    value,
    hint,
  }
}
