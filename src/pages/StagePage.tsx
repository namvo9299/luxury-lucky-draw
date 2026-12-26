import { useEffect, useState, type CSSProperties } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Stage } from '@/components/lucky-draw'
import { useFullscreen } from '@/hooks/useFullscreen'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useStageScale } from '@/hooks/useStageScale'
import { useT } from '@/i18n'
import { navigate } from '@/router'
import { cn } from '@/utils/cn'

const IDLE_MS = 2000

/** The stage pads its bands with these; the bands themselves run to the edges of the screen. */
const SAFE_AREA = {
  '--safe-top': 'env(safe-area-inset-top, 0px)',
  '--safe-right': 'env(safe-area-inset-right, 0px)',
  '--safe-bottom': 'env(safe-area-inset-bottom, 0px)',
  '--safe-left': 'env(safe-area-inset-left, 0px)',
} as CSSProperties

/** Chrome-less presentation page (/stage): the stage fills the viewport. */
export default function StagePage() {
  const t = useT('draw')
  const fullscreen = useFullscreen()
  const scale = useStageScale()
  const coarse = useMediaQuery('(pointer: coarse)')
  const [pointerActive, setPointerActive] = useState(false)

  // The exit control and the cursor show on mouse movement and hide after 2 s idle.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onMove = () => {
      setPointerActive(true)
      clearTimeout(timer)
      timer = setTimeout(() => setPointerActive(false), IDLE_MS)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('pointerdown', onMove)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('pointerdown', onMove)
    }
  }, [])

  // No pull-to-refresh during a show: the browser takes this from the root element.
  useEffect(() => {
    const root = document.documentElement
    const previous = root.style.overscrollBehavior
    root.style.overscrollBehavior = 'none'
    return () => {
      root.style.overscrollBehavior = previous
    }
  }, [])

  const exit = () => {
    fullscreen.exit()
    navigate('/draw')
  }

  return (
    <main
      className={cn(
        'fixed inset-x-0 top-0 h-dvh touch-manipulation overflow-hidden overscroll-none bg-canvas',
        !coarse && !pointerActive && 'cursor-none',
      )}
      style={SAFE_AREA}
    >
      <h1 className="sr-only">{t('title')}</h1>
      {/* Same effect as browser zoom, so 4K screens look like 1080p ones, only sharper. */}
      <div className="absolute inset-0" style={{ zoom: scale }}>
        <Stage
          presentation
          headerStart={
            coarse ? (
              <button
                type="button"
                aria-label={t('backToOperator')}
                onClick={exit}
                className="-ml-1.5 inline-flex size-11 shrink-0 items-center justify-center rounded-control text-muted transition-colors duration-200 hover:bg-fg/5 hover:text-fg"
              >
                <ArrowLeft aria-hidden className="size-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={exit}
                data-over={pointerActive || undefined}
                className={cn(
                  'peer/exit absolute top-1/2 left-0 z-10 inline-flex h-9 -translate-y-1/2 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-[13px] font-medium whitespace-nowrap text-fg',
                  'transition-opacity duration-300 ease-out hover:bg-surface-2 focus-visible:opacity-100',
                  pointerActive ? 'opacity-100' : 'pointer-events-none opacity-0',
                )}
              >
                <ArrowLeft aria-hidden className="size-4" />
                {t('backToOperator')}
              </button>
            )
          }
        />
      </div>
    </main>
  )
}
