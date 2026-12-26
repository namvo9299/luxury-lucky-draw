import { useState, type ReactNode } from 'react'
import { Ellipsis, MonitorPlay, type LucideIcon } from 'lucide-react'
import { Dialog } from '@/components/common'
import { useT } from '@/i18n'
import { Link, useRoute } from '@/router'
import { cn } from '@/utils/cn'
import { LanguageSwitch, type LanguageSwitchProps } from './LanguageSwitch'
import { NAV_ITEMS } from './navItems'

const BAR_ITEMS = NAV_ITEMS.filter((item) => item.compact === 'bar')
const MORE_ITEMS = NAV_ITEMS.filter((item) => item.compact === 'more')

const cellClass = (active: boolean) =>
  cn(
    'relative flex h-full w-full flex-col items-center justify-end gap-1 pb-2 -outline-offset-2 transition-colors duration-200 ease-out',
    'phone-landscape:flex-row phone-landscape:justify-center phone-landscape:gap-2 phone-landscape:pb-0',
    active ? 'text-primary-strong' : 'text-muted hover:text-fg',
  )

function CellContent({
  icon: Icon,
  active,
  emphasised = false,
  children,
}: {
  icon: LucideIcon
  active: boolean
  emphasised?: boolean
  children: ReactNode
}) {
  return (
    <>
      {emphasised ? (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-card bg-primary text-on-primary shadow-card phone-landscape:size-9 phone-landscape:rounded-control">
          <Icon aria-hidden className="size-6 stroke-[1.75] phone-landscape:size-5" />
        </span>
      ) : (
        <>
          <span
            aria-hidden
            className={cn(
              'absolute top-0 h-0.5 w-8 bg-primary transition-opacity duration-200',
              active ? 'opacity-100' : 'opacity-0',
            )}
          />
          <Icon aria-hidden className="size-5 shrink-0 stroke-[1.5]" />
        </>
      )}
      <span className="text-[11px] leading-4 font-medium whitespace-nowrap">{children}</span>
    </>
  )
}

/** Bottom navigation of the compact layout. Pages that do not fit open from the More sheet. */
export function MobileNav({ lang, onLangChange }: LanguageSwitchProps) {
  const t = useT('nav')
  const route = useRoute()
  const [moreOpen, setMoreOpen] = useState(false)
  // Any navigation closes the sheet, including the browser's back button.
  const [lastRoute, setLastRoute] = useState(route)
  if (route !== lastRoute) {
    setLastRoute(route)
    setMoreOpen(false)
  }
  const moreActive = MORE_ITEMS.some((item) => item.to === route)

  const rowClass = (active: boolean) =>
    cn(
      'flex h-12 items-center gap-3 rounded-control px-3 text-base transition-colors duration-200 ease-out',
      active ? 'bg-primary/10 text-primary-strong' : 'text-fg hover:bg-fg/5',
    )

  return (
    <>
      <nav
        aria-label={t('mainNavigation')}
        className="relative z-20 shrink-0 border-t border-line bg-surface pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
      >
        <ul className="grid h-(--bottom-nav-height) grid-cols-5 grid-rows-1">
          {BAR_ITEMS.map(({ to, label, shortLabel, icon }) => {
            const active = route === to
            return (
              <li key={to} className="min-h-0 min-w-0">
                <Link
                  to={to}
                  aria-label={t(label)}
                  aria-current={active ? 'page' : undefined}
                  className={cellClass(active)}
                >
                  <CellContent icon={icon} active={active} emphasised={to === '/draw'}>
                    {t(shortLabel ?? label)}
                  </CellContent>
                </Link>
              </li>
            )
          })}
          <li className="min-h-0 min-w-0">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              data-active={moreActive || undefined}
              onClick={() => setMoreOpen(true)}
              className={cellClass(moreActive)}
            >
              <CellContent icon={Ellipsis} active={moreActive}>
                {t('more')}
              </CellContent>
            </button>
          </li>
        </ul>
      </nav>

      <Dialog open={moreOpen} onOpenChange={setMoreOpen} title={t('more')} placement="bottom">
        <ul className="-mx-3 flex flex-col gap-0.5">
          {MORE_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = route === to
            return (
              <li key={to}>
                <Link
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMoreOpen(false)}
                  className={rowClass(active)}
                >
                  <Icon aria-hidden className="size-5 stroke-[1.5]" />
                  {t(label)}
                </Link>
              </li>
            )
          })}
          <li>
            <Link to="/stage" onClick={() => setMoreOpen(false)} className={rowClass(false)}>
              <MonitorPlay aria-hidden className="size-5 stroke-[1.5]" />
              {t('presentation')}
            </Link>
          </li>
        </ul>
        <div className="mt-4 border-t border-line pt-4">
          <LanguageSwitch lang={lang} onLangChange={onLangChange} />
        </div>
      </Dialog>
    </>
  )
}
