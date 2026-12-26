import type { DragEvent } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, GripVertical, Pencil, Sparkles, Trash2 } from 'lucide-react'
import { Badge, Button, Card, Switch, type BadgeVariant } from '@/components/common'
import { useCompactLayout } from '@/hooks/useMediaQuery'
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
  'in-progress': 'primary',
  complete: 'success',
  disabled: 'muted',
}

const iconButton = 'w-8 px-0'
const touchButton = 'w-10 px-0'

/** One prize: a row with drag and drop from 1024px, a stacked card with move buttons below that. */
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
  const compact = useCompactLayout()
  const progress = usePrizeProgress(prize.id)
  const eligible = useEligibleCount(prize.id)
  const imageUrl = useImageUrl(prize.imageId)
  const drawn = progress?.drawn ?? 0
  const remaining = progress?.remaining ?? prize.quantity
  const status: PrizeStatus = progress?.status ?? (prize.enabled ? 'not-started' : 'disabled')
  const pct = prize.quantity > 0 ? Math.min(100, (drawn / prize.quantity) * 100) : 0
  const canDraw = status !== 'complete' && status !== 'disabled'
  const name = prize.name

  const badges = (
    <>
      {prize.value && (
        <span className="min-w-0 text-xs wrap-anywhere text-fg/80">
          <span className="text-muted">{t('valueLabel')}: </span>
          {prize.value}
        </span>
      )}
      <Badge variant={prize.eligibility === 'exclude-previous' ? 'primary' : 'muted'}>
        {prize.eligibility === 'exclude-previous' ? t('eligExcludeBadge') : t('eligAllowBadge')}
      </Badge>
      <Badge variant={statusVariant[status]}>{t(statusKey[status])}</Badge>
    </>
  )
  const progressBar = (
    <div
      role="progressbar"
      aria-label={t('progressLabel', { name })}
      aria-valuemin={0}
      aria-valuemax={prize.quantity}
      aria-valuenow={drawn}
      className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  )
  const drawnText = t('drawnOfQuantity', { drawn, quantity: prize.quantity })
  const remainingText = `${t('remaining', { count: remaining })} · ${t('eligibleNow', { count: eligible })}`
  const enableSwitch = (className?: string) => (
    <Switch
      checked={prize.enabled}
      onCheckedChange={onToggleEnabled}
      aria-label={t('enableToggle', { name })}
      className={className}
    />
  )

  if (compact) {
    return (
      <li className="relative" data-testid={`prize-row-${prize.id}`} aria-label={name}>
        <Card featured={isCurrent} className={cn('p-4', !prize.enabled && 'opacity-70')}>
          <div className="flex items-start gap-3">
            <PrizeThumbnail src={imageUrl} alt={imageUrl ? name : t('noImage')} className="size-14" />
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-lg leading-6 font-semibold wrap-anywhere text-fg">
                <span aria-hidden className="mr-2 text-primary tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
                {name}
              </h3>
              {prize.description && (
                <p className="mt-0.5 line-clamp-2 text-sm wrap-anywhere text-muted">{prize.description}</p>
              )}
            </div>
            {enableSwitch('mt-0.5')}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5">
            {isCurrent && <Badge variant="primary">{t('current')}</Badge>}
            {badges}
          </div>

          <div className="mt-3">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3 tabular-nums">
              <span className="text-sm text-fg">{drawnText}</span>
              <span className="text-xs text-muted">{remainingText}</span>
            </p>
            {progressBar}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              className={touchButton}
              aria-label={t('moveUp', { name })}
              data-move={`${prize.id}:up`}
              disabled={index === 0}
              icon={<ArrowUp aria-hidden />}
              onClick={() => onMove(-1)}
            />
            <Button
              variant="ghost"
              className={touchButton}
              aria-label={t('moveDown', { name })}
              data-move={`${prize.id}:down`}
              disabled={index === count - 1}
              icon={<ArrowDown aria-hidden />}
              onClick={() => onMove(1)}
            />
            <Button
              variant="ghost"
              className={cn(touchButton, 'ml-auto')}
              aria-label={t('editPrize', { name })}
              icon={<Pencil aria-hidden />}
              onClick={onEdit}
            />
            <Button
              variant="ghost"
              className={cn(touchButton, 'hover:text-danger')}
              aria-label={t('deletePrize', { name })}
              icon={<Trash2 aria-hidden />}
              onClick={onDelete}
            />
            <Button className="max-sm:w-full" icon={<Sparkles aria-hidden />} disabled={!canDraw} onClick={onDraw}>
              {t('drawThis')}
            </Button>
          </div>
        </Card>
      </li>
    )
  }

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
          className={cn('pointer-events-none absolute inset-x-0 h-px bg-primary', dropPosition === 'before' ? '-top-1.5' : '-bottom-1.5')}
        />
      )}
      <Card
        featured={isCurrent}
        className={cn(
          'flex items-center gap-3 px-4 py-4 transition-[opacity,border-color] duration-200 ease-out hover:border-primary/40 xl:gap-5',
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
            className="flex h-16 w-5 cursor-grab items-center justify-center text-muted hover:text-primary active:cursor-grabbing"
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
        <span aria-hidden className="w-10 shrink-0 text-center font-display text-3xl font-semibold text-primary tabular-nums">
          {String(index + 1).padStart(2, '0')}
        </span>

        <PrizeThumbnail src={imageUrl} alt={imageUrl ? name : t('noImage')} />

        {/* identity, with the progress below it until there is room for a column */}
        <div className="flex min-w-0 flex-1 flex-col gap-3 min-[1400px]:flex-row min-[1400px]:items-center min-[1400px]:gap-5">
          <div className="min-w-0 min-[1400px]:flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate font-display text-2xl font-semibold text-fg">{name}</h3>
              {isCurrent && <Badge variant="primary">{t('current')}</Badge>}
            </div>
            {prize.description && <p className="mt-0.5 line-clamp-1 text-sm text-muted">{prize.description}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2">{badges}</div>
          </div>

          {/* progress */}
          <div className="w-full max-w-sm shrink-0 min-[1400px]:w-52">
            <p className="text-sm text-fg tabular-nums">{drawnText}</p>
            {progressBar}
            <p className="mt-2 text-xs text-muted tabular-nums">{remainingText}</p>
          </div>
        </div>

        {/* actions */}
        <div className="flex shrink-0 flex-col items-end gap-2 xl:flex-row xl:items-center">
          <div className="flex items-center gap-2">
            {enableSwitch('mr-2')}
            <Button size="sm" icon={<Sparkles aria-hidden />} disabled={!canDraw} onClick={onDraw}>
              {t('drawThis')}
            </Button>
          </div>
          <div className="flex items-center gap-2">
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
        </div>
      </Card>
    </li>
  )
}
