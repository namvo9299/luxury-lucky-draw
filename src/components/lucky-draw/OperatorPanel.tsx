import { useMemo } from 'react'
import { ArrowRight } from 'lucide-react'
import { Badge, Card, CardContent, CardHeader, CardTitle, Select, Slider, Switch, type BadgeVariant } from '@/components/common'
import { useT } from '@/i18n'
import { Link } from '@/router'
import { getEligibleParticipants, getPrizeProgress } from '@/services/draw'
import { getSoundEngine } from '@/services/sound'
import { useEventStore } from '@/store/eventStore'
import { usePrizeProgress, usePrizesSorted, useStagePrize } from '@/store/selectors'
import type { Prefs, PrizeStatus, RevealSpeed } from '@/types'
import { cn } from '@/utils/cn'
import { BatchSizeControl } from './BatchSizeControl'
import { SpinDurationControl, SpinMusicSwitch } from './SpinSettings'
import { latestBatchOf } from './drawSequence'
import { useDrawUiStore } from './drawUiStore'

const STATUS_KEY = {
  'not-started': 'statusNotStarted',
  'in-progress': 'statusInProgress',
  complete: 'statusComplete',
  disabled: 'statusDisabled',
} as const satisfies Record<PrizeStatus, string>

const STATUS_VARIANT: Record<PrizeStatus, BadgeVariant> = {
  'not-started': 'muted',
  'in-progress': 'primary',
  complete: 'success',
  disabled: 'muted',
}

/** Prize list: select the current prize (blocked while a draw animates). */
export function PrizeSelectorList() {
  const t = useT('draw')
  const data = useEventStore((s) => s.data)
  const drawInFlight = useEventStore((s) => s.drawInFlight)
  const animating = useDrawUiStore((s) => s.animating)
  const prizes = usePrizesSorted()
  const currentId = useStagePrize()?.id
  const locked = animating || drawInFlight

  const rows = useMemo(
    () =>
      prizes.map((prize) => ({
        prize,
        progress: getPrizeProgress(data, prize.id),
        eligible: getEligibleParticipants(data, prize.id).length,
      })),
    [prizes, data],
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('panelPrizes')}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y divide-line border-y border-line" data-testid="prize-list">
          {rows.map(({ prize, progress, eligible }) => {
            const current = prize.id === currentId
            const status = progress?.status ?? 'not-started'
            const dim = status === 'complete' || status === 'disabled'
            return (
              <li key={prize.id}>
                <button
                  type="button"
                  aria-pressed={current}
                  disabled={locked && !current}
                  onClick={() => {
                    if (!locked) useEventStore.getState().setCurrentPrize(prize.id)
                  }}
                  className={cn(
                    'relative flex min-h-14 w-full items-center gap-4 py-3 pr-2 pl-4 text-left transition-colors duration-200 ease-out',
                    'disabled:cursor-not-allowed',
                    current ? 'bg-primary/5' : 'hover:bg-fg/5',
                    dim && !current && 'opacity-70',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn('absolute inset-y-0 left-0 w-0.5 bg-primary transition-opacity', current ? 'opacity-100' : 'opacity-0')}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3">
                      <span className={cn('min-w-0 truncate font-display text-lg font-semibold', current ? 'text-primary' : 'text-fg')}>
                        {prize.name}
                      </span>
                      <Badge variant={STATUS_VARIANT[status]} className="shrink-0">
                        {t(STATUS_KEY[status])}
                      </Badge>
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                      <span className="tabular-nums">
                        {t('remainingShort', { remaining: progress?.remaining ?? 0, quantity: prize.quantity })}
                      </span>
                      <span aria-hidden className="h-3 w-px bg-line max-sm:hidden" />
                      <span className="tabular-nums">{t('eligibleCount', { count: eligible })}</span>
                      <span aria-hidden className="h-3 w-px bg-line max-sm:hidden" />
                      <span>{prize.eligibility === 'exclude-previous' ? t('ruleExclude') : t('ruleAllow')}</span>
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}

/** Batch size, sound, music, volume, spin time and reveal speed. */
export function PresentationSettings() {
  const t = useT('draw')
  const prefs = useEventStore((s) => s.data.prefs)
  const prize = useStagePrize()
  const progress = usePrizeProgress(prize?.id)
  const drawInFlight = useEventStore((s) => s.drawInFlight)
  const animating = useDrawUiStore((s) => s.animating)
  const update = (patch: Partial<Prefs>) => useEventStore.getState().updatePrefs(patch)

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('panelPresentation')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <BatchSizeControl
          remaining={progress?.remaining ?? 0}
          disabled={animating || drawInFlight || !prize || !prize.enabled}
        />
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="draw-sound" className="text-sm text-fg">
            {t('sound')}
          </label>
          <Switch
            id="draw-sound"
            checked={prefs.soundOn}
            onCheckedChange={(soundOn) => {
              getSoundEngine().unlock()
              update({ soundOn })
            }}
          />
        </div>
        <SpinMusicSwitch />
        <div className="flex flex-col gap-3">
          <span id="draw-volume-label" className="text-sm text-fg">
            {t('volume')}
          </span>
          <Slider
            aria-labelledby="draw-volume-label"
            min={0}
            max={100}
            step={5}
            value={[Math.round(prefs.volume * 100)]}
            disabled={!prefs.soundOn}
            onValueChange={([v]) => update({ volume: (v ?? 0) / 100 })}
          />
        </div>
        <SpinDurationControl />
        <div className="flex flex-col gap-2">
          <span id="draw-speed-label" className="text-sm text-fg">
            {t('revealSpeed')}
          </span>
          <Select
            aria-label={t('revealSpeed')}
            value={prefs.revealSpeed}
            onValueChange={(v) => update({ revealSpeed: v as RevealSpeed })}
            options={[
              { value: 'normal', label: t('speedNormal') },
              { value: 'fast', label: t('speedFast') },
            ]}
          />
        </div>
      </CardContent>
    </Card>
  )
}

/** Winners of the current prize's latest batch (hidden while a draw is being revealed). */
export function LastBatchCard() {
  const t = useT('draw')
  const winners = useEventStore((s) => s.data.winners)
  const drawInFlight = useEventStore((s) => s.drawInFlight)
  const animating = useDrawUiStore((s) => s.animating)
  const prize = useStagePrize()
  const batch = useMemo(() => latestBatchOf(winners, prize?.id), [winners, prize?.id])
  const hidden = animating || drawInFlight

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('panelLastBatch')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {hidden ? (
          <p className="text-sm text-muted">{t('drawing')}</p>
        ) : batch.length === 0 ? (
          <p className="text-sm text-muted">{t('lastBatchEmpty')}</p>
        ) : (
          <ol className="flex max-h-72 flex-col divide-y divide-line overflow-y-auto" data-testid="last-batch">
            {batch.map((w) => (
              <li key={w.id} className="flex items-baseline gap-3 py-2">
                <span className="w-10 shrink-0 font-display text-primary tabular-nums">
                  {t('sequenceNumber', { sequence: w.sequence })}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-fg">{w.snapshot.fullName}</span>
                  <span className="block truncate text-xs text-muted">
                    {[w.snapshot.employeeId, w.snapshot.department].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <Link
          to="/winners"
          className="inline-flex items-center gap-1.5 self-start text-sm text-primary pointer-coarse:min-h-11 transition-colors duration-200 hover:text-primary-strong"
        >
          {t('viewWinners')}
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </CardContent>
    </Card>
  )
}

const SHORTCUTS = [
  ['Space', 'shortcutDraw'],
  ['Enter', 'shortcutSkip'],
  ['← →', 'shortcutPrize'],
  ['F', 'shortcutFullscreen'],
  ['M', 'shortcutSound'],
] as const

export function ShortcutsCard() {
  const t = useT('draw')
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('shortcuts')}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 text-sm">
          {SHORTCUTS.map(([key, label]) => (
            <div key={key} className="contents">
              <dt>
                <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-control border border-line px-1.5 text-[11px] text-fg">
                  {key}
                </kbd>
              </dt>
              <dd className="text-muted">{t(label)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs leading-relaxed text-muted">{t('presentationHint')}</p>
      </CardContent>
    </Card>
  )
}
