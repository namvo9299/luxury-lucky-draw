import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Badge, Card } from '@/components/common'
import { useT } from '@/i18n'
import { useEventStore } from '@/store/eventStore'
import type { AuditAction } from '@/types'
import { formatDate, formatTime } from '@/utils/dates'
import { cn } from '@/utils/cn'

const DESTRUCTIVE: ReadonlySet<AuditAction> = new Set(['undo', 'reset-prize', 'reset-all', 'new-event', 'participant-delete', 'prize-delete'])

export function AuditLog() {
  const t = useT('winners')
  const audit = useEventStore((s) => s.data.audit)
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const entries = open ? [...audit].reverse() : []

  return (
    <Card className="mt-10">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left"
      >
        <span className="flex items-baseline gap-3">
          <span className="font-display text-xl font-semibold text-champagne">{t('auditTitle')}</span>
          <span className="text-xs text-muted">{t('auditCount', { count: audit.length })}</span>
        </span>
        <span className="flex items-center gap-2 text-xs text-muted">
          {open ? t('auditHide') : t('auditShow')}
          <ChevronDown aria-hidden className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} />
        </span>
      </button>
      {open && (
        <div id={panelId} className="border-t border-line px-6 py-2">
          {entries.length === 0 ? (
            <p className="py-4 text-sm text-muted">{t('auditEmpty')}</p>
          ) : (
            <ol className="max-h-96 overflow-auto">
              {entries.map((e) => (
                <li key={e.id} className="flex items-start gap-4 border-b border-line py-2.5 text-sm last:border-b-0">
                  <span className="w-36 shrink-0 text-xs text-muted tabular-nums">
                    {formatDate(e.at)} {formatTime(e.at)}
                  </span>
                  <Badge variant={e.action === 'draw' ? 'gold' : DESTRUCTIVE.has(e.action) ? 'danger' : 'muted'} className="shrink-0">
                    {t(`audit.${e.action}`)}
                  </Badge>
                  <span className="min-w-0 text-fg">{e.detail}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Card>
  )
}
