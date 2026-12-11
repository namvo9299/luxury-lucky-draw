import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'
import { Eyebrow, GoldText } from './Typography'

export interface StatProps {
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  className?: string
}

export function Stat({ label, value, hint, className }: StatProps) {
  return (
    <div className={cn('flex flex-col', className)}>
      <Eyebrow className="text-muted">{label}</Eyebrow>
      <GoldText className="mt-3 font-display text-5xl leading-none font-semibold tabular-nums">{value}</GoldText>
      {hint ? <p className="mt-2 text-xs text-muted">{hint}</p> : null}
    </div>
  )
}
