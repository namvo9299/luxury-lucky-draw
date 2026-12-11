import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { GoldText } from '@/components/common'
import { useT } from '@/i18n'
import type { WinnerRecord } from '@/types'
import { cn } from '@/utils/cn'

export interface WinnerRevealProps {
  record: WinnerRecord
  prizeName: string
  /** Play the reveal animation (false: show the end state at once, e.g. after a refresh). */
  animate?: boolean
  reducedMotion?: boolean
}

/** Font size tier so long names stay on one or two lines. */
function nameSizeClass(name: string): string {
  const n = name.length
  if (n <= 16) return 'text-[clamp(56px,8cqw,160px)]'
  if (n <= 26) return 'text-[clamp(48px,6.2cqw,124px)]'
  if (n <= 40) return 'text-[clamp(40px,4.8cqw,96px)]'
  return 'text-[clamp(32px,3.8cqw,76px)]'
}

/**
 * Starting letter-spacing of the reveal (0.4em for short names). Longer names start
 * tighter so the wide state does not wrap differently and reflow when it settles.
 */
function startSpacing(name: string): string {
  const n = name.length
  if (n <= 10) return '0.4em'
  if (n <= 16) return '0.2em'
  if (n <= 26) return '0.08em'
  return '0.05em'
}

const EASE = [0.16, 1, 0.3, 1] as const

export function WinnerReveal({ record, prizeName, animate = true, reducedMotion = false }: WinnerRevealProps) {
  const t = useT('draw')
  const { fullName, employeeId, department } = record.snapshot
  const meta = [employeeId, department].filter((v): v is string => !!v && v.trim() !== '').join(' · ')
  const play = animate && !reducedMotion
  const fade = animate // reduced motion still fades, without movement
  const d = (s: number) => (play ? s : reducedMotion && animate ? Math.min(s, 0.3) : 0)

  return (
    <div className="flex w-full flex-col items-center px-[6cqw] text-center">
      <p className="sr-only" aria-live="assertive">
        {t('winnerAnnouncement', { name: fullName, prize: prizeName })}
      </p>
      <motion.span
        aria-hidden
        className="block h-px w-[min(42cqw,640px)] origin-center bg-gradient-to-r from-transparent via-gold to-transparent"
        initial={play ? { scaleX: 0, opacity: 0 } : false}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.25, ease: EASE }}
      />
      <motion.h2
        data-testid="winner-name"
        className={cn(
          // No overflow clipping here: it would cut the glow into a visible box. Size tiers keep names to ≤ 2 lines.
          'my-[0.28em] max-w-full font-display leading-[1.08] font-semibold [text-wrap:balance] [overflow-wrap:anywhere]',
          nameSizeClass(fullName),
        )}
        initial={play ? { letterSpacing: startSpacing(fullName), opacity: 0, scale: 0.96 } : fade ? { opacity: 0 } : false}
        animate={{ letterSpacing: '0.02em', opacity: 1, scale: 1 }}
        transition={{ duration: play ? 0.9 : d(0.3), ease: EASE }}
        style={{ letterSpacing: '0.02em' }}
      >
        <GoldText className="[filter:drop-shadow(0_0_28px_rgb(245_217_142/0.28))]">{fullName}</GoldText>
      </motion.h2>
      <motion.span
        aria-hidden
        className="block h-px w-[min(42cqw,640px)] origin-center bg-gradient-to-r from-transparent via-gold to-transparent"
        initial={play ? { scaleX: 0, opacity: 0 } : false}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.25, ease: EASE }}
      />
      {meta ? (
        <motion.p
          className="mt-[clamp(14px,1.6cqw,30px)] text-[clamp(12px,1.05cqw,20px)] font-medium uppercase tracking-[0.35em] text-muted"
          initial={fade ? { opacity: 0, y: play ? 6 : 0 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: d(0.65), ease: 'easeOut' }}
        >
          {meta}
        </motion.p>
      ) : null}
      <motion.div
        data-testid="winner-confirmed"
        className="mt-[clamp(18px,2cqw,40px)] flex items-center gap-[0.75em] text-[clamp(11px,0.85cqw,16px)]"
        initial={fade ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: d(1.05), ease: 'easeOut' }}
      >
        <span className="flex size-[2em] items-center justify-center rounded-full border border-gold/70 text-gold">
          <Check aria-hidden className="size-[1.05em] stroke-[1.75]" />
        </span>
        <span className="font-medium uppercase tracking-[0.3em] text-champagne">{t('winnerConfirmed')}</span>
        <span aria-hidden className="h-[1em] w-px bg-line" />
        <span className="font-display text-[1.35em] text-gold tabular-nums">
          {t('sequenceNumber', { sequence: record.sequence })}
        </span>
      </motion.div>
    </div>
  )
}
