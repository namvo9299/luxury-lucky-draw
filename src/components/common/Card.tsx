import { forwardRef, type HTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Gold border and soft glow for highlighted content. */
  featured?: boolean
}

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { featured = false, className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      data-featured={featured || undefined}
      className={cn(
        'rounded-sm border bg-panel',
        featured ? 'border-gold/40 shadow-[0_0_40px_rgb(212_175_55/0.12)]' : 'border-line',
        className,
      )}
      {...props}
    />
  )
})

export const CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardHeader(
  { className, ...props },
  ref,
) {
  return <div ref={ref} className={cn('flex flex-col gap-1.5 px-6 pt-6 pb-4', className)} {...props} />
})

export const CardTitle = forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement>>(function CardTitle(
  { className, ...props },
  ref,
) {
  return <h3 ref={ref} className={cn('font-display text-xl font-semibold text-champagne', className)} {...props} />
})

export const CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardContent(
  { className, ...props },
  ref,
) {
  return <div ref={ref} className={cn('px-6 pb-6', className)} {...props} />
})
