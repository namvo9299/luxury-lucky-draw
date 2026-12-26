import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Check, FileSpreadsheet, Upload } from 'lucide-react'
import { Badge, Button, Dialog, DialogActions, Select, Stat, Table, TBody, TD, TH, THead, TR, toast } from '@/components/common'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useT, type TFunction } from '@/i18n'
import {
  autoMap,
  checkFileSize,
  FIELD_KEYS,
  MAX_NAME_LENGTH,
  readWorkbook,
  validateRows,
  type ColumnMapping,
  type FieldKey,
  type ImportErrorCode,
  type ImportIssue,
  type ImportReport,
  type SheetData,
} from '@/services/excel'
import { useEventStore } from '@/store/eventStore'
import { cn } from '@/utils/cn'
import { nowIso } from '@/utils/dates'

export interface ImportWizardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type Step = 'upload' | 'sheet' | 'map' | 'review' | 'done'
const STEPS: readonly Step[] = ['upload', 'sheet', 'map', 'review', 'done']
const STEP_LABEL = {
  upload: 'stepUpload',
  sheet: 'stepSheet',
  map: 'stepMap',
  review: 'stepReview',
  done: 'stepDone',
} as const

const FIELD_LABEL = {
  employeeId: 'fieldEmployeeId',
  fullName: 'fieldFullName',
  department: 'fieldDepartment',
  email: 'fieldEmail',
} as const satisfies Record<FieldKey, string>

const PREVIEW_ROWS = 8
const MAX_ISSUES_SHOWN = 200
/** Width at which `Dialog` turns into a bottom sheet. */
const PHONE_QUERY = '(max-width: 639.98px)'
const NOT_MAPPED = '__none__'

type WizardError = { code: ImportErrorCode | 'ALL_SHEETS_EMPTY'; maxBytes?: number }

function isUsableSheet(s: SheetData): boolean {
  return s.headerRowIndex >= 0 && s.rows.length > 0
}

function readFileBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') return file.arrayBuffer()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error ?? new Error('read failed'))
    reader.readAsArrayBuffer(file)
  })
}

function errorMessage(t: TFunction<'participants'>, error: WizardError): string {
  return t(`importError_${error.code}`, { max: Math.round((error.maxBytes ?? 10 * 1024 * 1024) / (1024 * 1024)) })
}

function issueMessage(t: TFunction<'participants'>, issue: ImportIssue): string {
  return t(`issue_${issue.code}`, { max: MAX_NAME_LENGTH })
}

export function ImportWizard({ open, onOpenChange }: ImportWizardProps) {
  const t = useT('participants')
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('importTitle')}
      description={t('importDescription')}
      size="lg"
      className="max-w-5xl"
    >
      <WizardBody onClose={() => onOpenChange(false)} />
    </Dialog>
  )
}

function WizardBody({ onClose }: { onClose: () => void }) {
  const t = useT('participants')
  const tc = useT('common')
  const [step, setStep] = useState<Step>('upload')
  const [fileName, setFileName] = useState('')
  const [sheets, setSheets] = useState<SheetData[]>([])
  const [sheetIndex, setSheetIndex] = useState(0)
  const [mappedSheet, setMappedSheet] = useState<number | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping>(() => autoMap([]))
  const [error, setError] = useState<WizardError | null>(null)
  const [busy, setBusy] = useState(false)
  const [reviewNow, setReviewNow] = useState('')
  const [result, setResult] = useState<{ added: number; skipped: number } | null>(null)

  const sheet = sheets[sheetIndex]

  // Every step starts at its top, whatever the previous one was scrolled to.
  const bodyRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (step !== 'upload') bodyRef.current?.scrollIntoView?.({ block: 'start' })
  }, [step])

  const goToMap = (index: number, list: readonly SheetData[] = sheets) => {
    const s = list[index]
    if (!s) return
    if (mappedSheet !== index) {
      setMapping(autoMap(s.headers))
      setMappedSheet(index)
    }
    setSheetIndex(index)
    setStep('map')
  }

  const handleFile = async (file: File) => {
    setError(null)
    const size = checkFileSize(file.size)
    if (!size.ok) {
      setError(size.error)
      return
    }
    setBusy(true)
    try {
      const buffer = await readFileBuffer(file)
      const r = readWorkbook(buffer, file.name)
      if (!r.ok) {
        setError(r.error)
        return
      }
      const list = r.value.sheets
      const usable = list.flatMap((s, i) => (isUsableSheet(s) ? [i] : []))
      if (usable.length === 0) {
        setError({ code: 'ALL_SHEETS_EMPTY' })
        return
      }
      setFileName(file.name)
      setSheets(list)
      setMappedSheet(null)
      const first = usable[0] ?? 0
      if (usable.length === 1) {
        // goToMap reads mappedSheet from this render (stale), so map explicitly.
        setMapping(autoMap(list[first]?.headers ?? []))
        setMappedSheet(first)
        setSheetIndex(first)
        setStep('map')
      } else {
        setSheetIndex(first)
        setStep('sheet')
      }
    } catch {
      setError({ code: 'UNREADABLE_FILE' })
    } finally {
      setBusy(false)
    }
  }

  const confirmImport = (report: ImportReport) => {
    const r = useEventStore.getState().importParticipants(report.valid)
    setResult(r)
    setStep('done')
    toast.success(t('importToast', { count: r.added }))
  }

  return (
    <div ref={bodyRef} className="space-y-5 sm:space-y-6">
      <StepIndicator current={step} />
      {fileName && step !== 'upload' ? (
        <p className="flex items-center gap-2 text-xs text-muted">
          <FileSpreadsheet aria-hidden className="size-3.5 shrink-0 text-primary" />
          <span className="min-w-0 wrap-anywhere">{t('fileLabel', { name: fileName })}</span>
        </p>
      ) : null}

      {step === 'upload' && <UploadStep busy={busy} error={error} onFile={(f) => void handleFile(f)} />}

      {step === 'sheet' && (
        <SheetStep
          sheets={sheets}
          selected={sheetIndex}
          onSelect={setSheetIndex}
          onBack={() => setStep('upload')}
          onNext={() => goToMap(sheetIndex)}
        />
      )}

      {step === 'map' && sheet && (
        <MapStep
          sheet={sheet}
          mapping={mapping}
          onChange={setMapping}
          onBack={() => setStep('sheet')}
          onNext={() => {
            setReviewNow(nowIso())
            setStep('review')
          }}
        />
      )}

      {step === 'review' && sheet && (
        <ReviewStep sheet={sheet} mapping={mapping} now={reviewNow} onBack={() => setStep('map')} onConfirm={confirmImport} />
      )}

      {step === 'done' && result && (
        <div className="space-y-6">
          <div className="flex items-start gap-4 rounded-card border border-primary/30 p-4 sm:p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-primary text-primary">
              <Check aria-hidden className="size-5" />
            </span>
            <div>
              <h3 className="font-display text-2xl font-semibold text-fg">{t('doneTitle')}</h3>
              <p className="mt-1 text-sm text-fg">{t('doneAdded', { count: result.added })}</p>
              {result.skipped > 0 ? <p className="mt-1 text-sm text-muted">{t('doneSkipped', { count: result.skipped })}</p> : null}
            </div>
          </div>
          <DialogActions>
            <Button variant="solid" onClick={onClose}>
              {tc('close')}
            </Button>
          </DialogActions>
        </div>
      )}
    </div>
  )
}

function StepIndicator({ current }: { current: Step }) {
  const t = useT('participants')
  const phone = useMediaQuery(PHONE_QUERY)
  const currentIndex = STEPS.indexOf(current)
  if (phone) {
    return (
      <div>
        <p className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-medium text-fg">{t(STEP_LABEL[current])}</span>
          <span className="text-xs text-muted tabular-nums">
            {t('stepProgress', { step: currentIndex + 1, total: STEPS.length })}
          </span>
        </p>
        <div aria-hidden className="mt-2 flex gap-1">
          {STEPS.map((s, i) => (
            <span key={s} className={cn('h-1 flex-1 rounded-full', i <= currentIndex ? 'bg-primary' : 'bg-surface-2')} />
          ))}
        </div>
      </div>
    )
  }
  return (
    <ol aria-label={t('stepsLabel')} className="flex flex-wrap items-center gap-x-2 gap-y-2 text-xs">
      {STEPS.map((s, i) => {
        const state = i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'todo'
        return (
          <li key={s} aria-current={state === 'current' ? 'step' : undefined} className="flex items-center gap-2">
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full border tabular-nums',
                state === 'current' && 'border-primary text-primary',
                state === 'done' && 'border-primary/40 bg-primary/10 text-primary-strong',
                state === 'todo' && 'border-line text-muted',
              )}
            >
              {state === 'done' ? <Check aria-hidden className="size-3" /> : i + 1}
            </span>
            <span className={cn(state === 'current' ? 'text-fg' : 'text-muted')}>{t(STEP_LABEL[s])}</span>
            {i < STEPS.length - 1 ? <span aria-hidden className="mx-1 h-px w-6 bg-line" /> : null}
          </li>
        )
      })}
    </ol>
  )
}

function UploadStep({ busy, error, onFile }: { busy: boolean; error: WizardError | null; onFile: (file: File) => void }) {
  const t = useT('participants')
  const touch = useMediaQuery('(pointer: coarse)')
  const [dragging, setDragging] = useState(false)

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) onFile(file)
  }

  return (
    <div className="space-y-3">
      <label
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'relative flex cursor-pointer flex-col items-center justify-center rounded-card border border-dashed px-6 py-10 text-center transition-colors duration-200 sm:py-14 phone-landscape:py-6',
          'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
          dragging ? 'border-primary/60 bg-primary/5' : 'border-primary/30 hover:border-primary/60',
          busy && 'pointer-events-none opacity-60',
        )}
      >
        <span className="mb-4 flex size-14 items-center justify-center rounded-full border border-primary/50 text-primary">
          <Upload aria-hidden className="size-6 stroke-[1.25]" />
        </span>
        <span className="font-display text-xl font-semibold text-fg">{busy ? t('reading') : touch ? t('tapTitle') : t('dropTitle')}</span>
        <span className="mt-2 text-sm text-muted">{touch ? t('tapBody') : t('dropBody')}</span>
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          aria-label={t('uploadInputLabel')}
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) onFile(file)
            e.target.value = ''
          }}
        />
      </label>
      {error ? (
        <p role="alert" className="rounded-control border border-danger/40 bg-danger/[0.06] px-3 py-2 text-sm text-danger">
          {errorMessage(t, error)}
        </p>
      ) : null}
    </div>
  )
}

/** Back and forward buttons; must be the last child of its step, which ends the dialog body. */
function StepActions({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  const tc = useT('common')
  return (
    <DialogActions className="sm:justify-between sm:border-t sm:border-line sm:pt-4">
      <Button variant="ghost" onClick={onBack}>
        {tc('back')}
      </Button>
      {children}
    </DialogActions>
  )
}

function SheetStep({
  sheets,
  selected,
  onSelect,
  onBack,
  onNext,
}: {
  sheets: readonly SheetData[]
  selected: number
  onSelect: (i: number) => void
  onBack: () => void
  onNext: () => void
}) {
  const t = useT('participants')
  const tc = useT('common')
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t('sheetPrompt')}</p>
      <div role="radiogroup" aria-label={t('stepSheet')} className="grid gap-2 sm:grid-cols-2">
        {sheets.map((s, i) => {
          const usable = isUsableSheet(s)
          const active = i === selected
          return (
            <button
              key={`${s.name}-${i}`}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={!usable}
              onClick={() => onSelect(i)}
              className={cn(
                'flex items-center justify-between gap-3 rounded-control border px-4 py-3 text-left text-sm transition-colors duration-200',
                active ? 'border-primary bg-primary/5 text-primary-strong' : 'border-line text-fg hover:border-primary/40',
                'disabled:cursor-not-allowed disabled:opacity-40',
              )}
            >
              <span className="min-w-0 wrap-anywhere">{s.name}</span>
              {usable ? (
                <span className="shrink-0 text-xs text-muted tabular-nums">{t('sheetRows', { count: s.rows.length })}</span>
              ) : (
                <Badge>{t('sheetEmpty')}</Badge>
              )}
            </button>
          )
        })}
      </div>
      <StepActions onBack={onBack}>
        <Button variant="solid" onClick={onNext} disabled={!sheets[selected] || !isUsableSheet(sheets[selected])}>
          {tc('next')}
        </Button>
      </StepActions>
    </div>
  )
}

function MapStep({
  sheet,
  mapping,
  onChange,
  onBack,
  onNext,
}: {
  sheet: SheetData
  mapping: ColumnMapping
  onChange: (m: ColumnMapping) => void
  onBack: () => void
  onNext: () => void
}) {
  const t = useT('participants')
  const tc = useT('common')
  const options = useMemo(
    () => [{ value: NOT_MAPPED, label: t('notMapped') }, ...sheet.headers.map((h, i) => ({ value: String(i), label: h }))],
    [sheet.headers, t],
  )
  const fieldByCol = useMemo(() => {
    const m = new Map<number, FieldKey>()
    for (const f of FIELD_KEYS) {
      const c = mapping[f]
      if (c !== null) m.set(c, f)
    }
    return m
  }, [mapping])
  const extraColumns = sheet.headers.filter((_, i) => !fieldByCol.has(i))

  const setField = (field: FieldKey, value: string) => {
    const col = value === NOT_MAPPED ? null : Number(value)
    const next: ColumnMapping = { ...mapping }
    if (col !== null) for (const f of FIELD_KEYS) if (next[f] === col) next[f] = null
    next[field] = col
    onChange(next)
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">{t('mapPrompt')}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FIELD_KEYS.map((f) => {
          const label = t(FIELD_LABEL[f])
          return (
            <div key={f}>
              <p className="mb-1.5 text-xs font-medium text-muted">
                {label}
                {f === 'fullName' ? <span className="text-primary"> *</span> : null}
              </p>
              <Select
                aria-label={t('mapColumnFor', { field: label })}
                value={mapping[f] === null ? NOT_MAPPED : String(mapping[f])}
                onValueChange={(v) => setField(f, v)}
                options={options}
              />
            </div>
          )
        })}
      </div>

      <div>
        <p className="mb-2 text-xs text-muted">{t('previewTitle', { count: Math.min(PREVIEW_ROWS, sheet.rows.length) })}</p>
        <Table containerClassName="rounded-card border border-line sm:max-h-80">
          <THead>
            <TR>
              {sheet.headers.map((h, i) => {
                const field = fieldByCol.get(i)
                return (
                  <TH key={i} className={field ? 'text-primary' : 'text-muted'}>
                    <span className="block">{h}</span>
                    <span className="block text-[11px]">
                      {field ? t(FIELD_LABEL[field]) : t('extraColumnTag')}
                    </span>
                  </TH>
                )
              })}
            </TR>
          </THead>
          <TBody>
            {sheet.rows.slice(0, PREVIEW_ROWS).map((row, r) => (
              <TR key={r}>
                {sheet.headers.map((_, c) => (
                  <TD key={c} className={cn('h-10 whitespace-nowrap', fieldByCol.has(c) ? 'text-fg' : 'text-muted')}>
                    {row[c] ?? ''}
                  </TD>
                ))}
              </TR>
            ))}
          </TBody>
        </Table>
        {extraColumns.length > 0 ? (
          <p className="mt-2 text-xs wrap-anywhere text-muted">{t('extraColumnsNote', { columns: extraColumns.join(', ') })}</p>
        ) : null}
      </div>

      {mapping.fullName === null ? (
        <p role="alert" className="text-sm text-danger">
          {t('mapNameRequired')}
        </p>
      ) : null}
      <StepActions onBack={onBack}>
        <Button variant="solid" onClick={onNext} disabled={mapping.fullName === null}>
          {tc('next')}
        </Button>
      </StepActions>
    </div>
  )
}

/** Phone version of the issues table. */
function IssueList({ issues }: { issues: readonly ImportIssue[] }) {
  const t = useT('participants')
  return (
    <ul role="list" aria-label={t('issuesTitle')} className="divide-y divide-line rounded-card border border-line">
      {issues.map((issue, i) => (
        <li key={`${issue.rowNumber}-${issue.code}-${i}`} className="px-3 py-2.5 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted tabular-nums">
              {[
                issue.rowNumber > 0 ? t('issueRow', { row: issue.rowNumber }) : null,
                issue.field ? t(FIELD_LABEL[issue.field]) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <Badge variant={issue.severity === 'error' ? 'danger' : 'primary'}>
              {issue.severity === 'error' ? t('severityError') : t('severityWarning')}
            </Badge>
          </div>
          <p className="mt-1 leading-relaxed text-fg">{issueMessage(t, issue)}</p>
        </li>
      ))}
    </ul>
  )
}

type IssueFilter = 'all' | 'error' | 'warning'

function ReviewStep({
  sheet,
  mapping,
  now,
  onBack,
  onConfirm,
}: {
  sheet: SheetData
  mapping: ColumnMapping
  now: string
  onBack: () => void
  onConfirm: (report: ImportReport) => void
}) {
  const t = useT('participants')
  const phone = useMediaQuery(PHONE_QUERY)
  const participants = useEventStore((s) => s.data.participants)
  // Validated once against the list as it was on entering the step.
  const [existing] = useState(participants)
  const report = useMemo(() => validateRows(sheet, mapping, existing, now), [sheet, mapping, existing, now])
  const [filter, setFilter] = useState<IssueFilter>('all')

  const errorCount = report.issues.filter((i) => i.severity === 'error').length
  const warningCount = report.issues.length - errorCount
  const filtered = filter === 'all' ? report.issues : report.issues.filter((i) => i.severity === filter)
  const shown = filtered.slice(0, MAX_ISSUES_SHOWN)
  const { stats } = report

  const tiles = [
    ['statTotal', stats.totalRows],
    ['statWillImport', stats.valid],
    ['statDuplicatesInFile', stats.duplicatesInFile],
    ['statAlreadyExist', stats.duplicatesExisting],
    ['statInvalid', stats.invalid],
    ['statEmptySkipped', stats.emptySkipped],
    ['statWarnings', stats.warnings],
  ] as const

  const filters: readonly [IssueFilter, string][] = [
    ['all', t('filterAll', { count: report.issues.length })],
    ['error', t('filterErrors', { count: errorCount })],
    ['warning', t('filterWarnings', { count: warningCount })],
  ]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {tiles.map(([key, value]) => (
          <div
            key={key}
            data-testid={`stat-${key}`}
            className="flex flex-col rounded-card border border-line max-sm:px-3 max-sm:py-2.5 max-sm:first:col-span-2 sm:p-4"
          >
            {phone ? (
              <>
                <span className="text-xs text-muted">{t(key)}</span>
                <span className="mt-1 font-display text-2xl leading-none font-semibold text-fg tabular-nums">{value}</span>
              </>
            ) : (
              <Stat label={t(key)} value={value} />
            )}
          </div>
        ))}
      </div>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl font-semibold text-fg">{t('issuesTitle')}</h3>
          {report.issues.length > 0 ? (
            <div role="group" aria-label={t('issuesFilterLabel')} className="flex flex-wrap gap-1">
              {filters.map(([value, label]) => (
                <Button
                  key={value}
                  size="sm"
                  variant={filter === value ? 'primary' : 'ghost'}
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
        {report.issues.length === 0 ? (
          <p className="text-sm text-muted">{t('noIssues')}</p>
        ) : (
          <>
            {phone ? (
              <IssueList issues={shown} />
            ) : (
              <Table containerClassName="max-h-72 rounded-card border border-line" aria-label={t('issuesTitle')}>
                <THead>
                  <TR>
                    <TH className="w-20">{t('colRow')}</TH>
                    <TH className="w-28">{t('colSeverity')}</TH>
                    <TH>{t('colMessage')}</TH>
                    <TH className="w-40">{t('colField')}</TH>
                  </TR>
                </THead>
                <TBody>
                  {shown.map((issue, i) => (
                    <TR key={`${issue.rowNumber}-${issue.code}-${i}`}>
                      <TD className="h-10 tabular-nums text-muted">{issue.rowNumber > 0 ? issue.rowNumber : '—'}</TD>
                      <TD className="h-10">
                        <Badge variant={issue.severity === 'error' ? 'danger' : 'primary'}>
                          {issue.severity === 'error' ? t('severityError') : t('severityWarning')}
                        </Badge>
                      </TD>
                      <TD className="h-10 py-2">{issueMessage(t, issue)}</TD>
                      <TD className="h-10 text-muted">{issue.field ? t(FIELD_LABEL[issue.field]) : '—'}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
            {filtered.length > shown.length ? (
              <p className="mt-2 text-xs text-muted">{t('moreIssues', { count: filtered.length - shown.length })}</p>
            ) : null}
          </>
        )}
      </section>

      <StepActions onBack={onBack}>
        <Button className="max-sm:flex-auto!" variant="solid" disabled={stats.valid === 0} onClick={() => onConfirm(report)}>
          {t('importConfirm', { count: stats.valid })}
        </Button>
      </StepActions>
    </div>
  )
}
