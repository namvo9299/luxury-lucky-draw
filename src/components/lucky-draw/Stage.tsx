import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight, Info, Maximize, Minimize, SkipForward, Volume2, VolumeX } from 'lucide-react'
import { Button, toast } from '@/components/common'
import { useFullscreen } from '@/hooks/useFullscreen'
import { useHotkeys } from '@/hooks/useHotkeys'
import { useImageUrl } from '@/hooks/useImageUrl'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useSpinMusic } from '@/hooks/useSpinMusic'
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
import { useBoxSize } from './measure'
import { HalfWheel, type HalfWheelMode } from './HalfWheel'
import { IdleHub } from './Hub'
import { sampleFillerNames } from './rouletteReel'
import { useDrawSequence } from './useDrawSequence'
import { wheelLayout } from './wheelGeometry'
import { WinnerReveal } from './WinnerReveal'

export interface StageProps {
  /** Audience view (/stage): hides operator-only controls. */
  presentation: boolean
  /**
   * Shown first in the header (the way out of the presentation). With the classes `peer/exit` and
   * `data-over` it may lie over the event name, which then fades.
   */
  headerStart?: ReactNode
  className?: string
}

interface StageView {
  phase: DrawPhase
  records: readonly WinnerRecord[]
  index: number
}

/** The prize image goes above the wheel when this much height is free there. */
const MIN_IMAGE_ROOM = 110
/** The wheel then moves up only into what is free beyond this. */
const IMAGE_ROOM = 170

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

const WHEEL_MODE: Record<DrawPhase, HalfWheelMode> = {
  idle: 'idle',
  spinning: 'spinning',
  revealing: 'landed',
  confirmed: 'landed',
  summary: 'landed',
}

/** A shuffled sample of the eligible names; the same array until the eligible names change. */
function useWheelNames(prizeId: string | undefined): readonly string[] {
  const data = useEventStore((s) => s.data)
  const pool = useMemo(
    () => (prizeId === undefined ? '' : getEligibleParticipants(data, prizeId).map((p) => p.fullName).join('\n')),
    [data, prizeId],
  )
  return useMemo(() => sampleFillerNames(pool.split('\n')), [pool])
}

interface QuietIconButtonProps {
  label: string
  onClick: () => void
  disabled?: boolean
  className?: string
  children: ReactNode
}

function QuietIconButton({ label, onClick, disabled, className, children }: QuietIconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={(e) => {
        // Drop mouse focus: a focused button that becomes disabled would swallow the shortcut keys.
        if (e.detail > 0) e.currentTarget.blur()
        onClick()
      }}
      className={cn(
        'inline-flex size-[clamp(36px,2.4cqw,46px)] shrink-0 items-center justify-center rounded-control text-muted transition-colors duration-200 ease-out',
        'hover:bg-fg/5 hover:text-fg disabled:pointer-events-none disabled:opacity-30 pointer-coarse:size-11',
        '[&_svg]:size-[clamp(18px,1.15cqw,22px)] [&_svg]:stroke-[1.75]',
        className,
      )}
    >
      {children}
    </button>
  )
}

/** Chips of the winners revealed so far; keeps the newest in sight. */
function RevealedList({ records, reducedMotion }: { records: readonly WinnerRecord[]; reducedMotion: boolean }) {
  const t = useT('draw')
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [records.length])
  if (records.length === 0) return null
  return (
    <ul
      ref={listRef}
      data-testid="revealed-list"
      className="flex min-w-0 flex-1 gap-2 overflow-x-auto overscroll-x-contain [mask-image:linear-gradient(to_right,transparent,black_12px,black_calc(100%-12px),transparent)] px-3 [scrollbar-width:none]"
    >
      {records.map((r) => (
        <motion.li
          key={r.id}
          initial={{ opacity: 0, x: reducedMotion ? 0 : 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="flex shrink-0 items-baseline gap-[0.45em] rounded-control bg-surface-2 px-[0.75em] py-[0.35em] text-[clamp(13px,min(1cqw,1.8cqh),18px)] leading-snug whitespace-nowrap"
        >
          <span className="font-display font-bold text-primary tabular-nums">{t('sequenceNumber', { sequence: r.sequence })}</span>
          <span className="font-medium text-fg">{r.snapshot.fullName}</span>
        </motion.li>
      ))}
    </ul>
  )
}

/** The draw stage: shared by the operator page (embedded) and the presentation page. */
export function Stage({ presentation, headerStart, className }: StageProps) {
  const t = useT('draw')
  const reduced = useReducedMotion() ?? false
  const engine = useMemo(() => getSoundEngine(), [])
  const coarse = useMediaQuery('(pointer: coarse)')
  const stageRef = useRef<HTMLElement>(null)
  const { size: wheelArea, attach: attachWheelArea } = useBoxSize()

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
  const seq = useDrawSequence({ revealSpeed: prefs.revealSpeed, spinSeconds: prefs.spinSeconds, reducedMotion: reduced })
  const { start: startSequence, skip: skipSequence, animating } = seq
  const { phase, index, runId, skipped, records: seqRecords } = seq.state

  // A running reveal keeps its own prize on screen even if another window selects a different one.
  const prize = (animating ? prizes.find((p) => p.id === seqRecords[0]?.prizeId) : undefined) ?? stagePrize
  const progress = usePrizeProgress(prize?.id)
  const eligible = useEligibleCount(prize?.id)
  const poolNames = useWheelNames(prize?.id)

  const [filler, setFiller] = useState<readonly string[]>([])
  /** What the stage shows while a draw is being committed (hides the new result until the spin). */
  const [held, setHeld] = useState<{ records: readonly WinnerRecord[]; names: readonly string[] } | null>(null)
  const busyRef = useRef(false)

  const logoUrl = useImageUrl(event.logoImageId)
  const backgroundUrl = useImageUrl(event.backgroundImageId)
  const prizeImageUrl = useImageUrl(prize?.imageId)

  const remaining = progress?.remaining ?? 0
  const count = clampBatchSize(batchSize, remaining)
  const block = drawBlockOf({ prize, progress, eligible, count })
  const showWelcome = event.showWelcome && !welcomeDismissed
  const busy = animating || drawInFlight || held !== null
  const canDraw = !block && !busy

  const enabledPrizes = prizes.filter((p) => p.enabled || p.id === prize?.id)
  const prizeAt = enabledPrizes.findIndex((p) => p.id === prize?.id)

  const latestBatch = useMemo(() => latestBatchOf(winners, prize?.id), [winners, prize?.id])
  const view: StageView = animating
    ? { phase, records: seqRecords, index }
    : held !== null
      ? endView(held.records)
      : endView(latestBatch)
  const viewBatchId = view.records[0]?.batchId
  // Animate end states only when they come from this page's own sequence (never after a refresh).
  const animateEnd = runId > 0 && !skipped && seqRecords[0]?.batchId === viewBatchId

  // ---------------------------------------------------------------- effects

  useEffect(() => {
    engine.setEnabled(prefs.soundOn)
    engine.setVolume(prefs.volume)
  }, [engine, prefs.soundOn, prefs.volume])

  useSpinMusic(prefs.musicOn && prefs.soundOn)

  useEffect(
    () => () => {
      engine.stopRoll()
      engine.stopMusic()
    },
    [engine],
  )

  // The held phase counts too: other cards must not show the new result between commit and spin.
  const revealing = animating || held !== null
  useEffect(() => {
    setAnimating(revealing)
  }, [revealing, setAnimating])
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
      engine.startMusic()
      return
    }
    if (prev.phase === 'spinning' && phase !== 'spinning') {
      engine.stopRoll()
      engine.stopMusic()
    }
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
    setHeld({ records: latestBatch, names: poolNames })
    try {
      const store = useEventStore.getState()
      // Pre-draw snapshot of the eligible pool: decorative wheel names only.
      const names = sampleFillerNames(getEligibleParticipants(store.data, prize.id).map((p) => p.fullName))
      if (!currentPrize) store.setCurrentPrize(prize.id)
      const result = await store.draw(prize.id, count)
      if (!result.ok) {
        toast.error(drawErrorMessage(t, result.error))
        return
      }
      if (result.persistError !== undefined) toast.error(t('persistErrorToast'), { persistent: true })
      dismissWelcome()
      // A wheel that stands still (reduced motion) must not be relabelled in sight.
      setFiller(reduced ? poolNames : names)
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

  /** The burst starts at the wheel's pointer. */
  function pointerPosition() {
    const rect = stageRef.current?.querySelector('[data-part="pointer"]')?.getBoundingClientRect()
    return rect ? { x: rect.left + rect.width / 2, y: rect.bottom } : undefined
  }

  // ---------------------------------------------------------------- render

  const prizeName = prize?.name ?? ''
  const prizeLine = [prize?.value, prize?.description].filter((v) => !!v && v.trim() !== '').join(' — ')
  const welcome = showWelcome && !animating
  const record = view.phase === 'summary' ? undefined : view.records[view.index]
  const multi = view.records.length > 1

  // Winners already revealed in a running batch (the growing list).
  const revealedSoFar = view.phase === 'revealing' && multi ? view.records.slice(0, view.index) : []
  const showSkip = animating && (!presentation || coarse)
  const showBatch = !presentation || coarse
  const status = block && !busy && !showWelcome ? 'block' : animating && (showSkip || multi) ? 'progress' : null

  const startHint = welcome
    ? t(coarse ? 'tapToBegin' : 'pressSpaceToBegin')
    : t(coarse ? 'tapToDraw' : 'pressSpaceToDraw')

  // A tall stage leaves room above the wheel: the prize image goes there instead of into the hub.
  // Decided by the id, not the loaded URL, so the wheel does not move when the image arrives.
  const imageAbove = !!prize?.imageId && wheelLayout(wheelArea.width, wheelArea.height, Infinity).above >= MIN_IMAGE_ROOM
  const minAbove = imageAbove ? IMAGE_ROOM : 0

  let hub: ReactNode = null
  if (view.phase === 'revealing' || view.phase === 'confirmed') {
    hub = record ? (
      <WinnerReveal
        key={record.id}
        record={record}
        progress={multi ? t('winnerProgress', { current: view.index + 1, total: view.records.length }) : undefined}
        animate={animating || animateEnd}
        reducedMotion={reduced}
      />
    ) : null
  } else if (view.phase === 'idle') {
    hub = prize ? (
      <IdleHub
        key={prize.id}
        title={prize.name}
        value={prize.value?.trim() || prize.description?.trim() || undefined}
        hint={block ? undefined : startHint}
        imageUrl={imageAbove ? undefined : prizeImageUrl}
      />
    ) : (
      <IdleHub title={t('selectPrizePrompt')} />
    )
  }

  /** Views that cover the wheel. */
  let coverKey: string | null = null
  let cover: ReactNode = null
  if (welcome) {
    coverKey = 'welcome'
    cover = (
      <div className="flex max-h-full w-full flex-col items-center gap-[clamp(8px,2.6cqh,36px)] overflow-y-auto px-[6cqw] py-4 text-center">
        {logoUrl ? (
          <img src={logoUrl} alt={t('logoAlt')} className="max-h-[clamp(40px,14cqh,170px)] max-w-[60cqw] shrink-0 object-contain" />
        ) : null}
        <h2 className="font-display text-[clamp(28px,min(8.4cqw,11cqh),128px)] leading-[1.14] font-bold text-fg [overflow-wrap:anywhere] [text-wrap:balance]">
          {event.name}
        </h2>
        {event.welcomeMessage ? (
          <p className="max-w-[min(100%,46em)] text-[clamp(15px,min(3.6cqw,2.9cqh),32px)] leading-relaxed text-fg [text-wrap:balance]">
            {event.welcomeMessage}
          </p>
        ) : null}
        <p className="text-[clamp(13px,min(2.4cqw,1.9cqh),20px)] text-muted">{startHint}</p>
      </div>
    )
  } else if (view.phase === 'summary') {
    coverKey = `summary-${viewBatchId}`
    cover = (
      <BatchSummary
        records={view.records}
        prizeName={view.records[0]?.prizeName ?? prizeName}
        animate={animateEnd}
        reducedMotion={reduced}
      />
    )
  }

  const prizeSwitch = (dir: 1 | -1) => (
    <QuietIconButton
      label={dir === 1 ? t('nextPrize') : t('previousPrize')}
      disabled={busy || !enabledPrizes[prizeAt + dir]}
      onClick={() => switchPrize(dir)}
      // The operator page has the prize list; a narrow stage always gets the buttons.
      className={presentation ? undefined : 'hidden @max-[640px]/stage:inline-flex'}
    >
      {dir === 1 ? <ChevronRight aria-hidden /> : <ChevronLeft aria-hidden />}
    </QuietIconButton>
  )

  return (
    <section
      ref={stageRef}
      aria-label={t('stageLabel')}
      data-phase={view.phase}
      className={cn(
        // Three bands: header, wheel, control bar. A low stage (phone held sideways) keeps each on one slim row.
        'relative isolate grid h-full w-full touch-manipulation grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-canvas text-fg [container:stage/size]',
        className,
      )}
    >
      {backgroundUrl ? (
        <img src={backgroundUrl} alt="" data-testid="stage-background" className="absolute inset-0 -z-10 size-full object-cover" />
      ) : null}
      <p className="sr-only" aria-live="assertive">
        {record && !welcome && view.phase !== 'spinning'
          ? t('winnerAnnouncement', { name: record.snapshot.fullName, prize: record.prizeName })
          : ''}
      </p>

      <header
        className={cn(
          'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-4',
          // Keeps the texts readable on any photo.
          backgroundUrl && 'bg-surface/90',
          'pt-[max(clamp(10px,1.9cqh,22px),var(--safe-top,0px))] pr-[max(clamp(12px,2cqw,40px),var(--safe-right,0px))] pb-[clamp(4px,1cqh,12px)] pl-[max(clamp(12px,2cqw,40px),var(--safe-left,0px))]',
          '@max-[640px]/stage:grid-cols-[minmax(0,1fr)_auto] @max-[640px]/stage:gap-y-1.5',
          '[@container_stage_(max-height:439.98px)]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] [@container_stage_(max-height:439.98px)]:pt-[max(2px,var(--safe-top,0px))] [@container_stage_(max-height:439.98px)]:pb-0',
        )}
      >
        <div className="relative flex min-w-0 items-center gap-[clamp(8px,1cqw,20px)]">
          {headerStart}
          {logoUrl && !welcome ? (
            <img
              src={logoUrl}
              alt={t('logoAlt')}
              className="max-h-[clamp(32px,5cqh,60px)] w-auto max-w-[min(12cqw,96px)] shrink-0 object-contain transition-opacity duration-300 peer-data-over/exit:opacity-0 peer-focus-visible/exit:opacity-0"
            />
          ) : null}
          <div className={cn(
              'min-w-0 transition-opacity duration-300 peer-data-over/exit:opacity-0 peer-focus-visible/exit:opacity-0',
              welcome && 'invisible',
            )}>
            <p className="truncate text-[clamp(14px,1.05cqw,20px)] leading-snug font-semibold text-fg">{event.name}</p>
            {event.subtitle ? (
              <p className="truncate text-[clamp(12px,0.85cqw,16px)] leading-snug text-muted [@container_stage_(max-height:439.98px)]:hidden">
                {event.subtitle}
              </p>
            ) : null}
          </div>
        </div>

        <div
          className={cn(
            'flex max-w-[52cqw] min-w-0 items-center justify-center gap-[clamp(4px,0.8cqw,16px)]',
            '@max-[640px]/stage:order-last @max-[640px]/stage:col-span-2 @max-[640px]/stage:max-w-none @max-[640px]/stage:justify-between',
            '[@container_stage_(max-height:439.98px)]:order-none [@container_stage_(max-height:439.98px)]:col-span-1 [@container_stage_(max-height:439.98px)]:justify-center',
            welcome && 'invisible',
          )}
        >
          {prize ? (
            <>
              {prizeSwitch(-1)}
              <div className="flex min-w-0 flex-col items-center text-center [@container_stage_(max-height:439.98px)]:flex-row [@container_stage_(max-height:439.98px)]:gap-2.5">
                <p
                  className="max-w-full truncate font-display text-[clamp(18px,min(1.9cqw,3.4cqh),36px)] leading-tight font-bold text-primary @max-[640px]/stage:text-[22px] [@container_stage_(max-width:639.98px)_and_(min-height:700px)]:line-clamp-2 [@container_stage_(max-width:639.98px)_and_(min-height:700px)]:text-[28px] [@container_stage_(max-width:639.98px)_and_(min-height:700px)]:text-balance [@container_stage_(max-width:639.98px)_and_(min-height:700px)]:whitespace-normal [@container_stage_(max-height:439.98px)]:text-[17px]"
                  data-testid="stage-prize"
                >
                  {prize.name}
                </p>
                <p className="flex max-w-full items-center gap-[0.7em] text-[clamp(12px,min(0.95cqw,1.7cqh),18px)] leading-normal text-muted [@container_stage_(max-height:439.98px)]:text-xs">
                  {prizeLine ? (
                    <>
                      <span className="min-w-0 truncate @max-[880px]/stage:hidden [@container_stage_(max-height:439.98px)]:hidden">
                        {prizeLine}
                      </span>
                      <span
                        aria-hidden
                        className="size-1 shrink-0 rounded-full bg-muted/60 @max-[880px]/stage:hidden [@container_stage_(max-height:439.98px)]:hidden"
                      />
                    </>
                  ) : null}
                  <span className="shrink-0 tabular-nums" data-testid="stage-remaining">
                    {t('remainingOf', { remaining, quantity: prize.quantity })}
                  </span>
                </p>
              </div>
              {prizeSwitch(1)}
            </>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-1">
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
      </header>

      <div ref={attachWheelArea} className="relative min-h-0 min-w-0 overflow-hidden">
        {imageAbove && prizeImageUrl && !welcome ? (
          <div className="absolute inset-x-0 top-0 flex items-center justify-center p-3" style={{ height: wheelLayout(wheelArea.width, wheelArea.height, minAbove).above }}>
            <img src={prizeImageUrl} alt="" className="max-h-full max-w-[80%] rounded-card object-contain" />
          </div>
        ) : null}
        {/* One wheel for the whole visit: it keeps turning from draw to draw. */}
        {welcome ? null : (
          <HalfWheel
            // The cover lets the photo through, so the wheel must not show below it.
            className={cn('transition-opacity duration-200', backgroundUrl && coverKey && 'opacity-0')}
            mode={WHEEL_MODE[view.phase]}
            names={animating ? filler : (held?.names ?? poolNames)}
            winnerName={view.records[view.index]?.snapshot.fullName}
            spinKey={runId}
            durationMs={seq.state.timing.spinMs}
            reducedMotion={reduced}
            onRate={engine.setRollRate}
            minAbove={minAbove}
          >
            {hub}
          </HalfWheel>
        )}
        <AnimatePresence initial={false}>
          {coverKey ? (
            <motion.div
              key={coverKey}
              className={cn('absolute inset-0 flex items-center justify-center', backgroundUrl ? 'bg-canvas/90' : 'bg-canvas')}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.12 : 0.22, ease: 'easeOut' }}
            >
              {cover}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <div
        className={cn(
          'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-[clamp(12px,1.6cqw,32px)] border-t border-line bg-surface',
          'pt-[clamp(10px,1.8cqh,20px)] pr-[max(clamp(12px,2cqw,40px),var(--safe-right,0px))] pb-[max(clamp(10px,1.8cqh,20px),var(--safe-bottom,0px))] pl-[max(clamp(12px,2cqw,40px),var(--safe-left,0px))]',
          '@max-[640px]/stage:grid-cols-1 @max-[640px]/stage:gap-y-2.5',
          '[@container_stage_(max-height:439.98px)]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] [@container_stage_(max-height:439.98px)]:pt-1.5 [@container_stage_(max-height:439.98px)]:pb-[max(6px,var(--safe-bottom,0px))]',
        )}
      >
        {/* Notice, or the running batch with Skip. On a narrow stage it takes the row of the batch size, so the wheel keeps its size. */}
        <div
          className={cn(
            'flex min-w-0 items-center gap-3 @max-[640px]/stage:min-h-11',
            !status && '@max-[640px]/stage:hidden [@container_stage_(max-height:439.98px)]:flex',
          )}
        >
          {status === 'block' && block ? (
            <div
              role="status"
              data-testid="draw-block"
              className="flex min-w-0 items-center gap-2.5 text-[clamp(13px,min(1cqw,1.7cqh),18px)] leading-snug text-fg @max-[640px]/stage:w-full [@container_stage_(max-height:439.98px)]:text-xs"
            >
              <Info aria-hidden className="size-[1.35em] shrink-0 stroke-2 text-primary" />
              <span className="min-w-0 @max-[640px]/stage:flex-1">{drawBlockMessage(t, block)}</span>
              {block.reason === 'insufficient' ? (
                <button
                  type="button"
                  onClick={() => setBatchSize(block.available)}
                  className="min-h-9 shrink-0 rounded-control border border-line bg-surface px-3 font-medium text-primary transition-colors duration-200 hover:bg-surface-2 pointer-coarse:min-h-11"
                >
                  {t('drawAvailable', { available: block.available })}
                </button>
              ) : null}
            </div>
          ) : null}
          {status === 'progress' ? (
            <>
              <RevealedList records={revealedSoFar} reducedMotion={reduced} />
              {showSkip ? (
                <Button
                  variant="primary"
                  size="md"
                  icon={<SkipForward aria-hidden />}
                  onClick={skipSequence}
                  className="@max-[640px]/stage:mx-auto"
                >
                  {t('skip')}
                </Button>
              ) : null}
            </>
          ) : null}
        </div>

        <Button
          variant="solid"
          size="lg"
          aria-keyshortcuts="Space"
          disabled={!welcome && !canDraw}
          loading={drawInFlight}
          onClick={(e) => {
            // Drop mouse focus: the button is disabled during the spin and would swallow Enter (skip).
            if (e.detail > 0) e.currentTarget.blur()
            void handleDraw()
          }}
          data-testid="draw-button"
          className={cn(
            'h-[clamp(52px,min(3.9cqw,6.6cqh),76px)] min-w-[clamp(180px,15cqw,300px)] px-[clamp(22px,2.2cqw,44px)] text-[clamp(17px,1.25cqw,25px)] font-semibold',
            '@max-[640px]/stage:h-14 @max-[640px]/stage:w-full @max-[640px]/stage:text-lg',
            '[@container_stage_(max-height:439.98px)]:h-[52px] [@container_stage_(max-height:439.98px)]:w-auto',
          )}
        >
          <span>{count > 1 && !welcome ? t('drawCount', { count }) : t('drawButton')}</span>
          {coarse ? null : (
            <kbd
              aria-hidden
              className="ml-1 rounded-md border border-on-primary/40 px-1.5 py-0.5 font-sans text-[max(11px,0.58em)] leading-tight font-medium text-on-primary"
            >
              {t('kbdSpace')}
            </kbd>
          )}
        </Button>

        {showBatch ? (
          <BatchSizeControl
            inline
            remaining={remaining}
            disabled={busy || !prize || !prize.enabled}
            className={cn(
              'min-w-0 justify-end @max-[640px]/stage:order-first @max-[640px]/stage:min-h-11',
              status && '@max-[640px]/stage:hidden [@container_stage_(max-height:439.98px)]:flex',
              '[@container_stage_(max-height:439.98px)]:order-none',
            )}
          />
        ) : null}
      </div>

      <Confetti fireKey={confettiKey} disabled={reduced} getOrigin={pointerPosition} className="z-10" />
    </section>
  )
}
