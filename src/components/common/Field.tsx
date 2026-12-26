import { forwardRef, type InputHTMLAttributes, type LabelHTMLAttributes, type HTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/utils/cn'

// 16px text on phones and touch devices: iOS zooms into fields with smaller text.
const fieldBase =
  'w-full rounded-control border border-line bg-surface px-3 text-base text-fg sm:text-sm pointer-coarse:text-base placeholder:text-muted ' +
  'transition-colors duration-200 ease-out hover:border-primary/40 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none ' +
  'focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 ' +
  'aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, type = 'text', ...props },
  ref,
) {
  return <input ref={ref} type={type} className={cn(fieldBase, 'h-10 pointer-coarse:h-11', className)} {...props} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 4, ...props }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(fieldBase, 'min-h-20 py-2 leading-relaxed', className)} {...props} />
  },
)

export const Label = forwardRef<HTMLLabelElement, LabelHTMLAttributes<HTMLLabelElement>>(function Label(
  { className, ...props },
  ref,
) {
  return <label ref={ref} className={cn('mb-1.5 block text-xs font-medium text-muted', className)} {...props} />
})

export const FieldError = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLParagraphElement>>(function FieldError(
  { className, children, ...props },
  ref,
) {
  if (!children) return null
  return (
    <p ref={ref} role="alert" className={cn('mt-1.5 text-xs text-danger', className)} {...props}>
      {children}
    </p>
  )
})
