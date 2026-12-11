import { useEffect, useRef } from 'react'
import { cn } from '@/utils/cn'

export interface ConfettiProps {
  /** Each new non-null value fires one burst. */
  fireKey: string | null
  disabled?: boolean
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

const COUNT = 120
const DURATION_MS = 3500
const GRAVITY = 520 // px/s²
const DRAG = 1.6 // 1/s
const COLORS = ['#D4AF37', '#F5D98E', '#F5D98E', '#FFFFFF', '#8C6B20']

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

/** Lightweight canvas burst of thin gold/champagne/white pieces; cleans itself up. */
export function Confetti({ fireKey, disabled = false, className }: ConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stopRef = useRef<(() => void) | null>(null)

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

    const scale = Math.max(0.6, width / 1600)
    const pieces: Piece[] = Array.from({ length: COUNT }, () => {
      const angle = rand(-Math.PI * 0.92, -Math.PI * 0.08)
      const speed = rand(380, 980) * scale
      const dot = Math.random() < 0.3
      return {
        x: width / 2 + rand(-width * 0.12, width * 0.12),
        y: height * 0.48,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: rand(0, Math.PI * 2),
        vr: rand(-9, 9),
        w: dot ? rand(1.6, 2.8) * scale : rand(1.2, 2.2) * scale,
        h: dot ? 0 : rand(7, 14) * scale,
        color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? '#D4AF37',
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
      const fadeOut = elapsed > DURATION_MS - 900 ? (DURATION_MS - elapsed) / 900 : 1
      ctx.clearRect(0, 0, width, height)
      for (const p of pieces) {
        p.vx -= p.vx * DRAG * dt
        p.vy += GRAVITY * scale * dt - p.vy * DRAG * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.rot += p.vr * dt
        ctx.globalAlpha = 0.85 * fadeOut
        ctx.fillStyle = p.color
        if (p.dot) {
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.w, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.rotate(p.rot)
          // Flutter: the visible width oscillates like a turning ribbon.
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w * Math.abs(Math.cos(p.rot * 1.7)) + 0.4, p.h)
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
