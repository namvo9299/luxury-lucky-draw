import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Stage } from '@/components/lucky-draw'
import { useFullscreen } from '@/hooks/useFullscreen'
import { useStageScale } from '@/hooks/useStageScale'
import { useT } from '@/i18n'
import { navigate } from '@/router'
import { cn } from '@/utils/cn'

const IDLE_MS = 2000

/** Chrome-less presentation page (/stage): the stage fills the viewport. */
export default function StagePage() {
  const t = useT('draw')
  const fullscreen = useFullscreen()
  const scale = useStageScale()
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

  const exit = () => {
    fullscreen.exit()
    navigate('/draw')
  }

  return (
    <main className={cn('relative h-screen w-screen overflow-hidden bg-ink', !pointerActive && 'cursor-none')}>
      <h1 className="sr-only">{t('title')}</h1>
      {/* Same effect as browser zoom, so 4K screens look like 1080p ones, only sharper. */}
      <div className="absolute inset-0" style={{ zoom: scale }}>
        <Stage presentation />
      </div>
      <button
        type="button"
        onClick={exit}
        className={cn(
          'absolute top-1 left-1 z-10 inline-flex h-6 items-center gap-1.5 rounded-sm px-2 text-[11px] text-muted/70',
          'transition-opacity duration-500 ease-out hover:text-fg focus-visible:opacity-100',
          pointerActive ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        <ArrowLeft aria-hidden className="size-3" />
        {t('backToOperator')}
      </button>
    </main>
  )
}
