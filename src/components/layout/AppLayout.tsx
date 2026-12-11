import type { ReactNode } from 'react'
import { AmbientGlow, ParticleBackground } from '@/components/common'
import { Sidebar, type SidebarProps } from './Sidebar'

export interface AppLayoutProps extends SidebarProps {
  children: ReactNode
}

export function AppLayout({ children, ...sidebarProps }: AppLayoutProps) {
  return (
    <div className="flex h-screen overflow-hidden bg-ink">
      <Sidebar {...sidebarProps} />
      <div className="relative min-w-0 flex-1">
        <ParticleBackground density={0.25} />
        <AmbientGlow />
        <main className="relative h-full overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] px-10 py-10">{children}</div>
        </main>
      </div>
    </div>
  )
}
