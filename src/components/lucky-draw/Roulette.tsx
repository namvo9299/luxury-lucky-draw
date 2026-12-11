import { useEffect, useRef } from 'react'
import { useT } from '@/i18n'
import { buildReel, rouletteSteps } from './rouletteReel'

export interface RouletteProps {
  /** Decorative filler names (pre-draw eligible pool snapshot, already shuffled). */
  names: readonly string[]
  /** The committed winner's name: the reel lands on it exactly at the end. */
  winnerName: string
  durationMs: number
  reducedMotion?: boolean
  /** Current tick rate (names per second) for the sound engine; 0 at the end. */
  onRate?: (ticksPerSecond: number) => void
}

const easeOutCubic = (u: number) => 1 - (1 - u) ** 3

/**
 * Three stacked lines cycling names with a cubic ease-out, landing on the winner at the
 * end. Updated per frame through refs (no React state per frame).
 */
export function Roulette({ names, winnerName, durationMs, reducedMotion = false, onRate }: RouletteProps) {
  const t = useT('draw')
  const topRef = useRef<HTMLDivElement>(null)
  const midRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const onRateRef = useRef(onRate)
  useEffect(() => {
    onRateRef.current = onRate
  })

  const steps = rouletteSteps(durationMs)
  const reel = buildReel(names, winnerName, steps)
  const reelRef = useRef(reel)

  useEffect(() => {
    const top = topRef.current
    const mid = midRef.current
    const bottom = bottomRef.current
    if (!top || !mid || !bottom) return
    const r = reelRef.current
    const start = performance.now()
    const seconds = Math.max(0.001, durationMs / 1000)
    let last = -1
    let raf = 0

    const frame = (now: number) => {
      const u = Math.min(1, Math.max(0, (now - start) / (seconds * 1000)))
      const pos = easeOutCubic(u) * steps
      const idx = Math.min(steps, Math.floor(pos))
      const frac = idx >= steps ? 0 : pos - idx
      if (idx !== last) {
        last = idx
        top.textContent = r[idx + 1] ?? ''
        mid.textContent = r[idx] ?? ''
        bottom.textContent = idx > 0 ? (r[idx - 1] ?? '') : ''
      }
      if (!reducedMotion) {
        mid.style.transform = `translateY(${(frac * 0.22).toFixed(3)}em)`
        mid.style.opacity = (1 - frac * 0.55).toFixed(3)
        top.style.opacity = (0.55 + frac * 0.45).toFixed(3)
      }
      onRateRef.current?.(u < 1 ? (3 * steps * (1 - u) ** 2) / seconds : 0)
      if (u < 1) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      onRateRef.current?.(0)
    }
  }, [durationMs, steps, reducedMotion])

  return (
    <div className="flex w-full flex-col items-center select-none" aria-live="polite" aria-busy="true">
      <span className="sr-only">{t('drawing')}</span>
      <div
        ref={topRef}
        aria-hidden
        className="h-[1.3em] max-w-full truncate px-6 font-display text-[clamp(20px,2.6cqw,48px)] leading-[1.3] font-medium text-white/25"
      >
        {reel[1]}
      </div>
      <div className="relative w-full overflow-hidden py-[0.12em]">
        <div
          ref={midRef}
          aria-hidden
          className="mx-auto max-w-full truncate px-6 text-center font-display text-[clamp(48px,7cqw,132px)] leading-[1.15] font-semibold bg-gradient-to-b from-champagne via-gold to-gold-dark bg-clip-text text-transparent will-change-transform"
        >
          {reel[0]}
        </div>
      </div>
      <div
        ref={bottomRef}
        aria-hidden
        className="h-[1.3em] max-w-full truncate px-6 font-display text-[clamp(20px,2.6cqw,48px)] leading-[1.3] font-medium text-white/25"
      />
    </div>
  )
}
