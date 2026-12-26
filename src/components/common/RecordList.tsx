import { forwardRef, Fragment, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/utils/cn'

/** Phone version of a table: a list of `RecordCard`s. Give it an `aria-label` like the table's. */
export const RecordList = forwardRef<HTMLUListElement, HTMLAttributes<HTMLUListElement>>(function RecordList(
  { className, ...props },
  ref,
) {
  // Explicit role: Safari drops list semantics from unstyled lists.
  return <ul ref={ref} role="list" className={cn('flex flex-col gap-2', className)} {...props} />
})

export interface RecordCardProps extends Omit<HTMLAttributes<HTMLLIElement>, 'title' | 'children'> {
  /** Main text, usually a name (or a button that opens details). Long names wrap. */
  title: ReactNode
  /** Short item before the title, e.g. the row or draw number. */
  leading?: ReactNode
  /** Secondary text on one wrapping line, separated by "·". Empty entries are skipped. */
  inline?: readonly ReactNode[]
  /** Label/value rows. */
  meta?: readonly { label: string; value: ReactNode }[]
  /** `Badge` elements, wrapping under the text. */
  badges?: ReactNode
  /** One or two icon buttons or a menu trigger, at the top right. */
  actions?: ReactNode
}

/**
 * One table row as a card, inside `RecordList`.
 *
 * @example
 * <RecordCard leading={1} title={p.fullName} inline={[p.employeeId, p.department]} actions={<RowMenu />} />
 */
export const RecordCard = forwardRef<HTMLLIElement, RecordCardProps>(function RecordCard(
  { title, leading, inline = [], meta = [], badges, actions, className, ...props },
  ref,
) {
  const parts = inline.filter((part) => part !== null && part !== undefined && part !== '' && typeof part !== 'boolean')
  return (
    <li
      ref={ref}
      className={cn('flex items-start gap-3 rounded-card border border-line bg-surface p-4 text-sm', className)}
      {...props}
    >
      {leading !== undefined && leading !== null ? (
        <div className="min-w-6 shrink-0 leading-6 text-muted tabular-nums">{leading}</div>
      ) : null}
      <div className="min-w-0 flex-1 wrap-anywhere">
        <div className="text-base leading-6 font-medium text-fg">{title}</div>
        {parts.length > 0 ? (
          <p className="mt-0.5 leading-relaxed text-muted">
            {parts.map((part, i) => (
              <Fragment key={i}>
                {i > 0 ? ' · ' : null}
                {part}
              </Fragment>
            ))}
          </p>
        ) : null}
        {meta.length > 0 ? (
          <dl className="mt-2 flex flex-col gap-1">
            {meta.map(({ label, value }) => (
              <div key={label} className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-xs text-muted">{label}</dt>
                <dd className="min-w-0 text-right text-fg">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {badges ? <div className="mt-2 flex flex-wrap gap-1.5">{badges}</div> : null}
      </div>
      {actions ? <div className="-my-1 -mr-1 flex shrink-0 items-center gap-1">{actions}</div> : null}
    </li>
  )
})
