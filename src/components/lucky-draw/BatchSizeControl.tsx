import { useId, type MouseEvent } from 'react'
import { Minus, Plus } from 'lucide-react'
import { useT } from '@/i18n'
import { cn } from '@/utils/cn'
import { clampBatchSize, useDrawUiStore } from './drawUiStore'

export interface BatchSizeControlProps {
  /** Winners still to draw for the current prize. */
  remaining: number
  disabled?: boolean
  className?: string
}

/**
 * Mouse clicks drop focus so Space/Enter keep working as stage shortcuts (a focused
 * button that becomes disabled would otherwise swallow key events).
 */
function blurIfMouse(e: MouseEvent<HTMLButtonElement>): void {
  if (e.detail > 0) e.currentTarget.blur()
}

/** −/+ stepper for winners per draw, plus a "draw all remaining" shortcut. */
export function BatchSizeControl({ remaining, disabled = false, className }: BatchSizeControlProps) {
  const t = useT('draw')
  const labelId = useId()
  const batchSize = useDrawUiStore((s) => s.batchSize)
  const setBatchSize = useDrawUiStore((s) => s.setBatchSize)
  const value = clampBatchSize(batchSize, remaining)
  const max = Math.max(1, remaining)
  const off = disabled || remaining <= 0

  const stepBtn =
    'inline-flex size-8 items-center justify-center rounded-sm border border-line text-muted transition-colors duration-200 hover:border-gold/40 hover:text-fg disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-3.5'

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <span id={labelId} className="text-[11px] font-medium uppercase tracking-[0.3em] text-muted">
        {t('batchSize')}
      </span>
      <div className="flex items-center gap-2" role="group" aria-labelledby={labelId}>
        <button
          type="button"
          className={stepBtn}
          aria-label={t('decrease')}
          disabled={off || value <= 1}
          onClick={(e) => {
            blurIfMouse(e)
            setBatchSize(value - 1)
          }}
        >
          <Minus aria-hidden />
        </button>
        <output
          aria-live="polite"
          data-testid="batch-size"
          className="min-w-10 text-center font-display text-2xl leading-none font-semibold text-champagne tabular-nums"
        >
          {value}
        </output>
        <button
          type="button"
          className={stepBtn}
          aria-label={t('increase')}
          disabled={off || value >= max}
          onClick={(e) => {
            blurIfMouse(e)
            setBatchSize(value + 1)
          }}
        >
          <Plus aria-hidden />
        </button>
      </div>
      <button
        type="button"
        disabled={off || value === max}
        onClick={(e) => {
          blurIfMouse(e)
          setBatchSize(max)
        }}
        className="self-start text-xs text-gold/80 underline-offset-4 transition-colors duration-200 hover:text-champagne hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:no-underline"
      >
        {t('drawAllRemaining', { count: Math.max(0, remaining) })}
      </button>
    </div>
  )
}
