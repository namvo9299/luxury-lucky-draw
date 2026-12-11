import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

export type ButtonVariant = 'primary' | 'solid' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'border border-gold text-gold hover:bg-gold/10 active:bg-gold/15',
  solid:
    'border border-gold bg-gradient-to-b from-champagne to-gold text-ink hover:brightness-110 active:brightness-95',
  ghost: 'border border-transparent text-muted hover:bg-white/5 hover:text-fg',
  danger: 'border border-danger/70 text-danger hover:bg-danger/10 active:bg-danger/15',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3 text-xs',
  md: 'h-10 gap-2 px-4 text-sm',
  lg: 'h-12 gap-2.5 px-6 text-sm uppercase tracking-[0.2em]',
}

const iconSize: Record<ButtonSize, string> = {
  sm: '[&_svg]:size-3.5',
  md: '[&_svg]:size-4',
  lg: '[&_svg]:size-4',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Leading icon (e.g. a lucide icon element). Replaced by a spinner while loading. */
  icon?: ReactNode
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon, loading = false, disabled, className, children, type = 'button', ...props },
  ref,
) {
  const isDisabled = disabled || loading
  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      data-variant={variant}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-sm font-medium',
        'transition-[background-color,color,border-color,filter] duration-200 ease-out',
        'disabled:cursor-not-allowed disabled:opacity-40',
        variantClasses[variant],
        sizeClasses[size],
        iconSize[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 aria-hidden className="animate-spin" /> : icon}
      {children}
    </button>
  )
})
