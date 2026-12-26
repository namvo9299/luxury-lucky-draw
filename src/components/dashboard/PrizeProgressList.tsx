import { ChevronRight } from 'lucide-react'
import { Badge, Card, CardContent, CardHeader, CardTitle } from '@/components/common'
import { useT } from '@/i18n'
import { navigate } from '@/router'
import { getPrizeProgress } from '@/services/draw'
import { useEventStore } from '@/store/eventStore'
import { usePrizesSorted } from '@/store/selectors'
import type { PrizeStatus } from '@/types'

const STATUS_VARIANT: Record<PrizeStatus, 'primary' | 'muted' | 'success' | 'danger'> = {
  'not-started': 'muted',
  'in-progress': 'primary',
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
      <CardHeader className="max-lg:px-4 max-lg:pt-4 max-lg:pb-3">
        <CardTitle>{t('progressTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="max-lg:px-2 max-lg:pb-2 lg:px-3 lg:pb-3">
        {prizes.length === 0 ? (
          <p className="px-2 pb-2 text-sm text-muted lg:px-3 lg:pb-3">{t('progressEmpty')}</p>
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
                    className="group w-full rounded-control px-2 py-3 lg:px-3 text-left transition-colors duration-200 hover:bg-fg/5"
                  >
                    <div className="flex items-start gap-x-3 gap-y-1.5 max-sm:flex-wrap">
                      <span className="min-w-0 font-display text-lg leading-7 font-semibold wrap-anywhere text-fg max-sm:flex-1">
                        {p.name}
                      </span>
                      <span className="flex min-h-5 flex-wrap items-center gap-1.5 max-sm:order-last max-sm:basis-full sm:min-h-7 sm:flex-1 sm:gap-2">
                        <Badge variant={STATUS_VARIANT[status]}>{t(`status.${status}`)}</Badge>
                        {data.currentPrizeId === p.id && <Badge variant="primary">{t('current')}</Badge>}
                        <Badge variant="muted">{p.eligibility === 'allow-previous' ? t('ruleAllow') : t('ruleExclude')}</Badge>
                      </span>
                      <span className="flex h-7 shrink-0 items-center gap-2">
                        <span className="font-display text-lg text-fg tabular-nums">
                          {t('drawnOfQuantity', { drawn, quantity: p.quantity })}
                        </span>
                        <ChevronRight aria-hidden className="size-4 text-muted transition-colors group-hover:text-primary" />
                      </span>
                    </div>
                    <div
                      className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={p.quantity}
                      aria-valuenow={drawn}
                      aria-label={p.name}
                    >
                      <div className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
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
