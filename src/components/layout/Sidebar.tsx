import { Dices, MonitorPlay } from 'lucide-react'
import { cn } from '@/utils/cn'
import { useT, type Lang } from '@/i18n'
import { Link, useRoute } from '@/router'
import { LanguageSwitch } from './LanguageSwitch'
import { NAV_ITEMS } from './navItems'

export interface SidebarProps {
  lang: Lang
  onLangChange: (lang: Lang) => void
  /** Defaults to the localized "Year End Gala". */
  eventName?: string
  /** Defaults to the localized "Lucky Draw". */
  subtitle?: string
}

export function Sidebar({ lang, onLangChange, eventName, subtitle }: SidebarProps) {
  const t = useT('nav')
  const route = useRoute()

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-line bg-surface">
      <div className="flex items-center gap-3 border-b border-line px-5 py-6">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-primary text-primary">
          <Dices aria-hidden className="size-[18px] stroke-[1.5]" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-lg leading-tight font-semibold text-fg">
            {eventName ?? t('defaultEventName')}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted">{subtitle ?? t('luckyDraw')}</p>
        </div>
      </div>

      <nav aria-label={t('mainNavigation')} className="flex-1 overflow-y-auto py-4">
        <ul className="flex flex-col gap-0.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = route === to
            return (
              <li key={to}>
                <Link
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex h-10 items-center gap-3 px-5 pointer-coarse:h-11 text-sm transition-colors duration-200 ease-out',
                    active ? 'bg-primary/10 text-primary-strong' : 'text-muted hover:bg-fg/5 hover:text-fg',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'absolute inset-y-0 left-0 w-0.5 bg-primary transition-opacity duration-200',
                      active ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                  <Icon aria-hidden className="size-4 stroke-[1.5]" />
                  <span>{t(label)}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="flex flex-col gap-3 border-t border-line p-4">
        <Link
          to="/stage"
          className="inline-flex h-10 items-center justify-center gap-2 pointer-coarse:h-11 rounded-control border border-line bg-surface text-sm font-medium text-primary transition-colors duration-200 ease-out hover:bg-surface-2"
        >
          <MonitorPlay aria-hidden className="size-4 stroke-[1.5]" />
          {t('presentation')}
        </Link>
        <LanguageSwitch lang={lang} onLangChange={onLangChange} />
      </div>
    </aside>
  )
}
