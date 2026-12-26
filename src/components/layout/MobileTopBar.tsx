import { Dices } from 'lucide-react'
import { useT } from '@/i18n'

export interface MobileTopBarProps {
  /** Defaults to the localized "Year End Gala". */
  eventName?: string
}

/** Slim header of the compact layout: event icon and name. */
export function MobileTopBar({ eventName }: MobileTopBarProps) {
  const t = useT('nav')
  return (
    <header className="shrink-0 border-b border-line bg-surface pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-primary text-primary">
          <Dices aria-hidden className="size-4 stroke-[1.5]" />
        </span>
        <p className="min-w-0 truncate font-display text-lg leading-tight font-semibold text-fg">
          {eventName ?? t('defaultEventName')}
        </p>
      </div>
    </header>
  )
}
