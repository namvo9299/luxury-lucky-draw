import { useState, type HTMLAttributes, type ReactNode } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { X } from 'lucide-react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/utils/cn'
import { useT } from '@/i18n'

export interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  /** Action row under the body; stays visible while the body scrolls. For buttons inside a form use `DialogActions`. */
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /** `auto`: bottom sheet below 640px, centred above. `bottom`: bottom sheet at every width. */
  placement?: 'auto' | 'bottom'
  /** For the width only: the dialog sets its own height and scrolls its body. */
  className?: string
  /** Hide the corner close button (e.g. while an action is running). */
  hideClose?: boolean
}

const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-3xl' } as const

const actionRow =
  'flex items-center justify-end gap-3 max-sm:flex-wrap max-sm:border-t max-sm:border-line max-sm:pt-3 max-sm:[&>button]:flex-1'

/**
 * Action row for buttons that must stay inside the dialog's `<form>`. Place it as the form's last
 * child: it sticks to the bottom of the dialog while the fields scroll.
 */
export function DialogActions({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        // Negative margins cover the body padding, so nothing shows beside or under the row.
        'sticky bottom-0 z-10 -mx-5 mt-6 -mb-(--dialog-pb) bg-surface px-5 pt-1 pb-(--dialog-pb) sm:-mx-6 sm:px-6',
        actionRow,
        className,
      )}
      {...props}
    />
  )
}

/** The control that has the focus while a dialog opens; for a menu item, the menu's trigger, as the item goes away. */
function focusedOpener(): HTMLElement | null {
  const active = document.activeElement
  if (!(active instanceof HTMLElement) || active === document.body) return null
  const menu = active.closest('[role="menu"]')
  return menu ? document.getElementById(menu.getAttribute('aria-labelledby') ?? '') : active
}

/** Focuses the opener unless it is gone or the focus was already moved elsewhere. Returns whether it did. */
function restoreFocus(opener: HTMLElement | null): boolean {
  if (!opener?.isConnected) return false
  const active = document.activeElement
  if (active && active !== document.body) return false
  opener.focus({ preventScroll: true })
  return document.activeElement === opener
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
  placement = 'auto',
  className,
  hideClose = false,
}: DialogProps) {
  const t = useT('common')
  const reduce = useReducedMotion()
  const phone = useMediaQuery('(max-width: 639.98px)')
  const bottom = placement === 'bottom'
  const hidden = phone || bottom ? { y: '100%' } : { opacity: 0, scale: 0.97 }
  const duration = reduce ? 0 : 0.2
  // Radix only returns the focus to its own trigger, and these dialogs are opened through state.
  // Read while rendering: an `autoFocus` field takes the focus before any effect runs.
  const [opener, setOpener] = useState<HTMLElement | null>(null)
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setOpener(focusedOpener())
  }
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-fg/40 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration, ease: 'easeOut' }}
              />
            </DialogPrimitive.Overlay>
            <div
              className={cn(
                'pointer-events-none fixed inset-0 z-50 flex items-end justify-center overflow-hidden',
                !bottom &&
                  'sm:items-center sm:py-6 sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))]',
              )}
            >
              <DialogPrimitive.Content
                asChild
                forceMount
                {...(description ? {} : { 'aria-describedby': undefined })}
                onCloseAutoFocus={(e) => {
                  if (restoreFocus(opener)) e.preventDefault()
                }}
              >
                <motion.div
                  className={cn(
                    'pointer-events-auto relative w-full border border-line bg-surface shadow-card focus:outline-none',
                    sizes[size],
                    className,
                    // After className: height, scrolling and the phone width belong to the dialog.
                    'flex max-h-[90dvh] flex-col overflow-hidden rounded-t-card rounded-b-none border-x-0 border-b-0 max-sm:max-w-none',
                    '[--dialog-pb:max(1.25rem,env(safe-area-inset-bottom))]',
                    bottom
                      ? 'sm:border-x'
                      : 'sm:max-h-[calc(100dvh-3rem)] sm:rounded-card sm:border-x sm:border-b sm:[--dialog-pb:1.5rem]',
                  )}
                  initial={hidden}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={hidden}
                  transition={{ duration, ease: 'easeOut' }}
                >
                  <DialogPrimitive.Title className="shrink-0 px-5 pt-5 pr-14 pb-1 font-display text-xl font-semibold break-words text-fg sm:px-6 sm:pt-6 sm:pr-14 sm:text-2xl">
                    {title}
                  </DialogPrimitive.Title>
                  {/* The padding is on an inner element, so focus rings are not clipped and DialogActions can stick to the edge. */}
                  <div className="min-h-0 flex-1 scroll-pb-24 overflow-y-auto overscroll-contain">
                    <div className={cn('px-5 pt-1 sm:px-6', footer ? 'pb-4 sm:pb-1' : 'pb-(--dialog-pb)')}>
                      {description ? (
                        <DialogPrimitive.Description className="text-sm leading-relaxed text-muted">
                          {description}
                        </DialogPrimitive.Description>
                      ) : null}
                      {children ? <div className={description ? 'mt-5' : 'mt-3'}>{children}</div> : null}
                    </div>
                  </div>
                  {footer ? (
                    <div className={cn('shrink-0 px-5 pb-(--dialog-pb) sm:px-6 sm:pt-5', actionRow)}>{footer}</div>
                  ) : null}
                  {!hideClose && (
                    <DialogPrimitive.Close
                      aria-label={t('close')}
                      className="absolute top-4 right-4 inline-flex size-8 items-center justify-center rounded-control text-muted transition-colors duration-200 hover:bg-fg/5 hover:text-fg pointer-coarse:top-3 pointer-coarse:right-3 pointer-coarse:size-10"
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
