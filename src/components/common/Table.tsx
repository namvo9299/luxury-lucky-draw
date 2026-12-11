import {
  forwardRef,
  type HTMLAttributes,
  type TableHTMLAttributes,
  type TdHTMLAttributes,
  type ThHTMLAttributes,
} from 'react'
import { cn } from '@/utils/cn'

export interface TableProps extends TableHTMLAttributes<HTMLTableElement> {
  /** Classes for the scroll container wrapping the table. */
  containerClassName?: string
}

export const Table = forwardRef<HTMLTableElement, TableProps>(function Table(
  { className, containerClassName, ...props },
  ref,
) {
  return (
    <div className={cn('relative w-full overflow-auto', containerClassName)}>
      <table ref={ref} className={cn('w-full border-collapse text-left text-sm', className)} {...props} />
    </div>
  )
})

export const THead = forwardRef<HTMLTableSectionElement, HTMLAttributes<HTMLTableSectionElement>>(function THead(
  { className, ...props },
  ref,
) {
  return <thead ref={ref} className={cn('sticky top-0 z-10 bg-panel', className)} {...props} />
})

export const TBody = forwardRef<HTMLTableSectionElement, HTMLAttributes<HTMLTableSectionElement>>(function TBody(
  { className, ...props },
  ref,
) {
  return <tbody ref={ref} className={cn('[&>tr:last-child]:border-b-0', className)} {...props} />
})

export const TR = forwardRef<HTMLTableRowElement, HTMLAttributes<HTMLTableRowElement>>(function TR(
  { className, ...props },
  ref,
) {
  return (
    <tr
      ref={ref}
      className={cn('border-b border-line transition-colors duration-150 [tbody>&]:hover:bg-white/[0.02]', className)}
      {...props}
    />
  )
})

export const TH = forwardRef<HTMLTableCellElement, ThHTMLAttributes<HTMLTableCellElement>>(function TH(
  { className, scope = 'col', ...props },
  ref,
) {
  return (
    <th
      ref={ref}
      scope={scope}
      className={cn(
        'h-10 px-4 align-middle text-[11px] font-medium uppercase tracking-[0.2em] whitespace-nowrap text-muted',
        className,
      )}
      {...props}
    />
  )
})

export const TD = forwardRef<HTMLTableCellElement, TdHTMLAttributes<HTMLTableCellElement>>(function TD(
  { className, ...props },
  ref,
) {
  return <td ref={ref} className={cn('h-12 px-4 align-middle text-fg', className)} {...props} />
})
