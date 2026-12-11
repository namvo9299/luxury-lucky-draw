import { useEffect, useRef } from 'react'
import { cn } from '@/utils/cn'

export interface ParticleBackgroundProps {
  /** 0..1, scales the particle count (max 60). */
  density?: number
  className?: string
}

interface Particle {
  x: number // normalized 0..1
  y: number // normalized 0..1
  vx: number // px per second
  vy: number // px per second
  r: number // radius in CSS px
  alpha: number
  twinkleSpeed: number
  phase: number
  champagne: boolean
}

const MAX_PARTICLES = 60
const FALLBACK_GOLD = '#D4AF37'
const FALLBACK_CHAMPAGNE = '#F5D98E'

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

function createParticle(): Particle {
  return {
    x: Math.random(),
    y: Math.random(),
    vx: rand(-4, 4),
    vy: rand(-9, -2), // gentle upward drift
    r: rand(0.5, 2),
    alpha: rand(0.15, 0.6),
    twinkleSpeed: rand(0.4, 1.4),
    phase: rand(0, Math.PI * 2),
    champagne: Math.random() < 0.3,
  }
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function readToken(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

/** Decorative drifting gold dust. Purely visual; ignores pointer events. */
export function ParticleBackground({ density = 0.5, className }: ParticleBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    // jsdom and very old browsers have no 2D context: render nothing.
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const count = Math.round(MAX_PARTICLES * Math.min(1, Math.max(0, density)))
    const particles = Array.from({ length: count }, createParticle)
    const gold = readToken('--color-gold', FALLBACK_GOLD)
    const champagne = readToken('--color-champagne', FALLBACK_CHAMPAGNE)
    const reduced = prefersReducedMotion()

    let width = 0
    let height = 0
    let rafId = 0
    let last = 0

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height)
      for (const p of particles) {
        const twinkle = reduced ? 0.6 : 0.55 + 0.45 * Math.sin(time * 0.001 * p.twinkleSpeed + p.phase)
        ctx.globalAlpha = p.alpha * twinkle * (reduced ? 0.6 : 1)
        ctx.fillStyle = p.champagne ? champagne : gold
        ctx.beginPath()
        ctx.arc(p.x * width, p.y * height, p.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (reduced) draw(0)
    }

    const step = (time: number) => {
      const dt = last ? Math.min((time - last) / 1000, 0.1) : 0
      last = time
      for (const p of particles) {
        p.x += (p.vx * dt) / width
        p.y += (p.vy * dt) / height
        if (p.x < -0.02) p.x += 1.04
        else if (p.x > 1.02) p.x -= 1.04
        if (p.y < -0.02) {
          p.y = 1.02
          p.x = Math.random()
        } else if (p.y > 1.02) p.y -= 1.04
      }
      draw(time)
      rafId = requestAnimationFrame(step)
    }

    const start = () => {
      if (reduced || rafId || document.hidden) return
      last = 0
      rafId = requestAnimationFrame(step)
    }
    const stop = () => {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    const onVisibility = () => (document.hidden ? stop() : start())

    resize()
    let observer: ResizeObserver | undefined
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(resize)
      observer.observe(canvas)
    } else {
      window.addEventListener('resize', resize)
    }
    document.addEventListener('visibilitychange', onVisibility)
    start()

    return () => {
      stop()
      observer?.disconnect()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [density])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 h-full w-full', className)}
    />
  )
}

/** Very faint radial gold glow anchored to the top center of its positioned parent. */
export function AmbientGlow({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('pointer-events-none absolute inset-x-0 top-0 h-[520px]', className)}
      style={{
        background:
          'radial-gradient(ellipse 55% 100% at 50% 0%, color-mix(in srgb, var(--color-gold) 9%, transparent), transparent 70%)',
      }}
    />
  )
}
