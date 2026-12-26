import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { useT } from '@/i18n'
import type { WinnerRecord } from '@/types'
import { HeadlineLines, HubBox } from './Hub'
import { fitHeadline, headlineStyle, revealLayout } from './hubLayout'

export interface WinnerRevealProps {
  record: WinnerRecord
  /** "Winner x of n" in a batch. */
  progress?: string
  /** Play the reveal animation (false: show the end state at once, e.g. after a refresh). */
  animate?: boolean
  reducedMotion?: boolean
}

const POP = [0.2, 1.3, 0.4, 1] as const

/** The winner in the wheel's hub: name as large as it fits, ID · department, confirmation and number. */
export function WinnerReveal({ record, progress, animate = true, reducedMotion = false }: WinnerRevealProps) {
  const t = useT('draw')
  const { fullName, employeeId, department } = record.snapshot
  const meta = [employeeId, department].filter((v): v is string => !!v && v.trim() !== '').join(' · ')
  const pop = animate && !reducedMotion
  const fadeIn = (delay: number) => ({
    initial: animate ? { opacity: 0 } : (false as const),
    animate: { opacity: 1 },
    transition: { duration: 0.25, delay: pop ? delay : 0, ease: 'easeOut' as const },
  })

  return (
    <HubBox>
      {(size, measure) => {
        const l = revealLayout(size, { meta, progress: !!progress })
        const headline = fitHeadline(fullName, l.headline, l.headlineMax, measure)
        const bottom = { width: 'max-content', maxWidth: l.bottomWidth || '100%' }
        return (
          <div className="flex flex-col items-center" style={{ gap: l.gap }}>
            {progress ? (
              <motion.p className="font-medium text-muted" style={{ fontSize: l.progressSize, lineHeight: l.metaLine }} {...fadeIn(0)}>
                {progress}
              </motion.p>
            ) : null}
            <motion.h2
              data-testid="winner-name"
              className="font-display text-3xl font-bold text-fg"
              style={headlineStyle(headline)}
              initial={pop ? { opacity: 0, scale: 0.86 } : animate ? { opacity: 0 } : false}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.38, ease: pop ? POP : 'easeOut', opacity: { duration: 0.16 } }}
            >
              <HeadlineLines lines={headline.lines} />
            </motion.h2>
            {meta ? (
              <motion.p
                className="truncate font-medium text-muted"
                style={{ fontSize: l.metaSize, lineHeight: l.metaLine, ...bottom }}
                {...fadeIn(0.2)}
              >
                {meta}
              </motion.p>
            ) : null}
            <motion.div
              data-testid="winner-confirmed"
              className="flex items-center gap-[0.5em] whitespace-nowrap"
              style={{ fontSize: l.statusSize, lineHeight: l.statusLine, ...bottom }}
              {...fadeIn(0.35)}
            >
              <span className="flex size-[1.35em] shrink-0 items-center justify-center rounded-full bg-success text-surface">
                <Check aria-hidden className="size-[0.95em] stroke-3" />
              </span>
              <span className="min-w-0 truncate font-medium text-fg">{t(l.short ? 'winnerConfirmedShort' : 'winnerConfirmed')}</span>
              <span className="shrink-0 font-display font-bold text-primary tabular-nums">
                {t('sequenceNumber', { sequence: record.sequence })}
              </span>
            </motion.div>
          </div>
        )
      }}
    </HubBox>
  )
}
