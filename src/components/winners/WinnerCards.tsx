import { Badge, RecordCard, RecordList } from '@/components/common'
import { useT } from '@/i18n'
import { formatDate, formatTime } from '@/utils/dates'
import type { WinnersTableProps } from './WinnersTable'

/** Compact-layout version of `WinnersTable`: one card per winner; tapping a card opens the details. */
export function WinnerCards({ winners, onView, hidePrize = false, 'aria-label': ariaLabel }: WinnersTableProps) {
  const t = useT('winners')
  return (
    <RecordList aria-label={ariaLabel}>
      {winners.map((w) => (
        <RecordCard
          key={w.id}
          className="relative px-3.5 py-3"
          leading={<span className="font-display text-lg font-semibold text-primary">{w.sequence}</span>}
          title={
            // The ::after covers the whole card, so any point of it opens the details.
            <button
              type="button"
              aria-label={t('view', { name: w.snapshot.fullName })}
              onClick={() => onView(w)}
              className="text-left after:absolute after:inset-0 after:rounded-card active:after:bg-fg/5 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary"
            >
              {w.snapshot.fullName}
            </button>
          }
          inline={[w.snapshot.employeeId, w.snapshot.department]}
          badges={
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              {!hidePrize && (
                <Badge variant="primary" className="h-auto min-h-5 py-0.5 leading-snug whitespace-normal">
                  {w.prizeName}
                </Badge>
              )}
              <span className="text-xs text-muted tabular-nums">
                {formatDate(w.drawnAt)} {formatTime(w.drawnAt)}
              </span>
            </span>
          }
        />
      ))}
    </RecordList>
  )
}
