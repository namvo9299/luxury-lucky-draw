import { CheckCircle2, Circle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common'
import { useT } from '@/i18n'
import { Link } from '@/router'
import { useCurrentPrize, useStats } from '@/store/selectors'

export function ReadinessChecklist() {
  const t = useT('dashboard')
  const stats = useStats()
  const current = useCurrentPrize()
  const items = [
    {
      key: 'participants',
      done: stats.participants > 0,
      label: t('readyParticipants'),
      detail: t('readyParticipantsDetail', { count: stats.participants }),
      to: '/participants',
    },
    {
      key: 'prizes',
      done: stats.prizes > 0,
      label: t('readyPrizes'),
      detail: `${t('readyPrizesDetail', { count: stats.prizes })} · ${t('readySlotsDetail', { count: stats.totalSlots })}`,
      to: '/prizes',
    },
    {
      key: 'current',
      done: current !== undefined,
      label: t('readyCurrentPrize'),
      detail: current ? t('readyCurrentPrizeDetail', { prize: current.name }) : '',
      to: '/draw',
    },
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('readinessTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul aria-label={t('readinessTitle')}>
          {items.map((item) => (
            <li key={item.key} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
              {item.done ? (
                <CheckCircle2 aria-hidden className="size-4 shrink-0 text-success" />
              ) : (
                <Circle aria-hidden className="size-4 shrink-0 text-muted" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-fg">{item.label}</span>
                {item.detail && <span className="block text-xs text-muted">{item.detail}</span>}
              </span>
              <span className="sr-only">{item.done ? t('readyDone') : t('readyTodo')}</span>
              <Link to={item.to} className="text-xs text-gold hover:text-champagne" aria-label={`${t('readyGo')}: ${item.label}`}>
                {t('readyGo')}
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
