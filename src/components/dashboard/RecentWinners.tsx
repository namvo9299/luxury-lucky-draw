import { useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common'
import { useT } from '@/i18n'
import { Link } from '@/router'
import { useEventStore } from '@/store/eventStore'
import { formatTime } from '@/utils/dates'

export function RecentWinners() {
  const t = useT('dashboard')
  const winners = useEventStore((s) => s.data.winners)
  const recent = useMemo(() => [...winners].sort((a, b) => b.sequence - a.sequence).slice(0, 8), [winners])
  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between gap-4 max-lg:px-4 max-lg:pt-4 max-lg:pb-3">
        <CardTitle>{t('recentTitle')}</CardTitle>
        {winners.length > 0 && (
          <Link to="/winners" className="-my-2 py-2 text-right text-sm font-medium text-primary pointer-coarse:-my-3 pointer-coarse:py-3 hover:text-primary-strong">
            {t('recentViewAll')}
          </Link>
        )}
      </CardHeader>
      <CardContent className="max-lg:px-4 max-lg:pb-4">
        {recent.length === 0 ? (
          <p className="text-sm text-muted">{t('recentEmpty')}</p>
        ) : (
          <ul aria-label={t('recentTitle')}>
            {recent.map((w) => (
              <li key={w.id} className="flex items-baseline gap-3 border-b border-line py-2 last:border-b-0">
                <span className="w-8 shrink-0 font-display text-primary tabular-nums">{w.sequence}</span>
                <span className="min-w-0 flex-1 wrap-anywhere sm:flex sm:items-baseline sm:justify-between sm:gap-4">
                  <span className="block font-display text-lg leading-6 text-fg">{w.snapshot.fullName}</span>
                  <span className="block text-xs text-muted sm:max-w-2/5 sm:text-right">{w.prizeName}</span>
                </span>
                <span className="w-14 shrink-0 text-right text-xs text-muted tabular-nums">{formatTime(w.drawnAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
