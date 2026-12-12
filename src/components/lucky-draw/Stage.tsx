import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Info, Maximize, Minimize, Volume2, VolumeX } from 'lucide-react'
import { AmbientGlow, Button, Eyebrow, GoldText, ParticleBackground, toast } from '@/components/common'
import { useFullscreen } from '@/hooks/useFullscreen'
import { useHotkeys } from '@/hooks/useHotkeys'
import { useImageUrl } from '@/hooks/useImageUrl'
import { useT } from '@/i18n'
import { getEligibleParticipants } from '@/services/draw'
import { getSoundEngine } from '@/services/sound'
import { useEventStore } from '@/store/eventStore'
import { useCurrentPrize, useEligibleCount, usePrizeProgress, usePrizesSorted, useStagePrize } from '@/store/selectors'
import type { WinnerRecord } from '@/types'
import { cn } from '@/utils/cn'
import { BatchSizeControl } from './BatchSizeControl'
import { BatchSummary } from './BatchSummary'
import { Confetti } from './Confetti'
import { drawBlockMessage, drawBlockOf, drawErrorMessage } from './drawAvailability'
import { endPhaseFor, isAnimatingPhase, latestBatchOf, type DrawPhase } from './drawSequence'
import { clampBatchSize, useDrawUiStore } from './drawUiStore'
import { Roulette } from './Roulette'
import { sampleFillerNames } from './rouletteReel'
import { useDrawSequence } from './useDrawSequence'
import { WinnerReveal } from './WinnerReveal'

export interface StageProps {
  /** Audience view (/stage): hides operator-only controls. */
  presentation: boolean
  className?: string
}

interface StageView {
  phase: DrawPhase
  records: readonly WinnerRecord[]
  index: number
}

const IDLE_VIEW: StageView = { phase: 'idle', records: [], index: 0 }

function endView(records: readonly WinnerRecord[]): StageView {
  return records.length === 0
    ? IDLE_VIEW
    : { phase: endPhaseFor(records.length), records, index: records.length - 1 }
}

const ACTIVATABLE =
  'button, a[href], input, select, textarea, [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="option"], [role="menuitem"], [role="tab"], [role="slider"]'

function isKeyboardFocused(el: HTMLElement): boolean {
  try {
    return el.matches(':focus-visible')
  } catch {
    return false
  }
}

/**
 * Space/Enter on a control focused *by keyboard* keep their native meaning (useHotkeys has
 * already prevented the default, so activate the control ourselves) and return true.
 * After a mouse click the control is not :focus-visible, so the key stays a stage shortcut.
 */
function activateFocusedControl(e: KeyboardEvent): boolean {
  const target = e.target
  if (!(target instanceof HTMLElement) || target === document.body) return false
  const control = target.closest<HTMLElement>(ACTIVATABLE)
  if (!control || !isKeyboardFocused(control)) return false
  const role = control.getAttribute('role')
  if (role !== 'slider' && !(control as HTMLButtonElement).disabled) control.click()
  return true
}

function Corner({ className }: { className: string }) {
  return <span aria-hidden className={cn('pointer-events-none absolute size-[clamp(12px,1.1cqw,22px)] border-gold/80', className)} />
}

function QuietIconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="inline-flex size-[clamp(30px,2.1cqw,42px)] items-center justify-center rounded-sm text-muted/70 transition-colors duration-200 ease-out hover:bg-white/[0.04] hover:text-fg [&_svg]:size-[clamp(15px,1cqw,20px)] [&_svg]:stroke-[1.5]"
    >
      {children}
    </button>
  )
}

/** The draw stage: shared by the operator page (embedded) and the presentation page. */
export function Stage({ presentation, className }: StageProps) {
  const t = useT('draw')
  const reduced = useReducedMotion() ?? false
  const engine = useMemo(() => getSoundEngine(), [])

  const event = useEventStore((s) => s.data.event)
  const prefs = useEventStore((s) => s.data.prefs)
  const winners = useEventStore((s) => s.data.winners)
  const drawInFlight = useEventStore((s) => s.drawInFlight)
  /** The shown data came from another window (no local change since). */
  const adopted = useEventStore((s) => s.data === s.adoptedData)
  const prizes = usePrizesSorted()
  const currentPrize = useCurrentPrize()
  const stagePrize = useStagePrize()

  const batchSize = useDrawUiStore((s) => s.batchSize)
  const setBatchSize = useDrawUiStore((s) => s.setBatchSize)
  const welcomeDismissed = useDrawUiStore((s) => s.welcomeDismissed)
  const dismissWelcome = useDrawUiStore((s) => s.dismissWelcome)
  const setAnimating = useDrawUiStore((s) => s.setAnimating)

  const fullscreen = useFullscreen()
  const seq = useDrawSequence({ revealSpeed: prefs.revealSpeed, reducedMotion: reduced })
  const { start: startSequence, skip: skipSequence, animating } = seq
  const { phase, index, runId, skipped, records: seqRecords } = seq.state

  // A running reveal keeps its own prize on screen even if another window selects a different one.
  const prize = (animating ? prizes.find((p) => p.id === seqRecords[0]?.prizeId) : undefined) ?? stagePrize
  const progress = usePrizeProgress(prize?.id)
  const eligible = useEligibleCount(prize?.id)

  const [filler, setFiller] = useState<string[]>([])
  /** End-state records shown while a draw is being committed (hides the new result until the spin). */
  const [held, setHeld] = useState<readonly WinnerRecord[] | null>(null)
  const busyRef = useRef(false)

  const logoUrl = useImageUrl(event.logoImageId)
  const prizeImageUrl = useImageUrl(prize?.imageId)

  const remaining = progress?.remaining ?? 0
  const count = clampBatchSize(batchSize, remaining)
  const block = drawBlockOf({ prize, progress, eligible, count })
  const showWelcome = event.showWelcome && !welcomeDismissed
  const busy = animating || drawInFlight || held !== null
  const canDraw = !block && !busy

  const latestBatch = useMemo(() => latestBatchOf(winners, prize?.id), [winners, prize?.id])
  const view: StageView = animating
    ? { phase, records: seqRecords, index }
    : held !== null
      ? endView(held)
      : endView(latestBatch)
  const viewBatchId = view.records[0]?.batchId
  // Animate end states only when they come from this page's own sequence (never after a refresh).
  const animateEnd = runId > 0 && !skipped && seqRecords[0]?.batchId === viewBatchId

  // ---------------------------------------------------------------- effects

  useEffect(() => {
    engine.setEnabled(prefs.soundOn)
    engine.setVolume(prefs.volume)
  }, [engine, prefs.soundOn, prefs.volume])

  useEffect(() => () => engine.stopRoll(), [engine])

  useEffect(() => {
    setAnimating(animating)
  }, [animating, setAnimating])
  useEffect(() => () => setAnimating(false), [setAnimating])

  // Pick a prize when none is selected (or the selected one was deleted). For data adopted from
  // another window the pick is only shown: saving it could conflict with that window's next edit.
  useEffect(() => {
    if (currentPrize || !stagePrize) return
    const s = useEventStore.getState()
    if (s.data !== s.adoptedData) s.setCurrentPrize(stagePrize.id)
  }, [currentPrize, stagePrize])

  // A batch drawn in another window is shown even when the welcome view is still up here.
  const winnersRef = useRef(winners)
  useEffect(() => {
    const previous = winnersRef.current
    winnersRef.current = winners
    const last = winners.at(-1)
    if (adopted && last && !previous.some((w) => w.id === last.id)) dismissWelcome()
  }, [adopted, winners, dismissWelcome])

  // Sound follows the sequence.
  const prevRef = useRef({ phase: 'idle' as DrawPhase, index: 0, runId: 0 })
  useEffect(() => {
    const prev = prevRef.current
    prevRef.current = { phase, index, runId }
    if (phase === 'spinning' && runId !== prev.runId) {
      engine.playStart()
      engine.startRoll()
      return
    }
    if (prev.phase === 'spinning' && phase !== 'spinning') engine.stopRoll()
    if (phase === 'revealing' && (prev.phase !== 'revealing' || prev.index !== index)) engine.playReveal()
    if ((phase === 'confirmed' || phase === 'summary') && isAnimatingPhase(prev.phase) && prev.runId === runId) {
      if (prev.phase === 'spinning') engine.playReveal()
      engine.playCelebrate()
    }
  }, [engine, phase, index, runId])

  // Confetti on landing and on the batch summary (never on restore).
  const confettiKey =
    runId > 0 && ((phase === 'revealing' && index === 0) || (phase === 'summary' && !skipped)) ? `${runId}-${phase}` : null

  // ---------------------------------------------------------------- actions

  async function handleDraw() {
    engine.unlock()
    if (showWelcome) {
      dismissWelcome()
      return
    }
    if (busyRef.current || !canDraw || !prize) return
    busyRef.current = true
    setHeld(latestBatch)
    try {
      const store = useEventStore.getState()
      // Pre-draw snapshot of the eligible pool: decorative roulette filler only.
      const names = sampleFillerNames(getEligibleParticipants(store.data, prize.id).map((p) => p.fullName))
      if (!currentPrize) store.setCurrentPrize(prize.id)
      const result = await store.draw(prize.id, count)
      if (!result.ok) {
        toast.error(drawErrorMessage(t, result.error))
        return
      }
      if (result.persistError !== undefined) toast.error(t('persistErrorToast'), { persistent: true })
      dismissWelcome()
      setFiller(names)
      startSequence(result.records)
    } catch {
      toast.error(t('errDrawFailed'))
    } finally {
      setHeld(null)
      busyRef.current = false
    }
  }

  function toggleSound() {
    engine.unlock()
    useEventStore.getState().updatePrefs({ soundOn: !useEventStore.getState().data.prefs.soundOn })
  }

  function switchPrize(dir: 1 | -1) {
    if (busy || busyRef.current || prizes.length === 0) return
    const from = prize ? prizes.findIndex((p) => p.id === prize.id) : dir === 1 ? -1 : prizes.length
    for (let i = from + dir; i >= 0 && i < prizes.length; i += dir) {
      const next = prizes[i]
      if (next?.enabled) {
        useEventStore.getState().setCurrentPrize(next.id)
        return
      }
    }
  }

  useHotkeys({
    ' ': (e) => {
      if (activateFocusedControl(e)) return
      void handleDraw()
    },
    Enter: (e) => {
      if (activateFocusedControl(e)) return
      if (animating) skipSequence()
    },
    f: () => fullscreen.toggle(),
    m: () => toggleSound(),
    ArrowLeft: () => switchPrize(-1),
    ArrowRight: () => switchPrize(1),
  })

  // ---------------------------------------------------------------- render

  const prizeName = prize?.name ?? ''
  const prizeLine = [prize?.value, prize?.description].filter((v) => !!v && v.trim() !== '').join(' — ')
  const showBlock = block !== null && !busy && !showWelcome

  let centerKey: string
  let center: ReactNode
  if (showWelcome && !animating) {
    centerKey = 'welcome'
    center = (
      <div className="flex flex-col items-center px-[6cqw] text-center">
        {logoUrl ? (
          <img src={logoUrl} alt={t('logoAlt')} className="mb-[clamp(16px,2cqw,40px)] max-h-[clamp(48px,6cqw,120px)] w-auto object-contain" />
        ) : null}
        <h2 className="font-display text-[clamp(56px,7cqw,140px)] leading-[1.05] font-semibold [text-wrap:balance]">
          <GoldText>{event.name}</GoldText>
        </h2>
        {event.welcomeMessage ? (
          <p className="mt-[clamp(14px,1.6cqw,32px)] max-w-[60cqw] text-[clamp(15px,1.45cqw,28px)] leading-relaxed text-fg/80 [text-wrap:balance]">
            {event.welcomeMessage}
          </p>
        ) : null}
        <p className="mt-[clamp(20px,2.6cqw,52px)] text-[clamp(10px,0.8cqw,15px)] uppercase tracking-[0.35em] text-muted">
          {t('pressSpaceToBegin')}
        </p>
      </div>
    )
  } else if (view.phase === 'spinning') {
    centerKey = `spin-${runId}`
    center = (
      <Roulette
        names={filler}
        winnerName={view.records[0]?.snapshot.fullName ?? ''}
        durationMs={seq.state.timing.spinMs}
        reducedMotion={reduced}
        onRate={engine.setRollRate}
      />
    )
  } else if (view.phase === 'summary') {
    centerKey = `summary-${viewBatchId}`
    center = <BatchSummary records={view.records} prizeName={view.records[0]?.prizeName ?? prizeName} animate={animateEnd} />
  } else if (view.phase === 'revealing' || view.phase === 'confirmed') {
    const record = view.records[view.index]
    const multi = view.records.length > 1
    centerKey = `reveal-${record?.id}`
    center = record ? (
      <div className="flex w-full flex-col items-center">
        {multi ? (
          <p className="mb-[clamp(10px,1.2cqw,24px)] text-[clamp(10px,0.8cqw,15px)] uppercase tracking-[0.35em] text-muted">
            {t('winnerProgress', { current: view.index + 1, total: view.records.length })}
          </p>
        ) : null}
        <WinnerReveal
          record={record}
          prizeName={record.prizeName}
          animate={animating || animateEnd}
          reducedMotion={reduced}
        />
      </div>
    ) : null
  } else {
    centerKey = `idle-${prize?.id ?? 'none'}`
    center = prize ? (
      <div className="flex flex-col items-center px-[6cqw] text-center">
        <h2 className="font-display text-[clamp(52px,6.6cqw,128px)] leading-[1.05] font-semibold [text-wrap:balance]">
          <GoldText>{prize.name}</GoldText>
        </h2>
        <span aria-hidden className="mt-[clamp(16px,2cqw,36px)] block h-px w-[min(26cqw,380px)] bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
        <p className="mt-[clamp(16px,2cqw,36px)] text-[clamp(10px,0.8cqw,15px)] uppercase tracking-[0.35em] text-muted">
          {t('pressSpaceToDraw')}
        </p>
      </div>
    ) : (
      <p className="font-display text-[clamp(28px,3cqw,56px)] text-champagne/80">{t('selectPrizePrompt')}</p>
    )
  }

  // Winners already revealed in a running batch (the growing list).
  const revealedSoFar = view.phase === 'revealing' && view.records.length > 1 ? view.records.slice(0, view.index) : []

  return (
    <section
      aria-label={t('stageLabel')}
      data-phase={view.phase}
      className={cn('@container relative isolate h-full w-full overflow-hidden bg-ink text-fg', className)}
    >
      <ParticleBackground density={presentation ? 0.6 : 0.4} />
      <AmbientGlow className="h-[72%]" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 75% 70% at 50% 50%, transparent 45%, rgb(0 0 0 / 0.55))' }}
      />
      <Confetti fireKey={confettiKey} disabled={reduced} />

      {/* Frame with corner ornaments, inset 24px. */}
      <div className="absolute inset-6 border border-gold-dark/45">
        <Corner className="-top-px -left-px border-t border-l" />
        <Corner className="-top-px -right-px border-t border-r" />
        <Corner className="-bottom-px -left-px border-b border-l" />
        <Corner className="-right-px -bottom-px border-r border-b" />

        <div className="relative grid h-full grid-rows-[auto_minmax(0,1fr)_auto] p-[clamp(16px,2.1cqw,44px)]">
          {/* Top row */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-6">
            <div className="flex min-w-0 items-center gap-[clamp(10px,1cqw,20px)]">
              {logoUrl ? (
                <img src={logoUrl} alt={t('logoAlt')} className="max-h-[clamp(32px,2.9cqw,56px)] w-auto max-w-[10cqw] object-contain" />
              ) : null}
              <div className="min-w-0">
                <p className="truncate text-[clamp(10px,0.72cqw,14px)] font-medium uppercase tracking-[0.3em] text-champagne">
                  {event.name}
                </p>
                {event.subtitle ? (
                  <p className="mt-[0.4em] truncate text-[clamp(10px,0.72cqw,14px)] text-muted">{event.subtitle}</p>
                ) : null}
              </div>
            </div>

            <div className="flex max-w-[44cqw] flex-col items-center text-center">
              {prize ? (
                <>
                  <Eyebrow className="text-[clamp(10px,0.8cqw,15px)]" data-testid="stage-prize">
                    {prize.name}
                  </Eyebrow>
                  {prizeLine ? (
                    <p className="mt-[0.5em] line-clamp-1 font-display text-[clamp(14px,1.15cqw,22px)] text-fg/85">{prizeLine}</p>
                  ) : null}
                  <p className="mt-[0.45em] text-[clamp(10px,0.7cqw,13px)] tracking-[0.15em] text-muted" data-testid="stage-remaining">
                    {t('remainingOf', { remaining, quantity: prize.quantity })}
                  </p>
                </>
              ) : null}
            </div>

            <div className="flex items-start justify-end gap-1">
              <QuietIconButton label={prefs.soundOn ? t('muteSound') : t('unmuteSound')} onClick={toggleSound}>
                {prefs.soundOn ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
              </QuietIconButton>
              {fullscreen.isSupported ? (
                <QuietIconButton
                  label={fullscreen.isFullscreen ? t('exitFullscreen') : t('enterFullscreen')}
                  onClick={fullscreen.toggle}
                >
                  {fullscreen.isFullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
                </QuietIconButton>
              ) : null}
            </div>
          </div>

          {/* Center band */}
          <div className="relative flex min-h-0 flex-col items-center justify-center">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={centerKey}
                className="flex max-h-full w-full items-center justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0.12 : 0.22, ease: 'easeOut' }}
              >
                {center}
              </motion.div>
            </AnimatePresence>
            {revealedSoFar.length > 0 ? (
              <ul className="absolute inset-x-0 bottom-[1.2cqw] flex flex-wrap justify-center gap-x-[2.2cqw] gap-y-2 px-[4cqw]" data-testid="revealed-list">
                {revealedSoFar.map((r) => (
                  <motion.li
                    key={r.id}
                    initial={{ opacity: 0, y: reduced ? 0 : 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                    className="flex items-baseline gap-2 text-[clamp(12px,1cqw,19px)]"
                  >
                    <span className="font-display text-gold tabular-nums">{t('sequenceNumber', { sequence: r.sequence })}</span>
                    <span className="font-display text-champagne">{r.snapshot.fullName}</span>
                  </motion.li>
                ))}
              </ul>
            ) : null}
          </div>

          {/* Bottom row */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-6">
            <div className="min-w-0">
              {prizeImageUrl ? (
                <div className="inline-block border border-gold/40 bg-ink/60 p-[clamp(4px,0.35cqw,8px)]">
                  <img
                    src={prizeImageUrl}
                    alt={prizeName}
                    className="block max-h-[clamp(56px,7.5cqw,150px)] max-w-[clamp(80px,11cqw,220px)] object-contain"
                  />
                </div>
              ) : null}
            </div>

            <div className="flex flex-col items-center gap-[clamp(10px,1cqw,18px)]">
              {showBlock && block ? (
                <div
                  role="status"
                  data-testid="draw-block"
                  className="flex max-w-[52cqw] items-center gap-3 rounded-sm border border-gold-dark/70 bg-ink/75 px-[clamp(12px,1.1cqw,20px)] py-[clamp(6px,0.55cqw,10px)] text-[clamp(11px,0.78cqw,15px)] text-champagne/90 backdrop-blur-sm"
                >
                  <Info aria-hidden className="size-[1.15em] shrink-0 text-gold stroke-[1.5]" />
                  <span>{drawBlockMessage(t, block)}</span>
                  {block.reason === 'insufficient' ? (
                    <button
                      type="button"
                      onClick={() => setBatchSize(block.available)}
                      className="shrink-0 border-l border-line pl-3 text-gold underline-offset-4 transition-colors duration-200 hover:text-champagne hover:underline"
                    >
                      {t('drawAvailable', { available: block.available })}
                    </button>
                  ) : null}
                </div>
              ) : null}
              <div className="flex items-center gap-3">
                <Button
                  variant="solid"
                  size="lg"
                  aria-keyshortcuts="Space"
                  disabled={!showWelcome && !canDraw}
                  loading={drawInFlight}
                  onClick={(e) => {
                    // Drop mouse focus: the button is disabled during the spin and would swallow Enter (skip).
                    if (e.detail > 0) e.currentTarget.blur()
                    void handleDraw()
                  }}
                  data-testid="draw-button"
                  className="h-[clamp(44px,3.3cqw,64px)] min-w-[clamp(160px,12cqw,260px)] px-[clamp(22px,2.2cqw,44px)] text-[clamp(12px,0.8cqw,16px)] tracking-[0.3em] shadow-[0_0_40px_rgb(212_175_55/0.12)]"
                >
                  <span>{count > 1 && !showWelcome ? t('drawCount', { count }) : t('drawButton')}</span>
                  <kbd
                    aria-hidden
                    className="ml-1 rounded-[2px] border border-ink/25 px-1.5 py-0.5 font-sans text-[0.72em] tracking-[0.12em] text-ink/70 normal-case"
                  >
                    {t('kbdSpace')}
                  </kbd>
                </Button>
                {!presentation && animating ? (
                  <Button variant="ghost" size="md" onClick={skipSequence}>
                    {t('skip')}
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="flex justify-end">
              {!presentation ? (
                <BatchSizeControl remaining={remaining} disabled={busy || !prize || !prize.enabled} className="items-end text-right" />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
