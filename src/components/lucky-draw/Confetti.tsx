import { useEffect, useRef } from 'react'
import { cn } from '@/utils/cn'

export interface ConfettiProps {
  /** Each new non-null value fires one burst. */
  fireKey: string | null
  disabled?: boolean
  /** Where the burst starts, in client coordinates (default: the upper middle of the canvas). */
  getOrigin?: () => { x: number; y: number } | undefined
  className?: string
}

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  w: number
  h: number
  color: string
  dot: boolean
}

const MIN_COUNT = 70
const MAX_COUNT = 140
/** px² per piece: 70 pieces on a phone, 140 from a laptop up. */
const AREA_PER_PIECE = 4700
const DURATION_MS = 2800
const FADE_MS = 700
const GRAVITY = 620 // px/s²
const DRAG = 1.6 // 1/s
/** Theme token and the fallback used when the custom property is unavailable. */
const COLOR_TOKENS = [
  ['--color-primary', '#1F5BFF'],
  ['--color-sun', '#FFC629'],
  ['--color-aqua', '#00C2D1'],
  ['--color-coral', '#FF6B5E'],
] as const

function readColors(): string[] {
  const styles = getComputedStyle(document.documentElement)
  return COLOR_TOKENS.map(([name, fallback]) => styles.getPropertyValue(name).trim() || fallback)
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

/** Lightweight canvas burst of paper pieces and dots in the theme colors; cleans itself up. */
export function Confetti({ fireKey, disabled = false, getOrigin, className }: ConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stopRef = useRef<(() => void) | null>(null)
  const getOriginRef = useRef(getOrigin)
  useEffect(() => {
    getOriginRef.current = getOrigin
  })

  useEffect(() => {
    if (fireKey === null || disabled) return
    const canvas = canvasRef.current
    if (!canvas) return
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    stopRef.current?.()

    const rect = canvas.getBoundingClientRect()
    const width = Math.max(1, rect.width)
    const height = Math.max(1, rect.height)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const scale = Math.max(0.6, Math.min(width, height * 1.6) / 1600)
    const size = Math.min(2, Math.max(1, width / 1300))
    const at = getOriginRef.current?.()
    const origin = at ? { x: at.x - rect.left, y: at.y - rect.top } : { x: width / 2, y: height * 0.25 }
    const colors = readColors()
    const count = Math.round(Math.min(MAX_COUNT, Math.max(MIN_COUNT, (width * height) / AREA_PER_PIECE)))
    const pieces: Piece[] = Array.from({ length: count }, () => {
      // A wide fan: mostly sideways and up, falling past the wheel.
      const angle = rand(-Math.PI * 1.02, Math.PI * 0.02)
      const speed = rand(260, 1350) * scale
      const dot = Math.random() < 0.35
      return {
        x: origin.x + rand(-12, 12) * scale,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: rand(0, Math.PI * 2),
        vr: rand(-9, 9),
        w: dot ? rand(3, 5) * size : rand(6, 9) * size,
        h: dot ? 0 : rand(8, 12) * size,
        color: colors[Math.floor(Math.random() * colors.length)] ?? COLOR_TOKENS[0][1],
        dot,
      }
    })

    let raf = 0
    let last = 0
    const start = performance.now()
    const stop = () => {
      cancelAnimationFrame(raf)
      ctx.clearRect(0, 0, width, height)
      if (stopRef.current === stop) stopRef.current = null
    }
    stopRef.current = stop

    const frame = (now: number) => {
      const elapsed = now - start
      if (elapsed >= DURATION_MS) {
        stop()
        return
      }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
      last = now
      const fadeOut = elapsed > DURATION_MS - FADE_MS ? (DURATION_MS - elapsed) / FADE_MS : 1
      ctx.clearRect(0, 0, width, height)
      for (const p of pieces) {
        p.vx -= p.vx * DRAG * dt
        p.vy += GRAVITY * scale * dt - p.vy * DRAG * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.rot += p.vr * dt
        ctx.globalAlpha = fadeOut
        ctx.fillStyle = p.color
        if (p.dot) {
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.w, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.rotate(p.rot)
          // Flutter: the visible width changes like a turning piece of paper.
          const w = p.w * (0.25 + 0.75 * Math.abs(Math.cos(p.rot * 1.7)))
          ctx.fillRect(-w / 2, -p.h / 2, w, p.h)
          ctx.restore()
        }
      }
      ctx.globalAlpha = 1
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
  }, [fireKey, disabled])

  useEffect(() => () => stopRef.current?.(), [])

  return <canvas ref={canvasRef} aria-hidden className={cn('pointer-events-none absolute inset-0 h-full w-full', className)} />
}
