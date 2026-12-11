import { useMemo, useState, type DragEvent, type ReactNode } from 'react'
import { Check, FileSpreadsheet, Upload } from 'lucide-react'
import { Badge, Button, Dialog, Select, Stat, Table, TBody, TD, TH, THead, TR, toast } from '@/components/common'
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
      className="max-h-[92vh] max-w-5xl overflow-y-auto"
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
    <div className="space-y-6">
      <StepIndicator current={step} />
      {fileName && step !== 'upload' ? (
        <p className="flex items-center gap-2 text-xs text-muted">
          <FileSpreadsheet aria-hidden className="size-3.5 text-gold" />
          {t('fileLabel', { name: fileName })}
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
          <div className="flex items-start gap-4 rounded-sm border border-gold/30 p-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-gold text-gold">
              <Check aria-hidden className="size-5" />
            </span>
            <div>
              <h3 className="font-display text-2xl font-semibold text-champagne">{t('doneTitle')}</h3>
              <p className="mt-1 text-sm text-fg">{t('doneAdded', { count: result.added })}</p>
              {result.skipped > 0 ? <p className="mt-1 text-sm text-muted">{t('doneSkipped', { count: result.skipped })}</p> : null}
            </div>
          </div>
          <div className="flex justify-end">
            <Button variant="solid" onClick={onClose}>
              {tc('close')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function StepIndicator({ current }: { current: Step }) {
  const t = useT('participants')
  const currentIndex = STEPS.indexOf(current)
  return (
    <ol aria-label={t('stepsLabel')} className="flex flex-wrap items-center gap-x-2 gap-y-2 text-xs">
      {STEPS.map((s, i) => {
        const state = i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'todo'
        return (
          <li key={s} aria-current={state === 'current' ? 'step' : undefined} className="flex items-center gap-2">
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full border tabular-nums',
                state === 'current' && 'border-gold text-gold',
                state === 'done' && 'border-gold/50 bg-gold/10 text-gold',
                state === 'todo' && 'border-line text-muted',
              )}
            >
              {state === 'done' ? <Check aria-hidden className="size-3" /> : i + 1}
            </span>
            <span className={cn(state === 'current' ? 'text-champagne' : 'text-muted')}>{t(STEP_LABEL[s])}</span>
            {i < STEPS.length - 1 ? <span aria-hidden className="mx-1 h-px w-6 bg-line" /> : null}
          </li>
        )
      })}
    </ol>
  )
}

function UploadStep({ busy, error, onFile }: { busy: boolean; error: WizardError | null; onFile: (file: File) => void }) {
  const t = useT('participants')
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
          'flex cursor-pointer flex-col items-center justify-center rounded-sm border border-dashed px-6 py-14 text-center transition-colors duration-200',
          dragging ? 'border-gold/60 bg-gold/[0.04]' : 'border-gold/30 hover:border-gold/60',
          busy && 'pointer-events-none opacity-60',
        )}
      >
        <span className="mb-4 flex size-14 items-center justify-center rounded-full border border-gold/50 text-gold">
          <Upload aria-hidden className="size-6 stroke-[1.25]" />
        </span>
        <span className="font-display text-xl font-semibold text-champagne">{busy ? t('reading') : t('dropTitle')}</span>
        <span className="mt-2 text-sm text-muted">{t('dropBody')}</span>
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
        <p role="alert" className="rounded-sm border border-danger/40 bg-danger/[0.06] px-3 py-2 text-sm text-danger">
          {errorMessage(t, error)}
        </p>
      ) : null}
    </div>
  )
}

function StepActions({ onBack, children }: { onBack?: () => void; children?: ReactNode }) {
  const tc = useT('common')
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line pt-5">
      {onBack ? (
        <Button variant="ghost" onClick={onBack}>
          {tc('back')}
        </Button>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-3">{children}</div>
    </div>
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
                'flex items-center justify-between gap-3 rounded-sm border px-4 py-3 text-left text-sm transition-colors duration-200',
                active ? 'border-gold text-champagne' : 'border-line text-fg hover:border-gold/40',
                'disabled:cursor-not-allowed disabled:opacity-40',
              )}
            >
              <span className="truncate">{s.name}</span>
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
        <Button onClick={onNext} disabled={!sheets[selected] || !isUsableSheet(sheets[selected])}>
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
                {f === 'fullName' ? <span className="text-gold"> *</span> : null}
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
        <Table containerClassName="max-h-80 rounded-sm border border-line">
          <THead>
            <TR>
              {sheet.headers.map((h, i) => {
                const field = fieldByCol.get(i)
                return (
                  <TH key={i} className={cn('normal-case tracking-normal', field ? 'text-gold' : 'text-muted')}>
                    <span className="block">{h}</span>
                    <span className="block text-[10px] uppercase tracking-[0.2em] opacity-70">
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
          <p className="mt-2 text-xs text-muted">{t('extraColumnsNote', { columns: extraColumns.join(', ') })}</p>
        ) : null}
      </div>

      {mapping.fullName === null ? (
        <p role="alert" className="text-sm text-danger">
          {t('mapNameRequired')}
        </p>
      ) : null}
      <StepActions onBack={onBack}>
        <Button onClick={onNext} disabled={mapping.fullName === null}>
          {tc('next')}
        </Button>
      </StepActions>
    </div>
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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(([key, value]) => (
          <div key={key} data-testid={`stat-${key}`} className="rounded-sm border border-line p-4">
            <Stat label={t(key)} value={value} />
          </div>
        ))}
      </div>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl font-semibold text-champagne">{t('issuesTitle')}</h3>
          {report.issues.length > 0 ? (
            <div role="group" aria-label={t('issuesFilterLabel')} className="flex gap-1">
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
            <Table containerClassName="max-h-72 rounded-sm border border-line" aria-label={t('issuesTitle')}>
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
                      <Badge variant={issue.severity === 'error' ? 'danger' : 'gold'}>
                        {issue.severity === 'error' ? t('severityError') : t('severityWarning')}
                      </Badge>
                    </TD>
                    <TD className="h-10">{issueMessage(t, issue)}</TD>
                    <TD className="h-10 text-muted">{issue.field ? t(FIELD_LABEL[issue.field]) : '—'}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            {filtered.length > shown.length ? (
              <p className="mt-2 text-xs text-muted">{t('moreIssues', { count: filtered.length - shown.length })}</p>
            ) : null}
          </>
        )}
      </section>

      <StepActions onBack={onBack}>
        <Button variant="solid" disabled={stats.valid === 0} onClick={() => onConfirm(report)}>
          {t('importConfirm', { count: stats.valid })}
        </Button>
      </StepActions>
    </div>
  )
}
