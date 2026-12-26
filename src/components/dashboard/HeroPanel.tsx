import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

const SEGMENTS = 16
const STEP = 360 / SEGMENTS
const COLORS = ['fill-aqua', 'fill-sun', 'fill-coral'] as const
/** Not where the panel edge cuts the wheel: white there looks like a hole in the panel. */
const WHITE_SEGMENTS: ReadonlySet<number> = new Set([7, 15])

function point(angle: number, radius: number): string {
  const rad = (angle * Math.PI) / 180
  return `${(Math.cos(rad) * radius).toFixed(2)} ${(Math.sin(rad) * radius).toFixed(2)}`
}

/** Decorative prize wheel; the panel crops it. */
function Wheel({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="-100 -100 200 200" className={cn('pointer-events-none absolute', className)}>
      <circle r="100" className="fill-primary-strong" />
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <path
          key={i}
          d={`M0 0 L${point(i * STEP, 94)} A94 94 0 0 1 ${point((i + 1) * STEP, 94)} Z`}
          className={cn('stroke-primary', WHITE_SEGMENTS.has(i) ? 'fill-surface' : COLORS[(i + (i > 7 ? 1 : 2)) % COLORS.length])}
          strokeWidth="1"
        />
      ))}
      <circle r="24" className="fill-primary" />
      <circle r="17" className="fill-surface" />
    </svg>
  )
}

/** Solid primary panel with half a prize wheel at its right edge. On phones only a corner of the wheel shows. */
export function HeroPanel({ children }: { children: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-card bg-primary p-5 text-on-primary sm:p-7 lg:p-10">
      {/* Phone: stays above the first heading line, at the end of the eyebrow row. */}
      <Wheel className="-top-16 -right-14 size-28 -rotate-90 sm:hidden" />
      <Wheel className="top-1/2 hidden -translate-y-1/2 sm:-right-40 sm:block sm:size-80 lg:-right-56 lg:size-112" />
      <div className="relative sm:pr-40 lg:pr-60">{children}</div>
    </div>
  )
}
