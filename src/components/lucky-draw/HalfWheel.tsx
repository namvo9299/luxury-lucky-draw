import { useId, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useT } from '@/i18n'
import { cn } from '@/utils/cn'
import { createMeasure, useBoxSize, useFontLoads } from './measure'
import { rouletteSteps } from './rouletteReel'
import {
  easeInOutQuad,
  easeOutCubic,
  fitHubName,
  fitLabel,
  HUB_LINE_HEIGHT,
  hubFontSize,
  labelArc,
  LANDING_LEAD,
  mod,
  segmentPath,
  SLOT_PITCH_DEG,
  SLOT_POOL_SIZE,
  slotAngle,
  SlotNames,
  slotWindow,
  spinProgress,
  spinRate,
  spinTarget,
  wheelLayout,
  type MeasureText,
  type WheelLayout,
} from './wheelGeometry'

export type HalfWheelMode = 'idle' | 'spinning' | 'landed'

export interface HalfWheelProps {
  mode: HalfWheelMode
  /** Decorative filler names (shuffled sample of the pool). Keep the array stable between renders. */
  names: readonly string[]
  /** The committed winner: a spin lands on it exactly. Needed for `spinning` and `landed`. */
  winnerName?: string
  /** A change while spinning starts a new spin. */
  spinKey: number
  durationMs: number
  reducedMotion?: boolean
  /** Slots per second passing the pointer during a spin; 0 when it ends or is cut short. */
  onRate?: (slotsPerSecond: number) => void
  /**
   * Shown in the hub when not spinning. The hub is a size container: size content with cqw/cqh
   * (100cqw × 100cqh is the area that stays inside the disc and the box).
   */
  children?: ReactNode
  /** Height to keep free above the wheel in a tall box (default: the wheel moves up into most of it). */
  minAbove?: number
  className?: string
}

const DRIFT_SLOTS_PER_S = 0.25
/** From one winner of a batch to the next. */
const NEXT_WINNER_MS = 600
/** Longest and shortest run-out when the spin is skipped or the last frames were late. */
const SKIP_MS = 450
const CATCH_UP_MS = 120
/** Under this distance (slots) a catch-up is not visible. */
const SNAP_SLOTS = 0.002
const SETTLE_TRANSITION = 'transform 260ms cubic-bezier(0.2, 0.9, 0.3, 1), opacity 260ms ease-out'
const DIMMED_OPACITY = '0.5'

const TONES = [
  { fill: 'fill-primary', text: 'fill-on-primary' },
  { fill: 'fill-sun', text: 'fill-on-sun' },
  { fill: 'fill-aqua', text: 'fill-on-aqua' },
  { fill: 'fill-coral', text: 'fill-on-coral' },
] as const

const SLOT_KEYS = Array.from({ length: SLOT_POOL_SIZE }, (_, i) => i)

function measureFor(el: Element): MeasureText {
  const { fontWeight, fontFamily } = getComputedStyle(el)
  return createMeasure(fontWeight, fontFamily)
}

interface SlotElements {
  root: HTMLElement
  /** Segment and label: dims and pops as one. */
  face: SVGElement
  labels: SVGElement
  line1: SVGElement
  line2: SVGElement
}

/**
 * Moves the wheel by writing transforms and texts straight to the DOM, so nothing renders in
 * React per frame. It keeps the position between modes; every mode starts from where the wheel is.
 */
class WheelController {
  private readonly names = new SlotNames()
  private readonly slots: SlotElements[]
  private readonly pointer: HTMLElement
  private filler: readonly string[] = []
  private layout: WheelLayout | null = null
  private pos = 0
  /** False until the wheel has been shown once: the first state appears without motion. */
  private placed = false
  private settled = false
  private staticIdle = false
  /** Slot and name each element shows, to skip unchanged labels. */
  private readonly shown: Array<{ slot: number; name: string } | undefined> = []
  private hubName = ''
  private hubSize = 0
  private measure1: MeasureText = () => 0
  private measure2: MeasureText = () => 0

  private raf = 0
  private motion: 'none' | 'drift' | 'spin' | 'glide' = 'none'
  private spinEndsAt = 0
  private onStop: (() => void) | null = null

  constructor(
    private readonly root: HTMLElement,
    private readonly arcIds: { two: string; single: string },
    private readonly onRate: (slotsPerSecond: number) => void,
  ) {
    const find = <T extends Element>(el: Element, part: string) => el.querySelector(`[data-part="${part}"]`) as T
    this.pointer = find(root, 'pointer')
    this.slots = Array.from(root.querySelectorAll<HTMLElement>('[data-part="slot"]'), (el) => ({
      root: el,
      face: find(el, 'face'),
      labels: find(el, 'labels'),
      line1: find(el, 'line1'),
      line2: find(el, 'line2'),
    }))
  }

  setNames(names: readonly string[]): void {
    this.filler = names
    this.names.setPool(names)
    if (!this.placed) return
    // A static wheel never brings in new slots, so it takes the new names at once.
    // Without any names the old ones would be wrong; after a landing they stay with the winner.
    if (this.staticIdle || (names.length === 0 && this.motion === 'drift')) this.names.clear()
    this.paint()
  }

  /** Also called when fonts finish loading: labels are measured again. */
  setLayout(layout: WheelLayout): void {
    this.layout = layout
    const first = this.slots[0]
    if (first) {
      this.measure1 = measureFor(first.line1)
      this.measure2 = measureFor(first.line2)
    }
    this.shown.length = 0
    this.hubName = ''
    this.sizeHub()
    if (this.placed) this.paint()
    if (this.settled) this.settle(false)
  }

  idle(reduced: boolean): void {
    this.stop()
    this.names.land(null)
    if (this.filler.length === 0) this.names.clear()
    this.unsettle()
    this.staticIdle = reduced
    this.show(reduced ? Math.round(this.pos) : this.pos)
    if (reduced) return

    let last = 0
    const drift = () => {
      last = performance.now()
      this.run('drift', (now) => {
        // A late frame must not jump.
        const dt = Math.min(100, Math.max(0, now - last))
        last = now
        this.show(this.pos + (dt / 1000) * DRIFT_SLOTS_PER_S)
        return true
      })
    }
    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(this.raf)
      else drift()
    }
    document.addEventListener('visibilitychange', onVisibility)
    this.onStop = () => document.removeEventListener('visibilitychange', onVisibility)
    if (!document.hidden) drift()
  }

  spin(winner: string, durationMs: number, reduced: boolean): void {
    this.stop()
    this.unsettle()
    this.staticIdle = false
    this.sizeHub(winner)
    if (reduced) {
      this.names.land(null)
      this.show(Math.round(this.pos))
      return
    }
    const from = this.pos
    const target = spinTarget(from, rouletteSteps(durationMs))
    this.names.land({ slot: target, name: winner })
    this.show(from)
    const ms = Math.max(1, durationMs)
    const start = performance.now()
    this.spinEndsAt = start + ms
    this.onStop = () => this.onRate(0)
    this.run('spin', (now) => {
      const u = Math.min(1, Math.max(0, (now - start) / ms))
      this.show(u < 1 ? from + spinProgress(u, ms) * (target - from) : target)
      this.onRate(spinRate(target - from, u, ms))
      return u < 1
    })
  }

  land(winner: string | undefined, reduced: boolean): void {
    const motion = this.motion
    this.stop()
    this.staticIdle = false
    if (winner === undefined) {
      this.show(this.pos)
      return
    }
    const current = this.names.landing

    if (!this.placed || reduced) {
      const appear = !this.placed
      if (appear || current?.name !== winner || current.slot !== this.pos) {
        const slot = Math.round(this.pos)
        this.names.clear()
        this.names.land({ slot, name: winner })
        this.show(slot)
        if (!appear) this.fadeLabels()
      }
      this.settle(!appear)
      return
    }

    const from = this.pos
    let target = current?.slot ?? 0
    // Run out to the slot that already carries the name when it is near, else to a fresh one ahead,
    // so nothing in sight is ever renamed.
    if (current?.name !== winner || target < from || target - from > LANDING_LEAD + 1) {
      target = Math.ceil(from) + LANDING_LEAD
      this.names.land({ slot: target, name: winner })
    }
    if (target - from < SNAP_SLOTS) {
      this.show(target)
      this.settle(true)
      return
    }
    this.unsettle()
    const start = performance.now()
    const moving = motion === 'spin' || motion === 'glide'
    const ms =
      motion === 'spin'
        ? Math.min(SKIP_MS, Math.max(CATCH_UP_MS, this.spinEndsAt - start))
        : moving
          ? SKIP_MS
          : NEXT_WINNER_MS
    const ease = moving ? easeOutCubic : easeInOutQuad
    this.run('glide', (now) => {
      const u = Math.min(1, Math.max(0, (now - start) / ms))
      this.show(u < 1 ? from + ease(u) * (target - from) : target)
      if (u >= 1) this.settle(true)
      return u < 1
    })
  }

  /** Stops the running motion where it is. */
  stop(): void {
    cancelAnimationFrame(this.raf)
    this.motion = 'none'
    const onStop = this.onStop
    this.onStop = null
    onStop?.()
  }

  private run(motion: 'drift' | 'spin' | 'glide', step: (now: number) => boolean): void {
    this.motion = motion
    const frame = (now: number) => {
      if (step(now)) this.raf = requestAnimationFrame(frame)
    }
    this.raf = requestAnimationFrame(frame)
  }

  private show(pos: number): void {
    this.pos = pos
    this.placed = true
    this.paint()
  }

  private paint(): void {
    const { pos } = this
    this.names.update(pos)
    const { first, last } = slotWindow(pos)
    for (let slot = first; slot <= last; slot++) {
      const i = mod(slot, SLOT_POOL_SIZE)
      const el = this.slots[i]
      if (!el) continue
      el.root.style.transform = `rotate(${slotAngle(slot, pos).toFixed(3)}deg)`
      const name = this.names.nameAt(slot)
      const shown = this.shown[i]
      if (shown?.slot !== slot || shown.name !== name) {
        this.shown[i] = { slot, name }
        this.writeLabel(el, name)
      }
    }
    this.paintHub(this.names.nameAt(Math.round(pos)))
  }

  private writeLabel(el: SlotElements, name: string): void {
    const l = this.layout
    if (!l) return
    const { line1, line2 } = fitLabel(name, l, this.measure1, this.measure2)
    el.root.dataset.name = name
    el.root.toggleAttribute('data-empty', name === '')
    el.line1.textContent = line1.text
    el.line1.style.fontSize = `${line1.fontSize}px`
    el.line2.textContent = line2.text
    el.line2.style.fontSize = `${line2.fontSize}px`
    el.line2.setAttribute('href', `#${line1.text ? this.arcIds.two : this.arcIds.single}`)
  }

  private sizeHub(winner?: string): void {
    if (!this.layout) return
    this.hubSize = hubFontSize(winner ? [winner, ...this.filler] : this.filler, this.layout.hub, this.measure2)
    this.hubName = ''
  }

  /** The hub name is only in the DOM during a spin. */
  private paintHub(name: string): void {
    const hub = this.root.querySelector<HTMLElement>('[data-part="hub-name"]')
    if (!hub || !this.layout) {
      this.hubName = ''
      return
    }
    if (name === this.hubName) return
    this.hubName = name
    const fit = fitHubName(name, this.layout.hub, this.hubSize, this.measure2)
    hub.style.fontSize = `${fit.fontSize.toFixed(1)}px`
    for (let i = 0; i < hub.children.length; i++) (hub.children[i] as HTMLElement).textContent = fit.lines[i] ?? ''
  }

  /** The winner's segment moves outwards, the others dim. */
  private settle(animated: boolean): void {
    this.settled = true
    const winner = mod(Math.round(this.pos), SLOT_POOL_SIZE)
    const lift = `translateY(${-(this.layout?.pop ?? 0)}px)`
    this.slots.forEach((el, i) => {
      el.face.style.transition = animated ? SETTLE_TRANSITION : 'none'
      el.face.style.transform = i === winner ? lift : ''
      el.face.style.opacity = i === winner ? '' : DIMMED_OPACITY
      el.root.toggleAttribute('data-winner', i === winner)
    })
    this.pointer.style.transition = animated ? SETTLE_TRANSITION : 'none'
    this.pointer.style.transform = lift
  }

  private unsettle(): void {
    if (!this.settled) return
    this.settled = false
    for (const el of this.slots) {
      el.face.style.transition = SETTLE_TRANSITION
      el.face.style.transform = ''
      el.face.style.opacity = ''
      el.root.removeAttribute('data-winner')
    }
    this.pointer.style.transition = SETTLE_TRANSITION
    this.pointer.style.transform = ''
  }

  private fadeLabels(): void {
    for (const { labels } of this.slots) {
      if (typeof labels.animate === 'function') labels.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' })
    }
  }
}

/**
 * The upper half of a large name wheel. Its centre is on the bottom edge, or above it in a tall box
 * (the hub then goes on down to the edge). A fixed pointer sits at 12 o'clock, and the hub shows the running name or `children`.
 * The winner is already decided and saved; the wheel only lands on it.
 */
export function HalfWheel({
  mode,
  names,
  winnerName,
  spinKey,
  durationMs,
  reducedMotion = false,
  onRate,
  children,
  minAbove,
  className,
}: HalfWheelProps) {
  const t = useT('draw')
  const id = useId()
  const { size, attach } = useBoxSize()
  const fontLoads = useFontLoads()
  const layout = useMemo(() => wheelLayout(size.width, size.height, minAbove), [size, minAbove])

  const visualRef = useRef<HTMLDivElement>(null)
  const controllerRef = useRef<WheelController | null>(null)
  const latestRef = useRef({ onRate, durationMs })
  useLayoutEffect(() => {
    latestRef.current = { onRate, durationMs }
  })

  const arc1 = `${id}-arc1`
  const arc2 = `${id}-arc2`
  const arcSingle = `${id}-arc0`

  useLayoutEffect(() => {
    const el = visualRef.current
    if (!el) return
    const controller = new WheelController(el, { two: arc2, single: arcSingle }, (rate) => latestRef.current.onRate?.(rate))
    controllerRef.current = controller
    return () => {
      controller.stop()
      controllerRef.current = null
    }
  }, [arc2, arcSingle])

  useLayoutEffect(() => controllerRef.current?.setNames(names), [names])
  useLayoutEffect(() => controllerRef.current?.setLayout(layout), [layout, fontLoads])

  useLayoutEffect(() => {
    const controller = controllerRef.current
    if (!controller) return
    if (mode === 'spinning') controller.spin(winnerName ?? '', latestRef.current.durationMs, reducedMotion)
    else if (mode === 'landed') controller.land(winnerName, reducedMotion)
    else controller.idle(reducedMotion)
  }, [mode, spinKey, winnerName, reducedMotion])

  const spinning = mode === 'spinning'
  const { radius, dotRadius, bandInner, bandOuter, hub, pointerHeight } = layout

  // Every slot has the same box around 12 o'clock and turns about the wheel centre.
  const halfPitch = (SLOT_PITCH_DEG / 2) * (Math.PI / 180)
  const margin = dotRadius + 2
  const slotWidth = 2 * (radius * Math.sin(halfPitch) + margin)
  const slotHeight = margin + radius - bandInner * Math.cos(halfPitch) + 2
  const cx = slotWidth / 2
  const cy = margin + radius

  const pointerWidth = pointerHeight * 0.84

  return (
    <div
      ref={attach}
      data-testid="half-wheel"
      data-mode={mode}
      className={cn('relative h-full w-full overflow-hidden select-none', className)}
    >
      <div aria-live="polite" aria-busy={spinning}>
        {spinning ? <span className="sr-only">{t('drawing')}</span> : null}
      </div>

      <div ref={visualRef} aria-hidden className="absolute inset-0">
        <svg width={layout.width} height={layout.height} className="absolute inset-0 overflow-visible">
          <defs>
            <path id={arc1} d={labelArc(cx, cy, layout.baseline1)} />
            <path id={arc2} d={labelArc(cx, cy, layout.baseline2)} />
            <path id={arcSingle} d={labelArc(cx, cy, layout.baselineSingle)} />
          </defs>
          {/* The disc behind everything: gaps between segments and the hub show it. */}
          <circle
            cx={layout.centerX}
            cy={layout.centerY}
            r={radius}
            className="fill-surface stroke-primary"
            strokeWidth={layout.ringWidth}
          />
        </svg>

        {SLOT_KEYS.map((i) => {
          const tone = TONES[i % TONES.length] ?? TONES[0]
          return (
            <div
              key={i}
              data-part="slot"
              className="group/slot absolute will-change-transform"
              style={{
                left: layout.centerX - cx,
                top: layout.centerY - cy,
                width: slotWidth,
                height: slotHeight,
                transformOrigin: `${cx}px ${cy}px`,
              }}
            >
              <svg data-part="face" width={slotWidth} height={slotHeight} className="absolute inset-0 overflow-visible">
                <path d={segmentPath(cx, cy, bandInner, bandOuter)} className={cn(tone.fill, 'group-data-empty/slot:fill-surface-2')} />
                <g data-part="labels" className={tone.text} textAnchor="middle">
                  <text className="font-sans font-medium">
                    <textPath data-part="line1" href={`#${arc1}`} startOffset="50%" />
                  </text>
                  <text className="font-display font-bold">
                    <textPath data-part="line2" startOffset="50%" />
                  </text>
                </g>
              </svg>
              <span
                className="absolute rounded-full bg-primary"
                style={{
                  width: 2 * dotRadius,
                  height: 2 * dotRadius,
                  left: cx - radius * Math.sin(halfPitch) - dotRadius,
                  top: cy - radius * Math.cos(halfPitch) - dotRadius,
                }}
              />
            </div>
          )
        })}

        <svg
          data-part="pointer"
          width={pointerWidth}
          height={pointerHeight}
          viewBox="0 0 84 100"
          className="absolute overflow-visible"
          style={{ left: layout.centerX - pointerWidth / 2, top: layout.centerY - layout.pointerTip - pointerHeight }}
        >
          <path
            d="M10 0H74Q88 0 81 13L47 94Q42 103 37 94L3 13Q-4 0 10 0Z"
            className="fill-fg stroke-surface"
            strokeWidth={(5 * 100) / pointerHeight}
            paintOrder="stroke"
            strokeLinejoin="round"
          />
        </svg>

        {spinning ? (
          <div
            className="absolute flex flex-col items-center justify-center overflow-visible text-center font-display font-bold whitespace-nowrap text-fg"
            style={{ left: layout.centerX - hub.width / 2, bottom: hub.bottom, width: hub.width, height: hub.height }}
          >
            {reducedMotion ? (
              <span className="text-muted" style={{ fontSize: Math.min(56, Math.max(18, hub.height * 0.16)) }}>
                {t('drawing')}
              </span>
            ) : (
              <div data-part="hub-name" style={{ lineHeight: HUB_LINE_HEIGHT }}>
                <div />
                <div />
              </div>
            )}
          </div>
        ) : null}
      </div>

      {spinning ? null : (
        <div
          data-part="hub"
          className="absolute flex flex-col items-center justify-center"
          style={{
            left: layout.centerX - hub.width / 2,
            bottom: hub.bottom,
            width: hub.width,
            height: hub.height,
            containerType: 'size',
          }}
        >
          {children}
        </div>
      )}
    </div>
  )
}
