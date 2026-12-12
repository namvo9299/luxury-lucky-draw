import { useMemo, useState } from 'react'
import { List, Rows3, Search, Trophy } from 'lucide-react'
import { Button, Card, EmptyState, Input, Select } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { AuditLog } from '@/components/winners/AuditLog'
import { WinnerDetailsDialog } from '@/components/winners/WinnerDetailsDialog'
import { WinnersAdminMenu, WinnersExportMenu } from '@/components/winners/WinnersActions'
import { WinnersTable } from '@/components/winners/WinnersTable'
import {
  ALL,
  countBatches,
  DEFAULT_WINNER_FILTER,
  filterWinners,
  type WinnerFilter,
  type WinnerSort,
} from '@/components/winners/filterWinners'
import { useT } from '@/i18n'
import { navigate } from '@/router'
import { useEventStore } from '@/store/eventStore'
import { usePrizesSorted } from '@/store/selectors'
import type { WinnerRecord } from '@/types'
import { cn } from '@/utils/cn'

type View = 'list' | 'grouped'

export default function WinnersPage() {
  const t = useT('winners')
  const winners = useEventStore((s) => s.data.winners)
  const prizes = usePrizesSorted()
  const [filter, setFilter] = useState<WinnerFilter>(DEFAULT_WINNER_FILTER)
  const [view, setView] = useState<View>('list')
  const [selected, setSelected] = useState<WinnerRecord | null>(null)

  const departments = useMemo(() => {
    const set = new Set<string>()
    for (const w of winners) if (w.snapshot.department) set.add(w.snapshot.department)
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [winners])
  const shown = useMemo(() => filterWinners(winners, filter), [winners, filter])
  const patch = (p: Partial<WinnerFilter>) => setFilter((f) => ({ ...f, ...p }))

  const header = (
    <PageHeader
      eyebrow={t('eyebrow')}
      title={t('title')}
      description={`${t('winnerCount', { count: winners.length })} · ${t('batchCount', { count: countBatches(winners) })}`}
      actions={
        <>
          <WinnersExportMenu />
          <WinnersAdminMenu />
        </>
      }
    />
  )

  if (winners.length === 0) {
    return (
      <>
        {header}
        <EmptyState
          icon={<Trophy />}
          title={t('emptyTitle')}
          description={t('emptyBody')}
          action={<Button onClick={() => navigate('/draw')}>{t('emptyAction')}</Button>}
        />
        <AuditLog />
      </>
    )
  }

  return (
    <>
      {header}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-64 flex-1">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input
            type="search"
            aria-label={t('searchLabel')}
            placeholder={t('searchPlaceholder')}
            value={filter.query}
            onChange={(e) => patch({ query: e.target.value })}
            className="pl-9"
          />
        </div>
        <Select
          aria-label={t('filterPrize')}
          className="w-48"
          value={filter.prizeId}
          onValueChange={(prizeId) => patch({ prizeId })}
          options={[{ value: ALL, label: t('allPrizes') }, ...prizes.map((p) => ({ value: p.id, label: p.name }))]}
        />
        <Select
          aria-label={t('filterDepartment')}
          className="w-48"
          value={filter.department}
          onValueChange={(department) => patch({ department })}
          options={[{ value: ALL, label: t('allDepartments') }, ...departments.map((d) => ({ value: d, label: d }))]}
        />
        <Select
          aria-label={t('sortLabel')}
          className="w-44"
          value={filter.sort}
          onValueChange={(sort) => patch({ sort: sort as WinnerSort })}
          options={[
            { value: 'newest', label: t('sortNewest') },
            { value: 'oldest', label: t('sortOldest') },
          ]}
        />
        <div role="group" aria-label={t('viewLabel')} className="flex rounded-sm border border-line">
          {(
            [
              ['list', t('viewList'), <List key="i" aria-hidden />],
              ['grouped', t('viewGrouped'), <Rows3 key="i" aria-hidden />],
            ] as const
          ).map(([v, label, icon]) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn(
                'inline-flex h-10 items-center gap-2 px-3 text-sm transition-colors duration-200 [&_svg]:size-4',
                view === v ? 'bg-gold/10 text-gold' : 'text-muted hover:text-fg',
              )}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="mb-3 text-xs text-muted" aria-live="polite">
        {t('showing', { shown: shown.length, total: winners.length })}
      </p>

      {shown.length === 0 ? (
        <Card className="px-6 py-10 text-center text-sm text-muted">{t('noMatches')}</Card>
      ) : view === 'list' ? (
        <Card>
          <WinnersTable winners={shown} onView={setSelected} aria-label={t('title')} />
        </Card>
      ) : (
        <div className="space-y-6">
          {prizes.map((prize) => {
            const list = shown.filter((w) => w.prizeId === prize.id)
            if (list.length === 0) return null
            const drawn = winners.filter((w) => w.prizeId === prize.id).length
            return (
              <Card key={prize.id}>
                <section aria-label={prize.name}>
                  <div className="flex items-baseline justify-between gap-4 px-6 pt-5 pb-3">
                    <h2 className="font-display text-2xl font-semibold text-champagne">{prize.name}</h2>
                    <span className="font-display text-lg text-gold tabular-nums">
                      {t('drawnOfQuantity', { drawn, quantity: prize.quantity })}
                    </span>
                  </div>
                  <WinnersTable winners={list} onView={setSelected} hidePrize aria-label={prize.name} />
                </section>
              </Card>
            )
          })}
        </div>
      )}

      <AuditLog />
      <WinnerDetailsDialog winner={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </>
  )
}
