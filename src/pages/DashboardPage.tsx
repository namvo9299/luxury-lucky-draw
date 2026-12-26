import { Award, CheckCircle2, Gift, Hourglass, Ticket, Users } from 'lucide-react'
import { Stat } from '@/components/common'
import { EventHero } from '@/components/dashboard/EventHero'
import { FirstRunPanel } from '@/components/dashboard/FirstRunPanel'
import { PrizeProgressList } from '@/components/dashboard/PrizeProgressList'
import { QuickActions } from '@/components/dashboard/QuickActions'
import { ReadinessChecklist } from '@/components/dashboard/ReadinessChecklist'
import { RecentWinners } from '@/components/dashboard/RecentWinners'
import { useT } from '@/i18n'
import { useStats } from '@/store/selectors'

const TILE = 'rounded-card border border-line bg-surface p-3.5 lg:p-4'

export default function DashboardPage() {
  const t = useT('dashboard')
  const stats = useStats()
  const empty = stats.participants === 0 && stats.prizes === 0

  return (
    <>
      {/* Small on purpose: the event name is the headline of this page. */}
      <h1 className="mb-3 font-display text-lg leading-tight font-semibold text-fg lg:mb-5 lg:text-2xl">{t('title')}</h1>
      {empty ? (
        <FirstRunPanel />
      ) : (
        <div className="space-y-4 lg:space-y-6">
          <EventHero />
          <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Stat className={TILE} icon={<Users />} tone="primary" label={t('statParticipants')} value={stats.participants} />
            <Stat className={TILE} icon={<Gift />} tone="coral" label={t('statPrizes')} value={stats.prizes} />
            <Stat className={TILE} icon={<Ticket />} tone="sun" label={t('statSlots')} value={stats.totalSlots} />
            <Stat className={TILE} icon={<CheckCircle2 />} tone="aqua" label={t('statDrawn')} value={stats.drawn} />
            <Stat className={TILE} icon={<Hourglass />} tone="coral" label={t('statRemaining')} value={stats.remaining} />
            <Stat className={TILE} icon={<Award />} tone="sun" label={t('statUniqueWinners')} value={stats.uniqueWinners} />
          </div>
          <div className="grid gap-4 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0 space-y-4 lg:space-y-6">
              <PrizeProgressList />
              <RecentWinners />
            </div>
            <div className="min-w-0 space-y-4 lg:space-y-6">
              <ReadinessChecklist />
              <QuickActions />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
