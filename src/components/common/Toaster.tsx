import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { useT } from '@/i18n'
import { useToastStore, type ToastTone } from './toastStore'

const barColor: Record<ToastTone, string> = {
  success: 'bg-success',
  error: 'bg-danger',
  info: 'bg-gold',
}

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)
  const t = useT('common')
  const reduce = useReducedMotion()
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-6 bottom-6 z-[60] flex w-[360px] max-w-[calc(100vw-3rem)] flex-col gap-2"
    >
      <AnimatePresence initial={false}>
        {toasts.map((item) => (
          <motion.div
            key={item.id}
            layout={!reduce}
            role={item.tone === 'error' ? 'alert' : 'status'}
            data-tone={item.tone}
            initial={{ opacity: 0, y: reduce ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: reduce ? 0 : 0.2, ease: 'easeOut' }}
            className="pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-sm border border-line bg-panel py-3 pr-3 pl-5 shadow-xl shadow-black/50"
          >
            <span aria-hidden className={cn('absolute inset-y-0 left-0 w-0.5', barColor[item.tone])} />
            <p className="flex-1 text-sm leading-snug text-fg">{item.message}</p>
            <button
              type="button"
              aria-label={t('close')}
              onClick={() => dismiss(item.id)}
              className="-m-1 inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted transition-colors hover:text-fg"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
