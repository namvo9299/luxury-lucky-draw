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
      <CardHeader className="flex-row items-baseline justify-between">
        <CardTitle>{t('recentTitle')}</CardTitle>
        {winners.length > 0 && (
          <Link to="/winners" className="text-xs text-gold hover:text-champagne">
            {t('recentViewAll')}
          </Link>
        )}
      </CardHeader>
      <CardContent>
        {recent.length === 0 ? (
          <p className="text-sm text-muted">{t('recentEmpty')}</p>
        ) : (
          <ul aria-label={t('recentTitle')}>
            {recent.map((w) => (
              <li key={w.id} className="flex items-baseline gap-3 border-b border-line py-2 last:border-b-0">
                <span className="w-8 shrink-0 font-display text-gold tabular-nums">{w.sequence}</span>
                <span className="min-w-0 flex-1 truncate font-display text-lg text-champagne">{w.snapshot.fullName}</span>
                <span className="truncate text-xs text-muted">{w.prizeName}</span>
                <span className="w-16 shrink-0 text-right text-xs text-muted tabular-nums">{formatTime(w.drawnAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
