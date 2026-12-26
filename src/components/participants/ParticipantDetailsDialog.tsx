import type { ReactNode } from 'react'
import { Badge, Button, Dialog, Eyebrow } from '@/components/common'
import { useT } from '@/i18n'
import type { Participant, WinnerRecord } from '@/types'
import { formatDate, formatTime } from '@/utils/dates'

export interface ParticipantDetailsDialogProps {
  /** Shown while defined. */
  participant: Participant | undefined
  wins: readonly WinnerRecord[]
  onClose: () => void
  onEdit: (participant: Participant) => void
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 border-b border-line py-2.5 text-sm last:border-b-0 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <dt className="min-w-0 wrap-anywhere text-muted">{label}</dt>
      <dd className="min-w-0 wrap-anywhere text-fg">{children}</dd>
    </div>
  )
}

export function ParticipantDetailsDialog({ participant, wins, onClose, onEdit }: ParticipantDetailsDialogProps) {
  const t = useT('participants')
  const tc = useT('common')
  const dash = <span className="text-muted">—</span>
  return (
    <Dialog
      open={participant !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={participant?.fullName ?? t('detailsTitle')}
      description={t('detailsTitle')}
      size="lg"
      footer={
        participant ? (
          <>
            <Button variant="ghost" onClick={onClose}>
              {tc('close')}
            </Button>
            <Button onClick={() => onEdit(participant)}>{tc('edit')}</Button>
          </>
        ) : null
      }
    >
      {participant ? (
        <div className="space-y-6">
          <dl>
            <Row label={t('fieldEmployeeId')}>
              {participant.employeeId ? <span className="tabular-nums">{participant.employeeId}</span> : dash}
            </Row>
            <Row label={t('fieldFullName')}>{participant.fullName}</Row>
            <Row label={t('fieldDepartment')}>{participant.department ?? dash}</Row>
            <Row label={t('fieldEmail')}>{participant.email ?? dash}</Row>
            <Row label={t('internalId')}>
              <div className="flex flex-wrap items-center gap-2">
                <code className="text-xs text-muted">{participant.id}</code>
                {participant.id.startsWith('gen:') ? <Badge>{t('generatedIdBadge')}</Badge> : null}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                {participant.id.startsWith('gen:') ? t('idGeneratedExplain') : t('idBusinessExplain')}
              </p>
            </Row>
            <Row label={t('addedOn')}>
              <span className="tabular-nums">
                {formatDate(participant.createdAt)} {formatTime(participant.createdAt)}
              </span>
            </Row>
          </dl>

          <section>
            <Eyebrow className="mb-2">{t('extraTitle')}</Eyebrow>
            {Object.keys(participant.extra).length === 0 ? (
              <p className="text-sm text-muted">{t('noExtra')}</p>
            ) : (
              <dl>
                {Object.entries(participant.extra).map(([k, v]) => (
                  <Row key={k} label={k}>
                    {v}
                  </Row>
                ))}
              </dl>
            )}
          </section>

          <section>
            <Eyebrow className="mb-2">{t('winsTitle')}</Eyebrow>
            {wins.length === 0 ? (
              <p className="text-sm text-muted">{t('noWins')}</p>
            ) : (
              <ul className="divide-y divide-line">
                {wins.map((w) => (
                  <li key={w.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5 text-sm">
                    <span className="min-w-0 wrap-anywhere font-display text-lg text-fg">{w.prizeName}</span>
                    <span className="flex items-center gap-3 text-muted tabular-nums">
                      <span>
                        {formatDate(w.drawnAt)} {formatTime(w.drawnAt)}
                      </span>
                      <Badge variant="primary">{t('winSequence', { sequence: w.sequence })}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </Dialog>
  )
}
