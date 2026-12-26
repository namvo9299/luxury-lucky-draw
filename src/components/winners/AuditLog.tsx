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
    <Card className="mt-8 lg:mt-10">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-4 rounded-card px-4 py-4 text-left lg:px-6"
      >
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <span className="font-display text-xl font-semibold text-fg">{t('auditTitle')}</span>
          <span className="text-xs text-muted">{t('auditCount', { count: audit.length })}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
          <span className="max-sm:sr-only">{open ? t('auditHide') : t('auditShow')}</span>
          <ChevronDown aria-hidden className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} />
        </span>
      </button>
      {open && (
        <div id={panelId} className="border-t border-line px-4 py-2 lg:px-6">
          {entries.length === 0 ? (
            <p className="py-4 text-sm text-muted">{t('auditEmpty')}</p>
          ) : (
            <ol className="lg:max-h-96 lg:overflow-auto">
              {entries.map((e) => (
                <li key={e.id} className="flex items-start gap-x-3 gap-y-1.5 border-b border-line py-2.5 text-sm max-sm:flex-wrap sm:gap-x-4 last:border-b-0">
                  <span className="shrink-0 leading-5 sm:w-32 text-xs text-muted tabular-nums">
                    {formatDate(e.at)} {formatTime(e.at)}
                  </span>
                  <Badge variant={e.action === 'draw' ? 'primary' : DESTRUCTIVE.has(e.action) ? 'danger' : 'muted'} className="shrink-0">
                    {t(`audit.${e.action}`)}
                  </Badge>
                  <span className="min-w-0 wrap-anywhere text-fg max-sm:basis-full">{e.detail}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Card>
  )
}
