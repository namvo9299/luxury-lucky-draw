import { ArrowDown, ArrowUp, ArrowUpDown, Eye, Pencil, Trash2 } from 'lucide-react'
import { Badge, Button, Table, TBody, TD, TH, THead, TR } from '@/components/common'
import { useT } from '@/i18n'
import type { ID, Participant } from '@/types'
import { cn } from '@/utils/cn'
import type { SortKey, SortState } from './participantList'

export interface ParticipantsTableProps {
  rows: readonly Participant[]
  winCounts: ReadonlyMap<ID, number>
  sort: SortState | null
  onSort: (key: SortKey) => void
  onView: (p: Participant) => void
  onEdit: (p: Participant) => void
  onDelete: (p: Participant) => void
}

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  className,
}: {
  label: string
  sortKey: SortKey
  sort: SortState | null
  onSort: (key: SortKey) => void
  className?: string
}) {
  const t = useT('participants')
  const active = sort?.key === sortKey ? sort.dir : null
  const Icon = active === 'asc' ? ArrowUp : active === 'desc' ? ArrowDown : ArrowUpDown
  return (
    <TH aria-sort={active === 'asc' ? 'ascending' : active === 'desc' ? 'descending' : 'none'} className={className}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        aria-label={t('sortBy', { column: label })}
        className={cn(
          'inline-flex items-center gap-1.5 uppercase tracking-[0.2em] transition-colors duration-200 hover:text-fg',
          active && 'text-gold',
        )}
      >
        {label}
        <Icon aria-hidden className="size-3" />
      </button>
    </TH>
  )
}

export function ParticipantsTable({ rows, winCounts, sort, onSort, onView, onEdit, onDelete }: ParticipantsTableProps) {
  const t = useT('participants')
  return (
    <Table aria-label={t('tableLabel')} containerClassName="rounded-sm border border-line">
      <THead>
        <TR>
          <SortHeader label={t('colEmployeeId')} sortKey="employeeId" sort={sort} onSort={onSort} className="w-44" />
          <SortHeader label={t('colFullName')} sortKey="name" sort={sort} onSort={onSort} />
          <TH>{t('colDepartment')}</TH>
          <TH>{t('colEmail')}</TH>
          <TH className="w-24 text-center">{t('colWins')}</TH>
          <TH className="w-32 text-right">{t('colActions')}</TH>
        </TR>
      </THead>
      <TBody>
        {rows.map((p) => {
          const wins = winCounts.get(p.id) ?? 0
          return (
            <TR key={p.id}>
              <TD className="tabular-nums">
                {p.employeeId ? (
                  <span className="tracking-wide">{p.employeeId}</span>
                ) : (
                  <span className="inline-flex items-center gap-2 text-muted">
                    —<Badge>{t('generatedIdBadge')}</Badge>
                  </span>
                )}
              </TD>
              <TD className="text-fg">{p.fullName}</TD>
              <TD className="text-fg/90">{p.department ?? <span className="text-muted">—</span>}</TD>
              <TD className="text-muted">{p.email ?? '—'}</TD>
              <TD className="text-center tabular-nums">
                {wins > 0 ? <Badge variant="gold">{wins}</Badge> : <span className="text-muted">0</span>}
              </TD>
              <TD className="text-right">
                <div className="inline-flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="px-2"
                    icon={<Eye aria-hidden />}
                    aria-label={t('viewAria', { name: p.fullName })}
                    onClick={() => onView(p)}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="px-2"
                    icon={<Pencil aria-hidden />}
                    aria-label={t('editAria', { name: p.fullName })}
                    onClick={() => onEdit(p)}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="px-2 hover:text-danger"
                    icon={<Trash2 aria-hidden />}
                    aria-label={t('deleteAria', { name: p.fullName })}
                    onClick={() => onDelete(p)}
                  />
                </div>
              </TD>
            </TR>
          )
        })}
      </TBody>
    </Table>
  )
}
