import { useEffect, useRef, useState, type DragEvent } from 'react'
import { Gift, Plus, Sparkles } from 'lucide-react'
import { Button, ConfirmDialog, EmptyState, toast } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { PrizeFormDialog, PrizeRow, commandErrorMessage, type DropPosition } from '@/components/prizes'
import { useT } from '@/i18n'
import { navigate } from '@/router'
import { SAMPLE_PRIZES } from '@/services/excel/sample'
import { useEventStore } from '@/store/eventStore'
import { usePrizesSorted } from '@/store/selectors'
import type { ID, Prize } from '@/types'

type FormState = { open: false } | { open: true; prize?: Prize }

/** Order after moving `dragId` before/after `targetId`; undefined when nothing changes. */
function reorderedIds(ids: readonly ID[], dragId: ID, targetId: ID, pos: DropPosition): ID[] | undefined {
  if (dragId === targetId) return undefined
  const rest = ids.filter((id) => id !== dragId)
  const at = rest.indexOf(targetId)
  if (at < 0) return undefined
  rest.splice(pos === 'before' ? at : at + 1, 0, dragId)
  return rest.every((id, i) => id === ids[i]) ? undefined : rest
}

export default function PrizesPage() {
  const t = useT('prizes')
  const tc = useT('common')
  const prizes = usePrizesSorted()
  const winners = useEventStore((s) => s.data.winners)
  const currentPrizeId = useEventStore((s) => s.data.currentPrizeId)
  const addPrize = useEventStore((s) => s.addPrize)
  const reorderPrizes = useEventStore((s) => s.reorderPrizes)
  const setPrizeEnabled = useEventStore((s) => s.setPrizeEnabled)
  const setCurrentPrize = useEventStore((s) => s.setCurrentPrize)
  const removePrize = useEventStore((s) => s.removePrize)

  const [form, setForm] = useState<FormState>({ open: false })
  const [deleting, setDeleting] = useState<Prize | undefined>(undefined)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [dragId, setDragId] = useState<ID | undefined>(undefined)
  const [over, setOver] = useState<{ id: ID; pos: DropPosition } | undefined>(undefined)
  const pendingFocus = useRef<string | undefined>(undefined)

  const ids = prizes.map((p) => p.id)
  const slots = prizes.reduce((sum, p) => sum + p.quantity, 0)
  const deletingWinners = deleting ? winners.filter((w) => w.prizeId === deleting.id).length : 0

  // Keep keyboard focus on the move button after its row moved.
  useEffect(() => {
    const key = pendingFocus.current
    if (!key) return
    pendingFocus.current = undefined
    const [id, dir] = key.split(':')
    const target =
      document.querySelector<HTMLButtonElement>(`[data-move="${id}:${dir}"]:not(:disabled)`) ??
      document.querySelector<HTMLButtonElement>(`[data-move="${id}:${dir === 'up' ? 'down' : 'up'}"]:not(:disabled)`)
    target?.focus()
  }, [prizes])

  const loadSample = () => {
    let added = 0
    for (const input of SAMPLE_PRIZES) if (addPrize(input).ok) added++
    toast.success(t('sampleLoaded', { count: added }))
  }

  const move = (id: ID, delta: -1 | 1) => {
    const from = ids.indexOf(id)
    const to = from + delta
    if (from < 0 || to < 0 || to >= ids.length) return
    const next = [...ids]
    next.splice(from, 1)
    next.splice(to, 0, id)
    pendingFocus.current = `${id}:${delta < 0 ? 'up' : 'down'}`
    const r = reorderPrizes(next)
    if (!r.ok) toast.error(commandErrorMessage(t, r.error))
  }

  const clearDrag = () => {
    setDragId(undefined)
    setOver(undefined)
  }

  const dragHandlers = (id: ID) => ({
    onDragStart: (e: DragEvent<HTMLLIElement>) => {
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', id)
      setDragId(id)
    },
    onDragOver: (e: DragEvent<HTMLLIElement>) => {
      if (dragId === undefined) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      const rect = e.currentTarget.getBoundingClientRect()
      const pos: DropPosition = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
      const effective = reorderedIds(ids, dragId, id, pos) ? { id, pos } : undefined
      if (effective?.id !== over?.id || effective?.pos !== over?.pos) setOver(effective)
    },
    onDrop: (e: DragEvent<HTMLLIElement>) => {
      e.preventDefault()
      if (dragId !== undefined && over) {
        const next = reorderedIds(ids, dragId, over.id, over.pos)
        if (next) {
          const r = reorderPrizes(next)
          if (!r.ok) toast.error(commandErrorMessage(t, r.error))
        }
      }
      clearDrag()
    },
    onDragEnd: clearDrag,
  })

  const confirmDelete = async () => {
    if (!deleting) return
    const r = await removePrize(deleting.id)
    if (!r.ok) {
      toast.error(commandErrorMessage(t, r.error))
      throw new Error(r.error.code)
    }
    toast.success(t('deleted', { name: deleting.name }))
  }

  const sampleButton = (
    <Button variant="ghost" icon={<Sparkles aria-hidden />} onClick={loadSample}>
      {t('loadSample')}
    </Button>
  )
  const addButton = (
    <Button icon={<Plus aria-hidden />} onClick={() => setForm({ open: true })}>
      {t('addPrize')}
    </Button>
  )

  return (
    <>
      <PageHeader
        eyebrow={tc('appName')}
        title={t('title')}
        description={`${t(prizes.length === 1 ? 'prizeCountOne' : 'prizeCountOther', { count: prizes.length })} · ${t(
          slots === 1 ? 'slotCountOne' : 'slotCountOther',
          { count: slots },
        )}`}
        actions={
          <>
            {prizes.length === 0 && sampleButton}
            {addButton}
          </>
        }
      />

      {prizes.length === 0 ? (
        <EmptyState
          icon={<Gift />}
          title={t('emptyTitle')}
          description={t('emptyBody')}
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              {addButton}
              {sampleButton}
            </div>
          }
        />
      ) : (
        <ol
          aria-label={t('listLabel')}
          className="flex flex-col gap-3"
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(undefined)
          }}
        >
          {prizes.map((prize, index) => (
            <PrizeRow
              key={prize.id}
              prize={prize}
              index={index}
              count={prizes.length}
              isCurrent={prize.id === currentPrizeId}
              isDragging={prize.id === dragId}
              dropPosition={over?.id === prize.id ? over.pos : undefined}
              {...dragHandlers(prize.id)}
              onMove={(delta) => move(prize.id, delta)}
              onToggleEnabled={(enabled) => {
                const r = setPrizeEnabled(prize.id, enabled)
                if (!r.ok) toast.error(commandErrorMessage(t, r.error))
              }}
              onDraw={() => {
                const r = setCurrentPrize(prize.id)
                if (!r.ok) {
                  toast.error(commandErrorMessage(t, r.error))
                  return
                }
                navigate('/draw')
              }}
              onEdit={() => setForm({ open: true, prize })}
              onDelete={() => {
                setDeleting(prize)
                setDeleteOpen(true)
              }}
            />
          ))}
        </ol>
      )}

      <PrizeFormDialog
        open={form.open}
        prize={form.open ? form.prize : undefined}
        onOpenChange={(open) => {
          if (!open) setForm((f) => (f.open ? { open: false } : f))
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        tone="danger"
        title={t('deleteTitle', { name: deleting?.name ?? '' })}
        description={deletingWinners > 0 ? t('deleteBodyWinners', { count: deletingWinners }) : t('deleteBody')}
        confirmLabel={t('deleteConfirm')}
        requireText={deletingWinners > 0 ? deleting?.name : undefined}
        onConfirm={confirmDelete}
      />
    </>
  )
}
