import { AlertTriangle, Gift, MonitorPlay, Users } from 'lucide-react'
import { Button, EmptyState } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { LastBatchCard, PresentationSettings, PrizeSelectorList, ShortcutsCard, Stage } from '@/components/lucky-draw'
import { useFullscreen } from '@/hooks/useFullscreen'
import { useT } from '@/i18n'
import { Link, navigate } from '@/router'
import { useEventStore } from '@/store/eventStore'

const linkButton =
  'inline-flex h-10 items-center justify-center gap-2 rounded-sm border border-gold px-4 text-sm font-medium text-gold transition-colors duration-200 ease-out hover:bg-gold/10'

export default function LuckyDrawPage() {
  const t = useT('draw')
  const tc = useT('common')
  const fullscreen = useFullscreen()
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
        eyebrow={tc('appName')}
        title={t('title')}
        description={t('description')}
        actions={
          <Button variant="primary" icon={<MonitorPlay aria-hidden />} onClick={openPresentation}>
            {t('openPresentation')}
          </Button>
        }
      />

      {lastSaveError ? (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-sm border border-danger/50 bg-danger/[0.06] px-4 py-3 text-sm text-fg"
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
          <div className="aspect-video w-full overflow-hidden rounded-sm border border-line shadow-[0_0_40px_rgb(212_175_55/0.12)]">
            <Stage presentation={false} />
          </div>
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <PrizeSelectorList />
            <div className="flex flex-col gap-6">
              <PresentationSettings />
              <LastBatchCard />
              <ShortcutsCard />
            </div>
          </div>
        </>
      )}
    </>
  )
}
