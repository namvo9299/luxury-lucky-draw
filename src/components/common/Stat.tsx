import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'
import { Eyebrow, DisplayText } from './Typography'

export type StatTone = 'primary' | 'sun' | 'aqua' | 'coral'

export interface StatProps {
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  /** Small icon in a square filled with `tone`. */
  icon?: ReactNode
  tone?: StatTone
  className?: string
}

const tones: Record<StatTone, string> = {
  primary: 'bg-primary text-on-primary',
  sun: 'bg-sun text-on-sun',
  aqua: 'bg-aqua text-on-aqua',
  coral: 'bg-coral text-on-coral',
}

export function Stat({ label, value, hint, icon, tone = 'primary', className }: StatProps) {
  return (
    <div className={cn('flex min-w-0 flex-col', className)}>
      {/* wrap-reverse: a number too wide for the row pushes the icon above it. */}
      <div className="flex flex-wrap-reverse items-center justify-between gap-x-2 gap-y-1">
        <DisplayText className="font-display text-3xl leading-none font-semibold tabular-nums lg:text-4xl">{value}</DisplayText>
        {icon ? (
          <div
            aria-hidden
            className={cn('flex size-8 shrink-0 items-center justify-center rounded-control [&_svg]:size-4', tones[tone])}
          >
            {icon}
          </div>
        ) : null}
      </div>
      <Eyebrow className="mt-2 text-muted">{label}</Eyebrow>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  )
}
