import { useId, useRef, useState, type ReactNode } from 'react'
import { DatabaseBackup, FileDown, FileUp, RefreshCcw, Sparkles, Trash2 } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Dialog,
  DialogActions,
  Input,
  Label,
  Switch,
  toast,
} from '@/components/common'
import { loadDemoEvent } from '@/components/dashboard/loadDemo'
import { errorMessage, exportResults } from '@/components/winners/exportResults'
import { useT } from '@/i18n'
import { downloadBlob, exportFileName } from '@/services/export'
import { useEventStore } from '@/store/eventStore'
import { backupErrorMessage } from './messages'

type OpenDialog = 'demo' | 'new-event' | 'reset' | null

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="border-b border-line py-5 first:pt-0 last:border-b-0 last:pb-0">
      <h4 className="text-sm font-medium text-fg">{title}</h4>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2 max-sm:[&>button]:w-full">{children}</div>
    </section>
  )
}

export function DataSettingsCard() {
  const t = useT('settings')
  const td = useT('dashboard')
  const fileInput = useRef<HTMLInputElement>(null)
  const [pendingBackup, setPendingBackup] = useState<File | null>(null)
  const [open, setOpen] = useState<OpenDialog>(null)
  const [exporting, setExporting] = useState(false)
  const close = (next: boolean) => {
    if (!next) setOpen(null)
  }

  const exportBackup = async () => {
    setExporting(true)
    try {
      const s = useEventStore.getState()
      const blob = await s.exportBackup()
      const file = exportFileName(s.data.event.name, 'backup', new Date()).replace(/\.xlsx$/, '.json')
      downloadBlob(blob, file)
      toast.success(t('backupExported', { file }))
    } catch (e) {
      toast.error(t('backupExportFailed', { message: errorMessage(e) }))
    } finally {
      setExporting(false)
    }
  }

  const importBackup = async () => {
    if (!pendingBackup) return
    const r = await useEventStore.getState().importBackup(pendingBackup)
    if (r.ok) {
      const s = r.value.state
      toast.success(t('importDone', { participants: s.participants.length, prizes: s.prizes.length, winners: s.winners.length }))
    } else {
      toast.error(backupErrorMessage(t, r.error))
    }
  }

  const exportXlsx = (kind: 'participants' | 'full-results') => {
    try {
      const file = exportResults(kind, useEventStore.getState().data)
      toast.success(t('exportDone', { file }))
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <Card>
      <CardHeader className="max-lg:px-4 max-lg:pt-4 max-lg:pb-3">
        <CardTitle>{t('dataTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="max-lg:px-4 max-lg:pb-4">
        <Section title={t('backupHeading')} hint={t('backupHint')}>
          <Button icon={<DatabaseBackup />} loading={exporting} onClick={() => void exportBackup()}>
            {t('exportBackup')}
          </Button>
          <Button icon={<FileUp />} onClick={() => fileInput.current?.click()}>
            {t('importBackup')}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            aria-label={t('importBackup')}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) setPendingBackup(file)
            }}
          />
        </Section>
        <Section title={t('exportsHeading')}>
          <Button icon={<FileDown />} onClick={() => exportXlsx('participants')}>
            {t('exportParticipants')}
          </Button>
          <Button icon={<FileDown />} onClick={() => exportXlsx('full-results')}>
            {t('exportFullResults')}
          </Button>
        </Section>
        <Section title={t('demoHeading')} hint={t('demoHint')}>
          <Button icon={<Sparkles />} onClick={() => setOpen('demo')}>
            {t('loadDemo')}
          </Button>
        </Section>
        <Section title={t('dangerHeading')} hint={`${t('newEventHint')} ${t('resetAppHint')}`}>
          <Button variant="danger" icon={<RefreshCcw />} onClick={() => setOpen('new-event')}>
            {t('newEvent')}
          </Button>
          <Button variant="danger" icon={<Trash2 />} onClick={() => setOpen('reset')}>
            {t('resetApp')}
          </Button>
        </Section>
      </CardContent>

      <ConfirmDialog
        open={pendingBackup !== null}
        onOpenChange={(o) => !o && setPendingBackup(null)}
        title={t('importTitle')}
        description={t('importBody', { file: pendingBackup?.name ?? '' })}
        tone="danger"
        confirmLabel={t('importConfirm')}
        onConfirm={importBackup}
      />
      <ConfirmDialog
        open={open === 'demo'}
        onOpenChange={close}
        title={t('loadDemo')}
        description={t('demoHint')}
        confirmLabel={t('loadDemo')}
        onConfirm={() => {
          const r = loadDemoEvent()
          toast.success(td('demoLoaded', r))
        }}
      />
      <NewEventDialog open={open === 'new-event'} onOpenChange={close} />
      <ConfirmDialog
        open={open === 'reset'}
        onOpenChange={close}
        title={t('resetAppTitle')}
        description={t('resetAppBody')}
        tone="danger"
        requireText="RESET"
        confirmLabel={t('resetAppConfirm')}
        onConfirm={async () => {
          await useEventStore.getState().resetApplication()
          toast.success(t('resetAppDone'))
        }}
      />
    </Card>
  )
}

const NEW_EVENT_TEXT = 'NEW EVENT'

function NewEventDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useT('settings')
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t('newEventTitle')} description={t('newEventBody')} size="sm">
      <NewEventBody onOpenChange={onOpenChange} />
    </Dialog>
  )
}

function NewEventBody({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const t = useT('settings')
  const tc = useT('common')
  const inputId = useId()
  const switchId = useId()
  const [keep, setKeep] = useState(true)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const gated = typed.trim() !== NEW_EVENT_TEXT

  const submit = async () => {
    if (gated || busy) return
    setBusy(true)
    try {
      const r = await useEventStore.getState().newEvent({ keepParticipants: keep })
      if (!r.ok) return // another window saved first (ConflictNotice); the dialog stays open to repeat
      toast.success(t('newEventDone'))
      onOpenChange(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <div className="mb-5 flex items-center justify-between gap-4">
        <Label htmlFor={switchId} className="mb-0 text-sm text-fg">
          {t('keepParticipants')}
        </Label>
        <Switch id={switchId} checked={keep} onCheckedChange={setKeep} disabled={busy} />
      </div>
      <Label htmlFor={inputId}>{tc('typeToConfirm', { text: NEW_EVENT_TEXT })}</Label>
      <Input
        id={inputId}
        value={typed}
        autoComplete="off"
        spellCheck={false}
        placeholder={NEW_EVENT_TEXT}
        onChange={(e) => setTyped(e.target.value)}
        disabled={busy}
      />
      <DialogActions>
        <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
          {tc('cancel')}
        </Button>
        <Button type="submit" variant="danger" disabled={gated} loading={busy}>
          {t('newEventConfirm')}
        </Button>
      </DialogActions>
    </form>
  )
}
