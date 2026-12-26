import { useState } from 'react'
import { ChevronDown, Download, RotateCcw, ShieldAlert, Trash2, Undo2 } from 'lucide-react'
import {
  Button,
  ConfirmDialog,
  Dialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Label,
  Select,
  toast,
} from '@/components/common'
import { useT } from '@/i18n'
import type { ExportKind } from '@/services/export'
import { useEventStore } from '@/store/eventStore'
import type { WinnerRecord } from '@/types'
import { usePrizesSorted, useWinnersByPrize } from '@/store/selectors'
import { formatDate, formatTime } from '@/utils/dates'
import { errorMessage, exportResults } from './exportResults'
import { lastBatch } from './filterWinners'

export function WinnersExportMenu() {
  const t = useT('winners')
  const run = (kind: ExportKind) => {
    try {
      const file = exportResults(kind, useEventStore.getState().data)
      toast.success(t('exportDone', { file }))
    } catch (e) {
      toast.error(t('exportFailed', { message: errorMessage(e) }))
    }
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button icon={<Download />}>
          {t('exportMenu')}
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent collisionPadding={8}>
        <DropdownMenuItem onSelect={() => run('winners')}>{t('exportAll')}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => run('winners-by-prize')}>{t('exportByPrize')}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => run('full-results')}>{t('exportFull')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

type OpenDialog = 'undo' | 'reset-prize' | 'reset-all' | null

export function WinnersAdminMenu() {
  const t = useT('winners')
  const winners = useEventStore((s) => s.data.winners)
  const [open, setOpen] = useState<OpenDialog>(null)
  // Fixed when the dialog opens: another window may draw while it is up.
  const [batch, setBatch] = useState<WinnerRecord[]>([])
  const first = batch[0]
  const close = (next: boolean) => {
    if (!next) setOpen(null)
  }

  const undo = () => {
    const current = lastBatch(useEventStore.getState().data.winners)[0]
    if (current && current.batchId !== first?.batchId) {
      toast.error(t('undoChanged'))
      return
    }
    const r = useEventStore.getState().undoLastBatch()
    if (r.ok) toast.success(t('undoDone'))
    else toast.error(t('nothingToUndo'))
  }

  const resetAll = () => {
    useEventStore.getState().resetAllResults()
    toast.success(t('resetAllDone'))
  }

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" icon={<ShieldAlert />}>
            {t('adminMenu')}
            <ChevronDown aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent collisionPadding={8}>
          <DropdownMenuItem
            disabled={winners.length === 0}
            onSelect={() => {
              setBatch(lastBatch(winners))
              setOpen('undo')
            }}
          >
            <Undo2 aria-hidden />
            {t('undoLast')}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={winners.length === 0} onSelect={() => setOpen('reset-prize')}>
            <RotateCcw aria-hidden />
            {t('resetPrize')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem tone="danger" disabled={winners.length === 0} onSelect={() => setOpen('reset-all')}>
            <Trash2 aria-hidden />
            {t('resetAll')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={open === 'undo'}
        onOpenChange={close}
        title={t('undoTitle')}
        tone="danger"
        confirmLabel={t('undoConfirm')}
        description={
          first ? (
            <>
              {t('undoBody')}
              <span className="mt-3 block text-fg" data-testid="undo-batch-info">
                {t('undoBatchInfo', {
                  prize: first.prizeName,
                  count: batch.length,
                  date: formatDate(first.drawnAt),
                  time: formatTime(first.drawnAt),
                })}
              </span>
              <span className="mt-1 block font-display text-lg leading-snug wrap-anywhere text-fg">
                {batch.map((w) => w.snapshot.fullName).join(', ')}
              </span>
            </>
          ) : (
            t('nothingToUndo')
          )
        }
        onConfirm={undo}
      />

      <ResetPrizeDialog open={open === 'reset-prize'} onOpenChange={close} />

      <ConfirmDialog
        open={open === 'reset-all'}
        onOpenChange={close}
        title={t('resetAllTitle')}
        description={t('resetAllBody', { count: winners.length })}
        tone="danger"
        requireText="RESET"
        confirmLabel={t('resetAllConfirm')}
        onConfirm={resetAll}
      />
    </>
  )
}

function ResetPrizeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useT('winners')
  const tc = useT('common')
  const prizes = usePrizesSorted()
  const byPrize = useWinnersByPrize()
  const withWinners = prizes.filter((p) => (byPrize[p.id]?.length ?? 0) > 0)
  const [chosen, setChosen] = useState<string>('')
  const prizeId = withWinners.some((p) => p.id === chosen) ? chosen : (withWinners[0]?.id ?? '')
  const prize = prizes.find((p) => p.id === prizeId)
  const count = byPrize[prizeId]?.length ?? 0

  const confirm = () => {
    if (!prize) return
    const r = useEventStore.getState().resetPrize(prize.id)
    if (r.ok) {
      toast.success(t('resetPrizeDone', { prize: prize.name }))
      onOpenChange(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('resetPrizeTitle')}
      description={t('resetPrizeBody')}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {tc('cancel')}
          </Button>
          <Button variant="danger" disabled={!prize || count === 0} onClick={confirm}>
            {t('resetPrizeConfirm')}
          </Button>
        </>
      }
    >
      <Label htmlFor="reset-prize-select">{t('resetPrizeChoose')}</Label>
      <Select
        id="reset-prize-select"
        value={prizeId}
        onValueChange={setChosen}
        options={withWinners.map((p) => ({ value: p.id, label: p.name }))}
      />
      <p className="mt-3 text-sm text-fg">{t('resetPrizeCount', { count })}</p>
    </Dialog>
  )
}
