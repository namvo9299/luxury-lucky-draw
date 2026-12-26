import type { ReactNode } from 'react'
import { DisplayText, Eyebrow } from '@/components/common'

export interface PageHeaderProps {
  eyebrow?: ReactNode
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4 lg:mb-8 lg:gap-6 lg:pb-6">
      <div className="min-w-0 break-words">
        {eyebrow ? <Eyebrow className="mb-1.5 lg:mb-3">{eyebrow}</Eyebrow> : null}
        <h1 className="font-display text-2xl leading-tight font-semibold lg:text-4xl">
          <DisplayText>{title}</DisplayText>
        </h1>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex max-w-full flex-wrap items-center gap-2 lg:shrink-0 lg:gap-3">{actions}</div> : null}
    </header>
  )
}
