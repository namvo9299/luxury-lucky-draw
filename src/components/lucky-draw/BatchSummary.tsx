import { useCallback, useState, type CSSProperties } from 'react'
import { ChevronDown } from 'lucide-react'
import { motion } from 'motion/react'
import { useT } from '@/i18n'
import type { WinnerRecord } from '@/types'
import { cn } from '@/utils/cn'

export interface BatchSummaryProps {
  records: readonly WinnerRecord[]
  prizeName: string
  animate?: boolean
  reducedMotion?: boolean
}

const TILES = ['bg-primary text-on-primary', 'bg-sun text-on-sun', 'bg-aqua text-on-aqua', 'bg-coral text-on-coral'] as const

interface Layout {
  /** Text size of a card; everything in it is sized in em. */
  card: string
  /** Width of the list. */
  list: string
  /** One column on phones; flex items, so an incomplete last row is centred. */
  basis: string
}

function layoutFor(count: number): Layout {
  const two = 'basis-full @min-[640px]/stage:basis-[calc((100%-var(--gap))/2-0.1px)]'
  if (count <= 4) return { card: 'text-[clamp(20px,min(2.3cqw,4.4cqh),44px)]', list: 'max-w-[min(92cqw,1500px)]', basis: two }
  if (count <= 10) return { card: 'text-[clamp(16px,min(1.75cqw,3.2cqh),34px)]', list: 'max-w-[min(92cqw,1500px)]', basis: two }
  return {
    card: count <= 20 ? 'text-[clamp(16px,min(1.3cqw,2.4cqh),25px)]' : 'text-[clamp(15px,min(1.1cqw,2cqh),21px)]',
    list: 'max-w-[94cqw]',
    basis: cn(
      'basis-full @min-[640px]/stage:basis-[calc((100%-2*var(--gap))/3-0.1px)]',
      '@min-[900px]/stage:basis-[calc((100%-3*var(--gap))/4-0.1px)]',
    ),
  }
}

/** Bottom padding of the list (pb-5), where its mask fades out. */
const LIST_FADE = 20

/** Whether there is more of a scroll container's content below. */
function useMoreBelow() {
  const [more, setMore] = useState(false)
  const attach = useCallback((el: HTMLElement | null) => {
    if (!el) return
    const update = () => setMore(el.scrollHeight - el.clientHeight - el.scrollTop > LIST_FADE + 4)
    update()
    el.addEventListener('scroll', update, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      observer?.disconnect()
    }
  }, [])
  return { more, attach }
}

/** All winners of one batch as cards under the prize name; a long list scrolls below the heading. */
export function BatchSummary({ records, prizeName, animate = true, reducedMotion = false }: BatchSummaryProps) {
  const t = useT('draw')
  const layout = layoutFor(records.length)
  const { more, attach } = useMoreBelow()
  // Tiles of one list are equally wide.
  const digits = Math.max(1, ...records.map((r) => String(r.sequence).length))
  const step = Math.min(0.05, 0.9 / Math.max(1, records.length))

  return (
    <div className="flex h-full w-full flex-col items-center justify-center" data-testid="batch-summary">
      <div className="flex max-w-[92cqw] shrink-0 flex-col items-center pt-[clamp(2px,1.4cqh,24px)] pb-[clamp(4px,1.4cqh,22px)] text-center [@container_stage_(max-height:439.98px)]:flex-row [@container_stage_(max-height:439.98px)]:gap-3 [@container_stage_(max-height:439.98px)]:py-1.5">
        <h2 className="font-display text-[clamp(20px,min(3.4cqw,5.4cqh),58px)] leading-[1.2] font-bold text-fg [overflow-wrap:anywhere] [text-wrap:balance]">
          {prizeName}
        </h2>
        <p className="text-[clamp(13px,min(1.2cqw,2cqh),22px)] font-medium text-muted">
          {t('winnersConfirmed', { count: records.length })}
        </p>
      </div>
      <div className="relative flex min-h-0 w-full justify-center">
        {/* The mask only fades the bottom padding, or the card that goes on below it. */}
        <ol
          ref={attach}
          className={cn(
            'flex w-full flex-wrap content-start justify-center gap-(--gap) overflow-y-auto overscroll-contain px-1 pt-1 pb-5',
            '[mask-image:linear-gradient(to_top,transparent,black_20px)]',
            layout.list,
          )}
          style={{ '--gap': 'clamp(7px, 1.4cqh, 16px)' } as CSSProperties}
        >
          {records.map((r, i) => {
            const meta = [r.snapshot.employeeId, r.snapshot.department].filter(Boolean).join(' · ')
            return (
              <motion.li
                key={r.id}
                className={cn(
                  'flex min-w-0 items-center gap-[0.65em] rounded-card border border-line bg-surface px-[0.6em] py-[0.5em]',
                  layout.card,
                  layout.basis,
                )}
                initial={animate ? { opacity: 0, y: reducedMotion ? 0 : 12, scale: reducedMotion ? 1 : 0.97 } : false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.32, delay: animate ? 0.12 + i * step : 0, ease: 'easeOut' }}
              >
                <span
                  className={cn(
                    'flex h-[2.1em] shrink-0 items-center justify-center rounded-control font-display font-bold tabular-nums',
                    TILES[i % TILES.length],
                  )}
                  style={{ width: `${Math.max(2.1, digits * 0.62 + 1.25)}em` }}
                >
                  {t('sequenceNumber', { sequence: r.sequence })}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display leading-[1.2] font-bold text-fg [overflow-wrap:anywhere]">
                    {r.snapshot.fullName}
                  </span>
                  {meta ? <span className="block truncate text-[max(12px,0.6em)] leading-[1.45] text-muted">{meta}</span> : null}
                </span>
              </motion.li>
            )
          })}
        </ol>
        {more ? (
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-2 left-1/2 flex size-8 -translate-x-1/2 items-center justify-center rounded-full border border-line bg-surface text-primary shadow-card"
          >
            <ChevronDown className="size-4 stroke-2" />
          </span>
        ) : null}
      </div>
    </div>
  )
}
