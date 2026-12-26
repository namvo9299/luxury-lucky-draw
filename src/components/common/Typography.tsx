import { forwardRef, type HTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

/** Solid high-contrast text for titles and winner names. */
export const DisplayText = forwardRef<HTMLSpanElement, HTMLAttributes<HTMLSpanElement>>(function DisplayText(
  { className, ...props },
  ref,
) {
  return <span ref={ref} className={cn('text-fg', className)} {...props} />
})

/** Small primary label above headings. */
export const Eyebrow = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLParagraphElement>>(function Eyebrow(
  { className, ...props },
  ref,
) {
  return <p ref={ref} className={cn('text-[13px] font-medium text-primary', className)} {...props} />
})
