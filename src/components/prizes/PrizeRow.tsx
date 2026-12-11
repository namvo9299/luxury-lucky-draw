import type { DragEvent } from 'react'
import { ChevronDown, ChevronUp, GripVertical, Pencil, Sparkles, Trash2 } from 'lucide-react'
import { Badge, Button, Card, Switch, type BadgeVariant } from '@/components/common'
import { useImageUrl } from '@/hooks/useImageUrl'
import { useT } from '@/i18n'
import { useEligibleCount, usePrizeProgress } from '@/store/selectors'
import type { Prize, PrizeStatus } from '@/types'
import { cn } from '@/utils/cn'
import { PrizeThumbnail } from './PrizeThumbnail'

export type DropPosition = 'before' | 'after'

export interface PrizeRowProps {
  prize: Prize
  index: number
  count: number
  isCurrent: boolean
  isDragging: boolean
  /** Where the drop indicator line is shown for this row, if anywhere. */
  dropPosition?: DropPosition
  onDragStart: (e: DragEvent<HTMLLIElement>) => void
  onDragOver: (e: DragEvent<HTMLLIElement>) => void
  onDrop: (e: DragEvent<HTMLLIElement>) => void
  onDragEnd: () => void
  onMove: (delta: -1 | 1) => void
  onToggleEnabled: (enabled: boolean) => void
  onDraw: () => void
  onEdit: () => void
  onDelete: () => void
}

const statusKey = {
  'not-started': 'statusNotStarted',
  'in-progress': 'statusInProgress',
  complete: 'statusComplete',
  disabled: 'statusDisabled',
} as const satisfies Record<PrizeStatus, string>

const statusVariant: Record<PrizeStatus, BadgeVariant> = {
  'not-started': 'muted',
  'in-progress': 'gold',
  complete: 'success',
  disabled: 'muted',
}

const iconButton = 'w-8 px-0'

export function PrizeRow({
  prize,
  index,
  count,
  isCurrent,
  isDragging,
  dropPosition,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMove,
  onToggleEnabled,
  onDraw,
  onEdit,
  onDelete,
}: PrizeRowProps) {
  const t = useT('prizes')
  const progress = usePrizeProgress(prize.id)
  const eligible = useEligibleCount(prize.id)
  const imageUrl = useImageUrl(prize.imageId)
  const drawn = progress?.drawn ?? 0
  const remaining = progress?.remaining ?? prize.quantity
  const status: PrizeStatus = progress?.status ?? (prize.enabled ? 'not-started' : 'disabled')
  const pct = prize.quantity > 0 ? Math.min(100, (drawn / prize.quantity) * 100) : 0
  const canDraw = status !== 'complete' && status !== 'disabled'
  const name = prize.name

  return (
    <li
      className="relative"
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      data-testid={`prize-row-${prize.id}`}
      aria-label={name}
    >
      {dropPosition && (
        <div
          aria-hidden
          data-testid="drop-indicator"
          className={cn('pointer-events-none absolute inset-x-0 h-px bg-gold', dropPosition === 'before' ? '-top-1.5' : '-bottom-1.5')}
        />
      )}
      <Card
        featured={isCurrent}
        className={cn(
          'flex items-center gap-5 px-4 py-4 transition-[opacity,border-color] duration-200 ease-out hover:border-gold/40',
          isDragging && 'opacity-40',
          !prize.enabled && 'opacity-70',
        )}
      >
        {/* reorder */}
        <div className="flex shrink-0 items-center gap-1">
          {/* Pointer-only affordance; keyboard users reorder with the up/down buttons. */}
          <span
            aria-hidden
            title={t('dragHandle', { name })}
            className="flex h-16 w-5 cursor-grab items-center justify-center text-muted hover:text-gold active:cursor-grabbing"
          >
            <GripVertical aria-hidden className="size-4" />
          </span>
          <div className="flex flex-col">
            <Button
              variant="ghost"
              size="sm"
              className={cn(iconButton, 'h-7')}
              aria-label={t('moveUp', { name })}
              data-move={`${prize.id}:up`}
              disabled={index === 0}
              icon={<ChevronUp aria-hidden />}
              onClick={() => onMove(-1)}
            />
            <Button
              variant="ghost"
              size="sm"
              className={cn(iconButton, 'h-7')}
              aria-label={t('moveDown', { name })}
              data-move={`${prize.id}:down`}
              disabled={index === count - 1}
              icon={<ChevronDown aria-hidden />}
              onClick={() => onMove(1)}
            />
          </div>
        </div>

        {/* order number */}
        <span aria-hidden className="w-10 shrink-0 text-center font-display text-3xl font-semibold text-gold tabular-nums">
          {String(index + 1).padStart(2, '0')}
        </span>

        <PrizeThumbnail src={imageUrl} alt={imageUrl ? name : t('noImage')} />

        {/* identity */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-display text-2xl font-semibold text-champagne">{name}</h3>
            {isCurrent && <Badge variant="gold">{t('current')}</Badge>}
          </div>
          {prize.description && <p className="mt-0.5 line-clamp-1 text-sm text-muted">{prize.description}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {prize.value && (
              <span className="text-xs text-fg/80">
                <span className="text-muted">{t('valueLabel')}: </span>
                {prize.value}
              </span>
            )}
            <Badge variant={prize.eligibility === 'exclude-previous' ? 'gold' : 'muted'}>
              {prize.eligibility === 'exclude-previous' ? t('eligExcludeBadge') : t('eligAllowBadge')}
            </Badge>
            <Badge variant={statusVariant[status]}>{t(statusKey[status])}</Badge>
          </div>
        </div>

        {/* progress */}
        <div className="w-52 shrink-0">
          <p className="text-sm text-fg tabular-nums">{t('drawnOfQuantity', { drawn, quantity: prize.quantity })}</p>
          <div
            role="progressbar"
            aria-label={t('progressLabel', { name })}
            aria-valuemin={0}
            aria-valuemax={prize.quantity}
            aria-valuenow={drawn}
            className="mt-2 h-0.5 w-full bg-white/10"
          >
            <div className="h-full bg-gold transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted tabular-nums">
            {t('remaining', { count: remaining })} · {t('eligibleNow', { count: eligible })}
          </p>
        </div>

        {/* actions */}
        <div className="flex shrink-0 items-center gap-2">
          <Switch
            checked={prize.enabled}
            onCheckedChange={onToggleEnabled}
            aria-label={t('enableToggle', { name })}
            className="mr-2"
          />
          <Button size="sm" icon={<Sparkles aria-hidden />} disabled={!canDraw} onClick={onDraw}>
            {t('drawThis')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={iconButton}
            aria-label={t('editPrize', { name })}
            icon={<Pencil aria-hidden />}
            onClick={onEdit}
          />
          <Button
            variant="ghost"
            size="sm"
            className={cn(iconButton, 'hover:text-danger')}
            aria-label={t('deletePrize', { name })}
            icon={<Trash2 aria-hidden />}
            onClick={onDelete}
          />
        </div>
      </Card>
    </li>
  )
}
