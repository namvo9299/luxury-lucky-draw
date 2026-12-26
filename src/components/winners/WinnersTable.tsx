import { Eye } from 'lucide-react'
import { Button, Table, TBody, TD, TH, THead, TR } from '@/components/common'
import { useT } from '@/i18n'
import type { WinnerRecord } from '@/types'
import { formatDate, formatTime } from '@/utils/dates'
import { shortBatchId } from './filterWinners'

export interface WinnersTableProps {
  winners: readonly WinnerRecord[]
  onView: (winner: WinnerRecord) => void
  /** Hide the prize column (grouped view). */
  hidePrize?: boolean
  'aria-label'?: string
}

export function WinnersTable({ winners, onView, hidePrize = false, 'aria-label': ariaLabel }: WinnersTableProps) {
  const t = useT('winners')
  return (
    <Table aria-label={ariaLabel} containerClassName="rounded-card">
      <THead>
        <TR>
          <TH className="w-16">{t('colSequence')}</TH>
          <TH>{t('colWinner')}</TH>
          <TH>{t('colEmployeeId')}</TH>
          <TH>{t('colDepartment')}</TH>
          {!hidePrize && <TH>{t('colPrize')}</TH>}
          <TH>{t('colDate')}</TH>
          <TH>{t('colTime')}</TH>
          <TH>{t('colBatch')}</TH>
          <TH className="w-12">
            <span className="sr-only">{t('detailsTitle')}</span>
          </TH>
        </TR>
      </THead>
      <TBody>
        {winners.map((w) => (
          <TR key={w.id}>
            <TD className="font-display text-lg font-semibold text-primary tabular-nums">{w.sequence}</TD>
            <TD className="font-display text-lg font-semibold text-fg">{w.snapshot.fullName}</TD>
            <TD className="text-muted tabular-nums">{w.snapshot.employeeId ?? '—'}</TD>
            <TD className="text-muted">{w.snapshot.department ?? '—'}</TD>
            {!hidePrize && <TD>{w.prizeName}</TD>}
            <TD className="text-muted tabular-nums">{formatDate(w.drawnAt)}</TD>
            <TD className="text-muted tabular-nums">{formatTime(w.drawnAt)}</TD>
            <TD className="font-mono text-xs text-muted">{shortBatchId(w.batchId)}</TD>
            <TD>
              <Button
                variant="ghost"
                size="sm"
                icon={<Eye />}
                aria-label={t('view', { name: w.snapshot.fullName })}
                onClick={() => onView(w)}
              />
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  )
}
