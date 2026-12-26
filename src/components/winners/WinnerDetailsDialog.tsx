import type { ReactNode } from 'react'
import { CheckCircle2, AlertTriangle } from 'lucide-react'
import { Badge, Dialog, DisplayText, Eyebrow } from '@/components/common'
import { useT } from '@/i18n'
import { useEventStore } from '@/store/eventStore'
import type { WinnerRecord } from '@/types'
import { formatDate, formatTime } from '@/utils/dates'
import { shortBatchId } from './filterWinners'

export interface WinnerDetailsDialogProps {
  winner: WinnerRecord | null
  onOpenChange: (open: boolean) => void
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-2 text-sm last:border-b-0">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-right wrap-anywhere text-fg">{children}</dd>
    </div>
  )
}

export function WinnerDetailsDialog({ winner, onOpenChange }: WinnerDetailsDialogProps) {
  const t = useT('winners')
  return (
    <Dialog open={winner !== null} onOpenChange={onOpenChange} title={t('detailsTitle')} size="md">
      {winner ? <DetailsBody winner={winner} /> : null}
    </Dialog>
  )
}

function DetailsBody({ winner }: { winner: WinnerRecord }) {
  const t = useT('winners')
  const winners = useEventStore((s) => s.data.winners)
  const inList = useEventStore((s) => s.data.participants.some((p) => p.id === winner.participantId))
  const batch = winners.filter((w) => w.batchId === winner.batchId && w.id !== winner.id).sort((a, b) => a.sequence - b.sequence)
  const otherWins = winners
    .filter((w) => w.participantId === winner.participantId && w.id !== winner.id)
    .sort((a, b) => a.sequence - b.sequence)
  const s = winner.snapshot

  return (
    <div>
      <Eyebrow>{winner.prizeName}</Eyebrow>
      <p className="mt-2 font-display text-2xl leading-tight font-semibold wrap-anywhere sm:text-3xl">
        <DisplayText>{s.fullName}</DisplayText>
      </p>
      <dl className="mt-4">
        <Row label={t('detailsSequence')}>
          <span className="font-display text-lg text-fg tabular-nums">{winner.sequence}</span>
        </Row>
        <Row label={t('colEmployeeId')}>{s.employeeId ?? '—'}</Row>
        <Row label={t('colDepartment')}>{s.department ?? '—'}</Row>
        <Row label={t('detailsEmail')}>{s.email ?? '—'}</Row>
        <Row label={t('colPrize')}>{winner.prizeName}</Row>
        <Row label={t('detailsDrawnAt')}>
          <span className="tabular-nums">
            {formatDate(winner.drawnAt)} {formatTime(winner.drawnAt)}
          </span>
        </Row>
        <Row label={t('detailsBatch')}>
          <span className="font-mono text-xs">{shortBatchId(winner.batchId)}</span>
        </Row>
      </dl>

      <p className={inList ? 'mt-4 flex items-start gap-2 text-sm text-success' : 'mt-4 flex items-start gap-2 text-sm text-danger'}>
        {inList ? <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />}
        {inList ? t('detailsInList') : t('detailsNotInList')}
      </p>

      {batch.length > 0 && (
        <section className="mt-5">
          <Eyebrow className="text-muted">{t('detailsBatchMembers')}</Eyebrow>
          <ul className="mt-2 flex flex-wrap gap-2">
            {batch.map((w) => (
              <li key={w.id}>
                <Badge variant="muted" className="h-auto min-h-5 py-0.5 leading-snug whitespace-normal">
                  #{w.sequence} {w.snapshot.fullName}
                </Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-5">
        <Eyebrow className="text-muted">{t('detailsOtherWins')}</Eyebrow>
        {otherWins.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t('detailsNoOtherWins')}</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {otherWins.map((w) => (
              <li key={w.id} className="flex justify-between gap-4">
                <span className="min-w-0 wrap-anywhere">
                  <span className="text-primary tabular-nums">#{w.sequence}</span> {w.prizeName}
                </span>
                <span className="shrink-0 text-muted tabular-nums">
                  {formatDate(w.drawnAt)} {formatTime(w.drawnAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
