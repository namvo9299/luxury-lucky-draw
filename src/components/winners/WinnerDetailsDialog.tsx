import type { ReactNode } from 'react'
import { CheckCircle2, AlertTriangle } from 'lucide-react'
import { Badge, Dialog, Eyebrow, GoldText } from '@/components/common'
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
      <dt className="text-muted">{label}</dt>
      <dd className="text-right text-fg">{children}</dd>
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
      <p className="mt-2 font-display text-3xl font-semibold">
        <GoldText>{s.fullName}</GoldText>
      </p>
      <dl className="mt-4">
        <Row label={t('detailsSequence')}>
          <span className="font-display text-lg text-gold tabular-nums">{winner.sequence}</span>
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

      <p className={inList ? 'mt-4 flex items-center gap-2 text-sm text-success' : 'mt-4 flex items-center gap-2 text-sm text-danger'}>
        {inList ? <CheckCircle2 aria-hidden className="size-4" /> : <AlertTriangle aria-hidden className="size-4" />}
        {inList ? t('detailsInList') : t('detailsNotInList')}
      </p>

      {batch.length > 0 && (
        <section className="mt-5">
          <Eyebrow className="text-muted">{t('detailsBatchMembers')}</Eyebrow>
          <ul className="mt-2 flex flex-wrap gap-2">
            {batch.map((w) => (
              <li key={w.id}>
                <Badge variant="muted" className="normal-case tracking-normal">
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
                <span>
                  <span className="text-gold tabular-nums">#{w.sequence}</span> {w.prizeName}
                </span>
                <span className="text-muted tabular-nums">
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
