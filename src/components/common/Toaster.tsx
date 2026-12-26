import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { useCompactLayout } from '@/hooks/useMediaQuery'
import { useT } from '@/i18n'
import { useRoute } from '@/router'
import { useToastStore, type ToastTone } from './toastStore'

const barColor: Record<ToastTone, string> = {
  success: 'bg-success',
  error: 'bg-danger',
  info: 'bg-primary',
}

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)
  const t = useT('common')
  const reduce = useReducedMotion()
  const compact = useCompactLayout()
  const onStage = useRoute() === '/stage'
  return (
    <div
      aria-live="polite"
      className={cn(
        'pointer-events-none fixed right-6 bottom-6 z-[60] flex w-[360px] flex-col gap-2',
        // Compact layout: full width at the top, clear of the bottom navigation, sheets and the Draw button.
        'max-lg:right-[max(1rem,env(safe-area-inset-right))] max-lg:bottom-auto max-lg:left-[max(1rem,env(safe-area-inset-left))] max-lg:w-auto',
        onStage
          ? // Below the stage's header: one row, or two (controls, prize) on a narrow upright phone.
            'max-lg:top-[calc(max(clamp(10px,1.9dvh,22px),env(safe-area-inset-top))+4rem)] max-sm:portrait:top-[calc(max(clamp(10px,1.9dvh,22px),env(safe-area-inset-top))+7.5rem)] max-lg:phone-landscape:top-[calc(max(2px,env(safe-area-inset-top))+3.25rem)]'
          : // Below the 3.5rem top bar.
            'max-lg:top-[calc(env(safe-area-inset-top)+4rem)]',
      )}
    >
      <AnimatePresence initial={false}>
        {toasts.map((item) => (
          <motion.div
            key={item.id}
            layout={!reduce}
            role={item.tone === 'error' ? 'alert' : 'status'}
            data-tone={item.tone}
            initial={{ opacity: 0, y: reduce ? 0 : compact ? -16 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduce || !compact ? 0 : -16, transition: { duration: 0.15 } }}
            transition={{ duration: reduce ? 0 : 0.2, ease: 'easeOut' }}
            className="pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-card border border-line bg-surface py-3 pr-3 pl-5 shadow-xl shadow-fg/15"
          >
            <span aria-hidden className={cn('absolute inset-y-0 left-0 w-1', barColor[item.tone])} />
            <p className="flex-1 text-sm leading-snug text-fg">{item.message}</p>
            <button
              type="button"
              aria-label={t('close')}
              onClick={() => dismiss(item.id)}
              className="-m-1 inline-flex size-6 pointer-coarse:-m-2.5 pointer-coarse:size-10 shrink-0 items-center justify-center rounded-control text-muted transition-colors hover:text-fg"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
