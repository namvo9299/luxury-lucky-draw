import { Crown, Gift, LayoutDashboard, MonitorPlay, Settings, Sparkles, Trophy, Users, type LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'
import { useT, LANGS, type Lang, type TKey } from '@/i18n'
import { Link, useRoute, type RoutePath } from '@/router'

interface NavItem {
  to: RoutePath
  label: TKey<'nav'>
  icon: LucideIcon
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'dashboard', icon: LayoutDashboard },
  { to: '/participants', label: 'participants', icon: Users },
  { to: '/prizes', label: 'prizes', icon: Gift },
  { to: '/draw', label: 'luckyDraw', icon: Sparkles },
  { to: '/winners', label: 'winners', icon: Trophy },
  { to: '/settings', label: 'settings', icon: Settings },
]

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
    <aside className="flex h-full w-60 shrink-0 flex-col border-r border-line bg-panel">
      <div className="flex items-center gap-3 border-b border-line px-5 py-6">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-gold text-gold">
          <Crown aria-hidden className="size-[18px] stroke-[1.5]" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-lg leading-tight font-semibold text-champagne">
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
                    'relative flex h-10 items-center gap-3 px-5 text-sm transition-colors duration-200 ease-out',
                    active ? 'bg-gold/[0.06] text-gold' : 'text-muted hover:bg-white/[0.03] hover:text-fg',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'absolute inset-y-0 left-0 w-0.5 bg-gold transition-opacity duration-200',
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
          className="inline-flex h-10 items-center justify-center gap-2 rounded-sm border border-gold text-sm font-medium text-gold transition-colors duration-200 ease-out hover:bg-gold/10 active:bg-gold/15"
        >
          <MonitorPlay aria-hidden className="size-4 stroke-[1.5]" />
          {t('presentation')}
        </Link>
        <div role="group" aria-label={t('language')} className="grid grid-cols-2 rounded-sm border border-line p-0.5">
          {LANGS.map((code) => {
            const selected = code === lang
            return (
              <button
                key={code}
                type="button"
                aria-pressed={selected}
                onClick={() => onLangChange(code)}
                className={cn(
                  'h-7 rounded-[2px] text-[11px] font-medium uppercase tracking-[0.2em] transition-colors duration-200',
                  selected ? 'bg-gold/10 text-gold' : 'text-muted hover:text-fg',
                )}
              >
                {code}
              </button>
            )
          })}
        </div>
      </div>
    </aside>
  )
}
