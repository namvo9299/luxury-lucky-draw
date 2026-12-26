import type { ReactNode } from 'react'
import { fitHeadline, headlineStyle, idleLayout } from './hubLayout'
import { useBoxSize, useDisplayMeasure } from './measure'
import type { MeasureText } from './wheelGeometry'

export interface HubBoxProps {
  /** Gets the size of the hub (zeros until measured) and a measure for its bold display font. */
  children: (size: { width: number; height: number }, measure: MeasureText) => ReactNode
}

/** Fills the wheel's hub, centred, and hands its size to the content. */
export function HubBox({ children }: HubBoxProps) {
  const { size, attach } = useBoxSize()
  const measure = useDisplayMeasure()
  return (
    <div ref={attach} className="flex h-[100cqh] w-[100cqw] flex-col items-center justify-center text-center">
      {children(size, measure)}
    </div>
  )
}

export function HeadlineLines({ lines }: { lines: readonly string[] }) {
  return lines.map((line, i) => (
    <span key={i} className="block whitespace-nowrap">
      {i > 0 ? ' ' : ''}
      {line}
    </span>
  ))
}

export interface IdleHubProps {
  title: string
  value?: string
  hint?: string
  imageUrl?: string
}

/** The hub before a draw: what is being drawn and how to start. */
export function IdleHub({ title, value, hint, imageUrl }: IdleHubProps) {
  return (
    <HubBox>
      {(size, measure) => {
        const l = idleLayout(size, { image: !!imageUrl, value: value ?? '' })
        const headline = fitHeadline(title, l.headline, l.headlineMax, measure)
        return (
          <div className="flex max-w-full flex-col items-center" style={{ gap: l.gap }}>
            {l.image ? (
              <img src={imageUrl} alt="" className="max-w-[60cqw] rounded-control object-contain" style={{ height: l.imageHeight }} />
            ) : null}
            <h2 className="font-display text-3xl font-bold text-fg" style={headlineStyle(headline)}>
              <HeadlineLines lines={headline.lines} />
            </h2>
            {l.value ? (
              <p className="max-w-full truncate font-medium text-primary" style={{ fontSize: l.valueSize, lineHeight: 1.4 }}>
                {value}
              </p>
            ) : null}
            {l.hint && hint ? (
              <p className="max-w-full truncate text-muted" style={{ fontSize: l.hintSize, lineHeight: 1.4 }}>
                {hint}
              </p>
            ) : null}
          </div>
        )
      }}
    </HubBox>
  )
}
