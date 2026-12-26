import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useCompactLayout } from '@/hooks/useMediaQuery'
import { useRoute } from '@/router'
import { cn } from '@/utils/cn'
import { MobileNav } from './MobileNav'
import { MobileTopBar } from './MobileTopBar'
import { Sidebar, type SidebarProps } from './Sidebar'

export interface AppLayoutProps extends SidebarProps {
  children: ReactNode
}

/** Sidebar layout from 1024px; below that a top bar and bottom navigation. Only one navigation is rendered. */
export function AppLayout({ children, ...sidebarProps }: AppLayoutProps) {
  const compact = useCompactLayout()
  const route = useRoute()
  const main = useRef<HTMLElement>(null)
  // Each page starts at its top; switching between the layouts keeps the scroll position.
  useLayoutEffect(() => {
    if (main.current) main.current.scrollTop = 0
  }, [route])
  // <main> keeps its position in the tree, so the page keeps its state when the layout switches.
  return (
    <div className={cn('flex h-dvh overflow-hidden bg-canvas', compact && 'flex-col')}>
      {compact ? <MobileTopBar eventName={sidebarProps.eventName} /> : <Sidebar {...sidebarProps} />}
      <main
        ref={main}
        className="relative min-h-0 min-w-0 flex-1 overflow-y-auto pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
      >
        {/* The extra bottom space on compact clears the raised Lucky Draw tile. */}
        <div className="mx-auto w-full max-w-[1400px] px-4 pt-5 pb-8 sm:px-6 lg:px-10 lg:py-10">{children}</div>
      </main>
      {compact ? <MobileNav lang={sidebarProps.lang} onLangChange={sidebarProps.onLangChange} /> : null}
    </div>
  )
}
