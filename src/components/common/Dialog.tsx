import type { ReactNode } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { useT } from '@/i18n'

export interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  /** Right-aligned action row under the body. */
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  className?: string
  /** Hide the corner close button (e.g. while an action is running). */
  hideClose?: boolean
}

const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-3xl' } as const

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
  className,
  hideClose = false,
}: DialogProps) {
  const t = useT('common')
  const reduce = useReducedMotion()
  const duration = reduce ? 0 : 0.2
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-ink/80 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration, ease: 'easeOut' }}
              />
            </DialogPrimitive.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-6">
              <DialogPrimitive.Content asChild forceMount {...(description ? {} : { 'aria-describedby': undefined })}>
                <motion.div
                  className={cn(
                    'pointer-events-auto relative w-full rounded-sm border border-gold/30 bg-panel p-6 shadow-[0_0_40px_rgb(212_175_55/0.12)] focus:outline-none',
                    sizes[size],
                    className,
                  )}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration, ease: 'easeOut' }}
                >
                  <DialogPrimitive.Title className="pr-8 font-display text-2xl font-semibold text-champagne">
                    {title}
                  </DialogPrimitive.Title>
                  {description ? (
                    <DialogPrimitive.Description className="mt-2 text-sm leading-relaxed text-muted">
                      {description}
                    </DialogPrimitive.Description>
                  ) : null}
                  {children ? <div className="mt-5">{children}</div> : null}
                  {footer ? <div className="mt-6 flex items-center justify-end gap-3">{footer}</div> : null}
                  {!hideClose && (
                    <DialogPrimitive.Close
                      aria-label={t('close')}
                      className="absolute top-4 right-4 inline-flex size-8 items-center justify-center rounded-sm text-muted transition-colors duration-200 hover:bg-white/5 hover:text-fg"
                    >
                      <X aria-hidden className="size-4" />
                    </DialogPrimitive.Close>
                  )}
                </motion.div>
              </DialogPrimitive.Content>
            </div>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  )
}
