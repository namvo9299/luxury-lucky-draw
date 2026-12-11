import { motion } from 'motion/react'
import { Eyebrow } from '@/components/common'
import { useT } from '@/i18n'
import type { WinnerRecord } from '@/types'
import { cn } from '@/utils/cn'

export interface BatchSummaryProps {
  records: readonly WinnerRecord[]
  prizeName: string
  animate?: boolean
}

interface Layout {
  grid: string
  name: string
  meta: string
  gap: string
}

function layoutFor(count: number): Layout {
  if (count <= 3)
    return {
      grid: 'grid-cols-1 max-w-[70cqw]',
      name: 'text-[clamp(30px,3.6cqw,68px)]',
      meta: 'text-[clamp(11px,0.9cqw,17px)]',
      gap: 'gap-y-[clamp(14px,1.6cqw,30px)]',
    }
  if (count <= 10)
    return {
      grid: 'grid-cols-2 max-w-[78cqw]',
      name: 'text-[clamp(20px,2.2cqw,42px)]',
      meta: 'text-[clamp(10px,0.75cqw,14px)]',
      gap: 'gap-x-[4cqw] gap-y-[clamp(8px,1cqw,20px)]',
    }
  if (count <= 20)
    return {
      grid: 'grid-cols-4 max-w-[84cqw]',
      name: 'text-[clamp(15px,1.5cqw,28px)]',
      meta: 'text-[clamp(9px,0.62cqw,12px)]',
      gap: 'gap-x-[2.4cqw] gap-y-[clamp(6px,0.8cqw,16px)]',
    }
  return {
    grid: 'grid-cols-5 max-w-[86cqw]',
    name: 'text-[clamp(13px,1.2cqw,23px)]',
    meta: 'text-[clamp(8px,0.55cqw,11px)]',
    gap: 'gap-x-[2cqw] gap-y-[clamp(5px,0.6cqw,12px)]',
  }
}

/** Grid of all winners of one batch, with the prize title above. */
export function BatchSummary({ records, prizeName, animate = true }: BatchSummaryProps) {
  const t = useT('draw')
  const layout = layoutFor(records.length)
  const compact = records.length > 3

  return (
    <div className="flex max-h-full w-full flex-col items-center overflow-hidden px-[4cqw]" data-testid="batch-summary">
      <Eyebrow className="text-[clamp(10px,0.8cqw,15px)]">{prizeName}</Eyebrow>
      <p className="mt-[0.6em] text-[clamp(11px,0.8cqw,15px)] uppercase tracking-[0.3em] text-muted">
        {t('winnersConfirmed', { count: records.length })}
      </p>
      <span aria-hidden className="mt-[clamp(12px,1.4cqw,26px)] block h-px w-[min(30cqw,420px)] bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
      <ol className={cn('mt-[clamp(14px,1.8cqw,34px)] grid w-full overflow-y-auto', layout.grid, layout.gap)}>
        {records.map((r, i) => {
          const meta = [r.snapshot.employeeId, r.snapshot.department].filter(Boolean).join(' · ')
          return (
            <motion.li
              key={r.id}
              className={cn(
                'flex min-w-0 items-baseline gap-[0.8em]',
                compact ? 'border-b border-line pb-[0.5em]' : 'flex-col items-center text-center',
              )}
              initial={animate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: animate ? Math.min(i * 0.05, 1.2) : 0, ease: 'easeOut' }}
            >
              <span className={cn('shrink-0 font-display text-gold tabular-nums', layout.meta, compact ? '' : 'order-first')}>
                {t('sequenceNumber', { sequence: r.sequence })}
              </span>
              <span className="min-w-0">
                <span className={cn('block truncate font-display leading-tight font-semibold text-champagne', layout.name)}>
                  {r.snapshot.fullName}
                </span>
                {meta ? (
                  <span className={cn('block truncate uppercase tracking-[0.25em] text-muted', layout.meta)}>{meta}</span>
                ) : null}
              </span>
            </motion.li>
          )
        })}
      </ol>
    </div>
  )
}
