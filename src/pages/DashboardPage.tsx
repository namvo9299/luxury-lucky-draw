import { Card, Eyebrow, GoldText, Stat } from '@/components/common'
import { FirstRunPanel } from '@/components/dashboard/FirstRunPanel'
import { PrizeProgressList } from '@/components/dashboard/PrizeProgressList'
import { QuickActions } from '@/components/dashboard/QuickActions'
import { ReadinessChecklist } from '@/components/dashboard/ReadinessChecklist'
import { RecentWinners } from '@/components/dashboard/RecentWinners'
import { PageHeader } from '@/components/layout'
import { useImageUrl } from '@/hooks/useImageUrl'
import { useT } from '@/i18n'
import { useEventStore } from '@/store/eventStore'
import { useStats } from '@/store/selectors'

function Hero() {
  const t = useT('dashboard')
  const event = useEventStore((s) => s.data.event)
  const logoUrl = useImageUrl(event.logoImageId)
  return (
    <div className="mb-8 flex items-center gap-8">
      {logoUrl ? (
        <img src={logoUrl} alt="" className="size-24 shrink-0 rounded-sm border border-line bg-panel object-contain p-2" />
      ) : null}
      <div className="min-w-0">
        <Eyebrow>{t('heroEyebrow')}</Eyebrow>
        <h2 className="mt-3 font-display text-5xl leading-tight font-semibold">
          <GoldText>{event.name}</GoldText>
        </h2>
        {event.subtitle ? <p className="mt-2 text-sm text-muted">{event.subtitle}</p> : null}
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const t = useT('dashboard')
  const stats = useStats()
  const empty = stats.participants === 0 && stats.prizes === 0

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} />
      {empty ? (
        <FirstRunPanel />
      ) : (
        <>
          <Hero />
          <Card className="mb-8 grid grid-cols-2 gap-8 px-8 py-7 md:grid-cols-3 xl:grid-cols-6">
            <Stat label={t('statParticipants')} value={stats.participants} />
            <Stat label={t('statPrizes')} value={stats.prizes} />
            <Stat label={t('statSlots')} value={stats.totalSlots} />
            <Stat label={t('statDrawn')} value={stats.drawn} />
            <Stat label={t('statRemaining')} value={stats.remaining} />
            <Stat label={t('statUniqueWinners')} value={stats.uniqueWinners} />
          </Card>
          <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
            <div className="space-y-6">
              <PrizeProgressList />
              <RecentWinners />
            </div>
            <div className="space-y-6">
              <ReadinessChecklist />
              <QuickActions />
            </div>
          </div>
        </>
      )}
    </>
  )
}
