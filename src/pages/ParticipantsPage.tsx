import { useDeferredValue, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, FileDown, Search, Upload, UserPlus, Users } from 'lucide-react'
import { Button, ConfirmDialog, EmptyState, Input, Select, toast } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { ImportWizard } from '@/components/participants/ImportWizard'
import { ParticipantDetailsDialog } from '@/components/participants/ParticipantDetailsDialog'
import { ParticipantFormDialog } from '@/components/participants/ParticipantFormDialog'
import { ParticipantsTable } from '@/components/participants/ParticipantsTable'
import {
  buildSearchIndex,
  filterParticipants,
  groupWinsByParticipant,
  nextSort,
  PAGE_SIZE,
  pageBounds,
  sortParticipants,
  type SortKey,
  type SortState,
} from '@/components/participants/participantList'
import { useT } from '@/i18n'
import { buildTemplateWorkbook } from '@/services/excel'
import { buildParticipantsWorkbook, downloadWorkbook, exportFileName } from '@/services/export'
import { useEventStore } from '@/store/eventStore'
import { useDepartments } from '@/store/selectors'
import type { ID, Participant, WinnerRecord } from '@/types'

const ALL = '__all__'
const NO_WINS: readonly WinnerRecord[] = []

type FormTarget = { mode: 'add' } | { mode: 'edit'; participantId: ID }

export default function ParticipantsPage() {
  const t = useT('participants')
  const participants = useEventStore((s) => s.data.participants)
  const winners = useEventStore((s) => s.data.winners)
  const departments = useDepartments()

  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [departmentValue, setDepartment] = useState(ALL)
  const [sort, setSort] = useState<SortState | null>(null)
  const [page, setPage] = useState(0)
  const [importOpen, setImportOpen] = useState(false)
  // Targets outlive the open flags so dialog titles stay put during the close animation.
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<FormTarget>({ mode: 'add' })
  const [viewingId, setViewingId] = useState<ID | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState<Participant | null>(null)

  // A department that no longer exists (last member deleted) falls back to "all".
  const department = departmentValue !== ALL && departments.includes(departmentValue) ? departmentValue : null

  const index = useMemo(() => buildSearchIndex(participants), [participants])
  const winsById = useMemo(() => groupWinsByParticipant(winners), [winners])
  const winCounts = useMemo(() => new Map([...winsById].map(([id, list]) => [id, list.length])), [winsById])
  const filtered = useMemo(() => filterParticipants(index, deferredQuery, department), [index, deferredQuery, department])
  const sorted = useMemo(() => sortParticipants(filtered, sort), [filtered, sort])
  const bounds = pageBounds(sorted.length, page, PAGE_SIZE)
  const rows = useMemo(() => sorted.slice(bounds.start, bounds.end), [sorted, bounds.start, bounds.end])

  const byId = useMemo(() => new Map(participants.map((p) => [p.id, p])), [participants])
  const viewing = viewingId === null ? undefined : byId.get(viewingId)
  const editing = form.mode === 'edit' ? byId.get(form.participantId) : undefined
  const openForm = (target: FormTarget) => {
    setForm(target)
    setFormOpen(true)
  }

  const departmentOptions = useMemo(
    () => [{ value: ALL, label: t('allDepartments') }, ...departments.map((d) => ({ value: d, label: d }))],
    [departments, t],
  )

  const download = (build: () => void, success: string) => {
    try {
      build()
      toast.success(success)
    } catch {
      toast.error(t('downloadFailed'))
    }
  }
  const downloadTemplate = () =>
    download(() => downloadWorkbook(buildTemplateWorkbook(), 'participants_template.xlsx'), t('templateDone'))
  const exportParticipants = () =>
    download(() => {
      const data = useEventStore.getState().data
      downloadWorkbook(buildParticipantsWorkbook(data), exportFileName(data.event.name, 'participants', new Date()))
    }, t('exportDone'))

  const openImport = () => setImportOpen(true)
  const onSort = (key: SortKey) => {
    setSort((s) => nextSort(s, key))
    setPage(0)
  }

  const deletingWins = deleting ? (winsById.get(deleting.id)?.length ?? 0) : 0
  const empty = participants.length === 0

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        description={t('description', { count: participants.length.toLocaleString() })}
        actions={
          <>
            <Button variant="ghost" icon={<Download aria-hidden />} onClick={downloadTemplate}>
              {t('downloadTemplate')}
            </Button>
            <Button variant="ghost" icon={<FileDown aria-hidden />} onClick={exportParticipants} disabled={empty}>
              {t('exportParticipants')}
            </Button>
            <Button variant="ghost" icon={<UserPlus aria-hidden />} onClick={() => openForm({ mode: 'add' })}>
              {t('addParticipant')}
            </Button>
            <Button icon={<Upload aria-hidden />} onClick={openImport}>
              {t('importExcel')}
            </Button>
          </>
        }
      />

      {empty ? (
        <EmptyState
          icon={<Users />}
          title={t('emptyTitle')}
          description={t('emptyBody')}
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button icon={<Upload aria-hidden />} onClick={openImport}>
                {t('importExcel')}
              </Button>
              <Button variant="ghost" icon={<Download aria-hidden />} onClick={downloadTemplate}>
                {t('downloadTemplate')}
              </Button>
            </div>
          }
        />
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-64 flex-1">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
              <Input
                type="search"
                value={query}
                aria-label={t('searchLabel')}
                placeholder={t('searchPlaceholder')}
                className="pl-9"
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(0)
                }}
              />
            </div>
            <Select
              aria-label={t('departmentFilterLabel')}
              className="w-56"
              value={department ?? ALL}
              options={departmentOptions}
              onValueChange={(v) => {
                setDepartment(v)
                setPage(0)
              }}
            />
            <p className="ml-auto text-sm text-muted tabular-nums" aria-live="polite">
              {t('resultCount', { count: sorted.length.toLocaleString(), total: participants.length.toLocaleString() })}
            </p>
          </div>

          {sorted.length === 0 ? (
            <EmptyState icon={<Search />} title={t('noResultsTitle')} description={t('noResultsBody')} />
          ) : (
            <>
              <ParticipantsTable
                rows={rows}
                winCounts={winCounts}
                sort={sort}
                onSort={onSort}
                onView={(p) => setViewingId(p.id)}
                onEdit={(p) => openForm({ mode: 'edit', participantId: p.id })}
                onDelete={(p) => {
                  setDeleting(p)
                  setDeleteOpen(true)
                }}
              />
              <nav aria-label={t('paginationLabel')} className="flex items-center justify-end gap-3 text-sm text-muted">
                <span className="tabular-nums">
                  {t('pageRange', {
                    from: (bounds.start + 1).toLocaleString(),
                    to: bounds.end.toLocaleString(),
                    total: sorted.length.toLocaleString(),
                  })}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<ChevronLeft aria-hidden />}
                  aria-label={t('prevPage')}
                  disabled={bounds.page === 0}
                  onClick={() => setPage(bounds.page - 1)}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<ChevronRight aria-hidden />}
                  aria-label={t('nextPage')}
                  disabled={bounds.page >= bounds.pageCount - 1}
                  onClick={() => setPage(bounds.page + 1)}
                />
              </nav>
            </>
          )}
        </section>
      )}

      <ImportWizard open={importOpen} onOpenChange={setImportOpen} />

      <ParticipantFormDialog
        open={formOpen && (form.mode === 'add' || editing !== undefined)}
        onOpenChange={setFormOpen}
        participant={editing}
      />

      <ParticipantDetailsDialog
        participant={viewing}
        wins={viewing ? (winsById.get(viewing.id) ?? NO_WINS) : NO_WINS}
        onClose={() => setViewingId(null)}
        onEdit={(p) => {
          setViewingId(null)
          openForm({ mode: 'edit', participantId: p.id })
        }}
      />

      <ConfirmDialog
        open={deleteOpen && deleting !== null}
        onOpenChange={setDeleteOpen}
        tone="danger"
        title={t('deleteTitle', { name: deleting?.fullName ?? '' })}
        description={
          deletingWins > 0 ? `${t('deleteBody')} ${t('deleteBodyWins', { count: deletingWins })}` : t('deleteBody')
        }
        confirmLabel={t('deleteConfirm')}
        onConfirm={() => {
          if (!deleting) return
          const r = useEventStore.getState().removeParticipant(deleting.id)
          if (r.ok) toast.success(t('deletedToast', { name: deleting.fullName }))
          else toast.error(t('participantNotFound'))
        }}
      />
    </>
  )
}
