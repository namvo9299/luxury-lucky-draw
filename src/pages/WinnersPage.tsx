import { useMemo, useState } from 'react'
import { List, Rows3, Search, Trophy } from 'lucide-react'
import { Button, Card, EmptyState, Input, Select } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { AuditLog } from '@/components/winners/AuditLog'
import { WinnerDetailsDialog } from '@/components/winners/WinnerDetailsDialog'
import { WinnerCards } from '@/components/winners/WinnerCards'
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
import { useCompactLayout } from '@/hooks/useMediaQuery'
import { useT } from '@/i18n'
import { navigate } from '@/router'
import { useEventStore } from '@/store/eventStore'
import { usePrizesSorted } from '@/store/selectors'
import type { WinnerRecord } from '@/types'
import { cn } from '@/utils/cn'

type View = 'list' | 'grouped'

export default function WinnersPage() {
  const t = useT('winners')
  const compact = useCompactLayout()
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
      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4 lg:flex lg:flex-wrap lg:items-center lg:gap-3">
        <div className="relative col-span-full lg:min-w-64 lg:flex-1">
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
          className="text-sm pointer-coarse:text-sm lg:w-48"
          value={filter.prizeId}
          onValueChange={(prizeId) => patch({ prizeId })}
          options={[{ value: ALL, label: t('allPrizes') }, ...prizes.map((p) => ({ value: p.id, label: p.name }))]}
        />
        <Select
          aria-label={t('filterDepartment')}
          className="text-sm pointer-coarse:text-sm lg:w-48"
          value={filter.department}
          onValueChange={(department) => patch({ department })}
          options={[{ value: ALL, label: t('allDepartments') }, ...departments.map((d) => ({ value: d, label: d }))]}
        />
        <Select
          aria-label={t('sortLabel')}
          className="text-sm pointer-coarse:text-sm lg:w-44"
          value={filter.sort}
          onValueChange={(sort) => patch({ sort: sort as WinnerSort })}
          options={[
            { value: 'newest', label: t('sortNewest') },
            { value: 'oldest', label: t('sortOldest') },
          ]}
        />
        <div role="group" aria-label={t('viewLabel')} className="flex rounded-control border border-line bg-surface">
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
                'inline-flex h-9.5 items-center justify-center gap-2 px-3 text-sm whitespace-nowrap transition-colors duration-200 first:rounded-l-[9px] last:rounded-r-[9px] pointer-coarse:h-11 [&_svg]:size-4',
                'max-lg:flex-1 max-lg:px-1 max-sm:text-[13px] max-lg:[&_svg]:hidden',
                view === v ? 'bg-primary/10 text-primary-strong' : 'text-muted hover:text-fg',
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
        compact ? (
          <WinnerCards winners={shown} onView={setSelected} aria-label={t('title')} />
        ) : (
          <Card>
            <WinnersTable winners={shown} onView={setSelected} aria-label={t('title')} />
          </Card>
        )
      ) : (
        <div className="space-y-6">
          {prizes.map((prize) => {
            const list = shown.filter((w) => w.prizeId === prize.id)
            if (list.length === 0) return null
            const drawn = winners.filter((w) => w.prizeId === prize.id).length
            return (
              <section key={prize.id} aria-label={prize.name}>
                <div className="flex items-baseline justify-between gap-4 pb-2 lg:pb-3">
                  <h2 className="min-w-0 font-display text-xl font-semibold wrap-anywhere text-fg lg:text-2xl">{prize.name}</h2>
                  <span className="shrink-0 font-display text-lg text-fg tabular-nums">
                    {t('drawnOfQuantity', { drawn, quantity: prize.quantity })}
                  </span>
                </div>
                {compact ? (
                  <WinnerCards winners={list} onView={setSelected} hidePrize aria-label={prize.name} />
                ) : (
                  <Card>
                    <WinnersTable winners={list} onView={setSelected} hidePrize aria-label={prize.name} />
                  </Card>
                )}
              </section>
            )
          })}
        </div>
      )}

      <AuditLog />
      <WinnerDetailsDialog winner={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </>
  )
}
