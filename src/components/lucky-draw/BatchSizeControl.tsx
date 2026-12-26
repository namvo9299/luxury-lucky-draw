import { useId, type MouseEvent } from 'react'
import { Minus, Plus } from 'lucide-react'
import { useT } from '@/i18n'
import { cn } from '@/utils/cn'
import { clampBatchSize, useDrawUiStore } from './drawUiStore'

export interface BatchSizeControlProps {
  /** Winners still to draw for the current prize. */
  remaining: number
  disabled?: boolean
  /** One row for the stage's control bar instead of the stacked form of the operator panel. */
  inline?: boolean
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
export function BatchSizeControl({ remaining, disabled = false, inline = false, className }: BatchSizeControlProps) {
  const t = useT('draw')
  const labelId = useId()
  const batchSize = useDrawUiStore((s) => s.batchSize)
  const setBatchSize = useDrawUiStore((s) => s.setBatchSize)
  const value = clampBatchSize(batchSize, remaining)
  const max = Math.max(1, remaining)
  const off = disabled || remaining <= 0

  const stepBtn =
    'inline-flex size-9 shrink-0 items-center justify-center rounded-control border border-line bg-surface text-fg transition-colors duration-200 hover:border-primary/40 hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 pointer-coarse:size-11 [&_svg]:size-4'
  const allLabel = t('drawAllRemaining', { count: Math.max(0, remaining) })

  return (
    <div className={cn('flex', inline ? 'items-center gap-2.5' : 'flex-col gap-2', className)}>
      <span
        id={labelId}
        className={
          inline
            ? 'min-w-0 text-xs leading-tight font-medium text-muted @max-[640px]/stage:flex-1 @min-[640px]/stage:@max-[880px]/stage:sr-only [@container_stage_(max-height:439.98px)]:sr-only'
            : 'text-sm text-fg'
        }
      >
        {t('batchSize')}
      </span>
      <div className="flex shrink-0 items-center gap-1" role="group" aria-labelledby={labelId}>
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
          className="min-w-10 text-center font-display text-2xl leading-none font-semibold text-fg tabular-nums"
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
        aria-label={inline ? allLabel : undefined}
        title={inline ? allLabel : undefined}
        className={cn(
          'text-primary transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40',
          inline
            ? 'h-9 shrink-0 rounded-control border border-line bg-surface px-3 text-[13px] font-medium tabular-nums hover:bg-surface-2 pointer-coarse:h-11'
            : 'self-start text-[13px] underline-offset-4 hover:text-primary-strong hover:underline disabled:no-underline pointer-coarse:min-h-11',
        )}
      >
        {inline ? t('batchAll', { count: Math.max(0, remaining) }) : allLabel}
      </button>
    </div>
  )
}
