import { AlertTriangle, Gift, MonitorPlay, Users } from 'lucide-react'
import { Button, EmptyState } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { LastBatchCard, PresentationSettings, PrizeSelectorList, ShortcutsCard, Stage } from '@/components/lucky-draw'
import { useFullscreen } from '@/hooks/useFullscreen'
import { useCompactLayout, useMediaQuery } from '@/hooks/useMediaQuery'
import { useT } from '@/i18n'
import { Link, navigate } from '@/router'
import { useEventStore } from '@/store/eventStore'

const linkButton =
  'inline-flex h-10 items-center justify-center gap-2 rounded-control border border-line bg-surface px-4 text-sm font-medium text-primary transition-colors duration-200 ease-out hover:bg-surface-2'

export default function LuckyDrawPage() {
  const t = useT('draw')
  const tc = useT('common')
  const fullscreen = useFullscreen()
  const compact = useCompactLayout()
  const coarse = useMediaQuery('(pointer: coarse)')
  const anyFine = useMediaQuery('(any-pointer: fine)')
  const touchOnly = coarse && !anyFine
  const participantCount = useEventStore((s) => s.data.participants.length)
  const prizeCount = useEventStore((s) => s.data.prizes.length)
  const lastSaveError = useEventStore((s) => s.lastSaveError)
  const ready = participantCount > 0 && prizeCount > 0

  const openPresentation = () => {
    // Request fullscreen inside the click (user gesture); the hash change keeps the document.
    fullscreen.enter()
    navigate('/stage')
  }

  return (
    <>
      <PageHeader
        // Compact: one short row, so the whole stage with its Draw button is on the first screen.
        eyebrow={compact ? undefined : tc('appName')}
        title={t('title')}
        description={compact ? undefined : t('description')}
        actions={
          <Button
            variant="primary"
            size={compact ? 'sm' : 'md'}
            className={compact ? 'pointer-coarse:h-11' : undefined}
            icon={<MonitorPlay aria-hidden className={compact ? 'max-[430px]:hidden' : undefined} />}
            aria-label={compact ? t('openPresentation') : undefined}
            onClick={openPresentation}
          >
            {compact ? t('present') : t('openPresentation')}
          </Button>
        }
      />

      {lastSaveError ? (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-control border border-danger/50 bg-danger/[0.06] px-4 py-3 text-sm text-fg"
        >
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />
          <span>{t('saveErrorBanner')}</span>
        </div>
      ) : null}

      {!ready ? (
        <div className="grid gap-6 md:grid-cols-2">
          {participantCount === 0 ? (
            <EmptyState
              icon={<Users />}
              title={t('noParticipantsTitle')}
              description={t('noParticipantsBody')}
              action={
                <Link to="/participants" className={linkButton}>
                  {t('goToParticipants')}
                </Link>
              }
            />
          ) : null}
          {prizeCount === 0 ? (
            <EmptyState
              icon={<Gift />}
              title={t('noPrizesTitle')}
              description={t('noPrizesBody')}
              action={
                <Link to="/prizes" className={linkButton}>
                  {t('goToPrizes')}
                </Link>
              }
            />
          ) : null}
        </div>
      ) : (
        <>
          {/* 15rem: top bar, page heading and bottom navigation around the stage on a phone. */}
          <div className="h-[clamp(460px,calc(100dvh-15rem),640px)] w-full overflow-hidden rounded-card border border-line shadow-card lg:aspect-video lg:h-auto lg:min-h-[460px] phone-landscape:h-[max(300px,calc(100dvh-6.75rem))]">
            <Stage presentation={false} />
          </div>
          <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <PrizeSelectorList />
            <div className="flex min-w-0 flex-col gap-6">
              <PresentationSettings />
              <LastBatchCard />
              {touchOnly ? null : <ShortcutsCard />}
            </div>
          </div>
        </>
      )}
    </>
  )
}
