import { forwardRef, type HTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

/** Metallic gold gradient text. Use sparingly: titles, winner names. */
export const GoldText = forwardRef<HTMLSpanElement, HTMLAttributes<HTMLSpanElement>>(function GoldText(
  { className, ...props },
  ref,
) {
  return (
    <span
      ref={ref}
      className={cn('bg-gradient-to-b from-champagne via-gold to-gold-dark bg-clip-text text-transparent', className)}
      {...props}
    />
  )
})

/** Small uppercase gold label above headings. */
export const Eyebrow = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLParagraphElement>>(function Eyebrow(
  { className, ...props },
  ref,
) {
  return <p ref={ref} className={cn('text-[11px] font-medium uppercase tracking-[0.3em] text-gold', className)} {...props} />
})
