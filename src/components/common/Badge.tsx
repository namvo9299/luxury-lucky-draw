import { forwardRef, type HTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

export type BadgeVariant = 'gold' | 'muted' | 'success' | 'danger'

const variants: Record<BadgeVariant, string> = {
  gold: 'border-gold/40 text-gold bg-gold/[0.06]',
  muted: 'border-white/10 text-muted',
  success: 'border-success/40 text-success bg-success/[0.06]',
  danger: 'border-danger/40 text-danger bg-danger/[0.06]',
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
        'inline-flex h-5 items-center gap-1 rounded-sm border px-1.5 text-[11px] font-medium uppercase leading-none tracking-wider whitespace-nowrap',
        variants[variant],
        className,
      )}
      {...props}
    />
  )
})
