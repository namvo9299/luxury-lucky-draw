import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

export type ButtonVariant = 'primary' | 'solid' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'border border-line bg-surface text-primary hover:bg-surface-2 active:bg-surface-2',
  solid:
    'border border-primary bg-primary text-on-primary hover:border-primary-strong hover:bg-primary-strong',
  ghost: 'border border-transparent text-muted hover:bg-fg/5 hover:text-fg',
  danger: 'border border-danger/40 bg-surface text-danger hover:bg-danger/10 active:bg-danger/10',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3 text-xs pointer-coarse:h-10 pointer-coarse:min-w-10',
  md: 'h-10 gap-2 px-4 text-sm pointer-coarse:h-11 pointer-coarse:min-w-11',
  lg: 'h-12 gap-2.5 px-6 text-base',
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
        'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-control font-medium',
        'transition-[background-color,color,border-color,scale] duration-200 ease-out motion-safe:enabled:active:scale-[0.98]',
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
