import { forwardRef, type HTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

export type BadgeVariant = 'primary' | 'muted' | 'success' | 'danger'

const variants: Record<BadgeVariant, string> = {
  primary: 'border-primary/25 bg-primary/10 text-primary-strong',
  muted: 'border-line bg-surface-2 text-muted',
  success: 'border-success/25 bg-success/10 text-success',
  danger: 'border-danger/25 bg-danger/10 text-danger',
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { variant = 'muted', className, ...props },
  ref,
) {
  return (
    <span
      ref={ref}
      className={cn(
        'inline-flex h-5 items-center gap-1 rounded-control border px-2 text-[11px] font-medium leading-none whitespace-nowrap',
        variants[variant],
        className,
      )}
      {...props}
    />
  )
})
