import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, EllipsisVertical, FileDown, Search, Upload, UserPlus, Users } from 'lucide-react'
import {
  Button,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
  Input,
  Select,
  toast,
} from '@/components/common'
import { PageHeader } from '@/components/layout'
import { ImportWizard } from '@/components/participants/ImportWizard'
import { ParticipantCards } from '@/components/participants/ParticipantCards'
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
  SORT_OPTIONS,
  sortFromOption,
  sortParticipants,
  type SortKey,
  type SortState,
} from '@/components/participants/participantList'
import { useCompactLayout } from '@/hooks/useMediaQuery'
import { useT } from '@/i18n'
import { buildTemplateWorkbook } from '@/services/excel'
import { buildParticipantsWorkbook, downloadWorkbook, exportFileName } from '@/services/export'
import { useEventStore } from '@/store/eventStore'
import { useDepartments } from '@/store/selectors'
import type { ID, Participant, WinnerRecord } from '@/types'
import { cn } from '@/utils/cn'

const ALL = '__all__'
const UNSORTED = 'none'
/** Two selects share one row at 360px: smaller text and padding keep their labels whole. */
const COMPACT_SELECT = 'w-auto min-w-0 flex-1 gap-1 pr-2 pl-2.5 text-sm pointer-coarse:text-sm'
const SORT_LABEL = {
  'name-asc': 'sortNameAsc',
  'name-desc': 'sortNameDesc',
  'employeeId-asc': 'sortIdAsc',
  'employeeId-desc': 'sortIdDesc',
} as const
const NO_WINS: readonly WinnerRecord[] = []

type FormTarget = { mode: 'add' } | { mode: 'edit'; participantId: ID }

export default function ParticipantsPage() {
  const t = useT('participants')
  const compact = useCompactLayout()
  const participants = useEventStore((s) => s.data.participants)
  const winners = useEventStore((s) => s.data.winners)
  const departments = useDepartments()

  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [departmentValue, setDepartment] = useState(ALL)
  const [sort, setSort] = useState<SortState | null>(null)
  const [page, setPage] = useState(0)
  const listRef = useRef<HTMLElement>(null)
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

  const sortOptions = useMemo(
    () => [{ value: UNSORTED, label: t('sortNone') }, ...SORT_OPTIONS.map((o) => ({ value: o, label: t(SORT_LABEL[o]) }))],
    [t],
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

  const goToPage = (next: number) => {
    setPage(next)
    // The compact pager sits below a long list of cards: bring the new page's first card into view.
    if (compact) listRef.current?.scrollIntoView?.({ block: 'start' })
  }
  const onView = (p: Participant) => setViewingId(p.id)
  const onEdit = (p: Participant) => openForm({ mode: 'edit', participantId: p.id })
  const onDelete = (p: Participant) => {
    setDeleting(p)
    setDeleteOpen(true)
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
          compact ? (
            <>
              <Button variant="solid" icon={<Upload aria-hidden />} onClick={openImport}>
                {t('importExcel')}
              </Button>
              <Button icon={<UserPlus aria-hidden />} aria-label={t('addParticipant')} onClick={() => openForm({ mode: 'add' })}>
                {t('addShort')}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-10 px-0"
                    icon={<EllipsisVertical aria-hidden />}
                    aria-label={t('moreActions')}
                  />
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onSelect={downloadTemplate}>
                    <Download aria-hidden />
                    {t('downloadTemplate')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={exportParticipants} disabled={empty}>
                    <FileDown aria-hidden />
                    {t('exportParticipants')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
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
          )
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
        <section ref={listRef} className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 lg:gap-3">
            <div className="relative min-w-64 flex-1 max-lg:basis-full">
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
              className={compact ? cn(COMPACT_SELECT, 'flex-[1.2]') : 'w-56'}
              value={department ?? ALL}
              options={departmentOptions}
              onValueChange={(v) => {
                setDepartment(v)
                setPage(0)
              }}
            />
            {compact ? (
              <Select
                aria-label={t('sortLabel')}
                className={COMPACT_SELECT}
                value={sort ? `${sort.key}-${sort.dir}` : UNSORTED}
                options={sortOptions}
                onValueChange={(v) => {
                  setSort(sortFromOption(v))
                  setPage(0)
                }}
              />
            ) : null}
            <p className="text-sm max-lg:basis-full lg:ml-auto text-muted tabular-nums" aria-live="polite">
              {t('resultCount', { shown: sorted.length.toLocaleString(), count: participants.length.toLocaleString() })}
            </p>
          </div>

          {sorted.length === 0 ? (
            <EmptyState icon={<Search />} title={t('noResultsTitle')} description={t('noResultsBody')} />
          ) : (
            <>
              {compact ? (
                <ParticipantCards rows={rows} winCounts={winCounts} onView={onView} onEdit={onEdit} onDelete={onDelete} />
              ) : (
                <ParticipantsTable
                  rows={rows}
                  winCounts={winCounts}
                  sort={sort}
                  onSort={onSort}
                  onView={onView}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              )}
              {compact && bounds.pageCount === 1 ? null : (
                <nav
                  aria-label={t('paginationLabel')}
                  className="flex items-center gap-3 text-sm text-muted max-lg:justify-between lg:justify-end"
                >
                  <span className="text-center tabular-nums max-lg:order-1">
                    {t('pageRange', {
                      from: (bounds.start + 1).toLocaleString(),
                      to: bounds.end.toLocaleString(),
                      total: sorted.length.toLocaleString(),
                    })}
                  </span>
                  <Button
                    variant={compact ? 'primary' : 'ghost'}
                    size={compact ? 'md' : 'sm'}
                    icon={<ChevronLeft aria-hidden />}
                    aria-label={t('prevPage')}
                    disabled={bounds.page === 0}
                    onClick={() => goToPage(bounds.page - 1)}
                  >
                    {compact ? t('prevShort') : null}
                  </Button>
                  <Button
                    variant={compact ? 'primary' : 'ghost'}
                    size={compact ? 'md' : 'sm'}
                    className="max-lg:order-2"
                    aria-label={t('nextPage')}
                    disabled={bounds.page >= bounds.pageCount - 1}
                    onClick={() => goToPage(bounds.page + 1)}
                  >
                    {compact ? t('nextShort') : null}
                    <ChevronRight aria-hidden />
                  </Button>
                </nav>
              )}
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
