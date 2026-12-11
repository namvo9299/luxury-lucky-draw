import { ChevronRight } from 'lucide-react'
import { Badge, Card, CardContent, CardHeader, CardTitle } from '@/components/common'
import { useT } from '@/i18n'
import { navigate } from '@/router'
import { getPrizeProgress } from '@/services/draw'
import { useEventStore } from '@/store/eventStore'
import { usePrizesSorted } from '@/store/selectors'
import type { PrizeStatus } from '@/types'

const STATUS_VARIANT: Record<PrizeStatus, 'gold' | 'muted' | 'success' | 'danger'> = {
  'not-started': 'muted',
  'in-progress': 'gold',
  complete: 'success',
  disabled: 'danger',
}

export function PrizeProgressList() {
  const t = useT('dashboard')
  const data = useEventStore((s) => s.data)
  const prizes = usePrizesSorted()

  const open = (prizeId: string) => {
    useEventStore.getState().setCurrentPrize(prizeId)
    navigate('/draw')
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('progressTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        {prizes.length === 0 ? (
          <p className="text-sm text-muted">{t('progressEmpty')}</p>
        ) : (
          <ul className="space-y-1">
            {prizes.map((p) => {
              const progress = getPrizeProgress(data, p.id)
              const drawn = progress?.drawn ?? 0
              const status = progress?.status ?? 'not-started'
              const pct = p.quantity > 0 ? Math.min(100, (drawn / p.quantity) * 100) : 0
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => open(p.id)}
                    aria-label={t('progressOpen', { prize: p.name })}
                    className="group w-full rounded-sm px-3 py-3 text-left transition-colors duration-200 hover:bg-white/[0.03]"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-display text-lg font-semibold text-champagne">{p.name}</span>
                      {data.currentPrizeId === p.id && <Badge variant="gold">{t('current')}</Badge>}
                      <Badge variant="muted">{p.eligibility === 'allow-previous' ? t('ruleAllow') : t('ruleExclude')}</Badge>
                      <span className="ml-auto flex items-center gap-3">
                        <span className="font-display text-lg text-gold tabular-nums">
                          {t('drawnOfQuantity', { drawn, quantity: p.quantity })}
                        </span>
                        <Badge variant={STATUS_VARIANT[status]}>{t(`status.${status}`)}</Badge>
                        <ChevronRight aria-hidden className="size-4 text-muted transition-colors group-hover:text-gold" />
                      </span>
                    </div>
                    <div
                      className="mt-2 h-px w-full bg-white/10"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={p.quantity}
                      aria-valuenow={drawn}
                      aria-label={p.name}
                    >
                      <div className="h-px bg-gold transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
