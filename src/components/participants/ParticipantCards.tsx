import { Fragment } from 'react'
import { EllipsisVertical, Eye, Pencil, Trash2 } from 'lucide-react'
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  RecordCard,
  RecordList,
} from '@/components/common'
import { useT } from '@/i18n'
import type { ParticipantsTableProps } from './ParticipantsTable'

export type ParticipantCardsProps = Omit<ParticipantsTableProps, 'sort' | 'onSort'>

/** Phone and tablet version of `ParticipantsTable`; sorting is a select in the page toolbar. */
export function ParticipantCards({ rows, winCounts, onView, onEdit, onDelete }: ParticipantCardsProps) {
  const t = useT('participants')
  return (
    <RecordList aria-label={t('tableLabel')}>
      {rows.map((p) => {
        const wins = winCounts.get(p.id) ?? 0
        const line = [p.employeeId, p.department].filter(Boolean).join(' · ')
        return (
          <RecordCard
            key={p.id}
            title={
              <button
                type="button"
                aria-label={t('viewAria', { name: p.fullName })}
                className="-my-2 w-full rounded-control py-2 text-left active:text-primary-strong"
                onClick={() => onView(p)}
              >
                {p.fullName}
              </button>
            }
            inline={[
              <Fragment key="line">
                {line}
                {line && p.email ? <span className="max-sm:hidden"> · </span> : null}
                {/* On phones the email takes its own line, so no separator hangs at a line end. */}
                {p.email ? <span className="max-sm:block">{p.email}</span> : null}
              </Fragment>,
            ]}
            badges={
              wins > 0 || !p.employeeId ? (
                <>
                  {wins > 0 ? <Badge variant="primary">{t('winsBadge', { count: wins })}</Badge> : null}
                  {!p.employeeId ? <Badge>{t('generatedIdBadge')}</Badge> : null}
                </>
              ) : null
            }
            actions={
              <RowMenu
                name={p.fullName}
                onView={() => onView(p)}
                onEdit={() => onEdit(p)}
                onDelete={() => onDelete(p)}
              />
            }
          />
        )
      })}
    </RecordList>
  )
}

function RowMenu({
  name,
  onView,
  onEdit,
  onDelete,
}: {
  name: string
  onView: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const t = useT('participants')
  const tc = useT('common')
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="w-10 px-0"
          icon={<EllipsisVertical aria-hidden />}
          aria-label={t('rowActions', { name })}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={onView}>
          <Eye aria-hidden />
          {t('viewDetails')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil aria-hidden />
          {tc('edit')}
        </DropdownMenuItem>
        <DropdownMenuItem tone="danger" onSelect={onDelete}>
          <Trash2 aria-hidden />
          {tc('delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
