import { MonitorPlay, Sparkles } from 'lucide-react'
import { Button } from '@/components/common'
import { useImageUrl } from '@/hooks/useImageUrl'
import { useT } from '@/i18n'
import { navigate } from '@/router'
import { useEventStore } from '@/store/eventStore'
import { HeroPanel } from './HeroPanel'

/** Event name, subtitle and logo with the two ways to start drawing. */
export function EventHero() {
  const t = useT('dashboard')
  const event = useEventStore((s) => s.data.event)
  const logoUrl = useImageUrl(event.logoImageId)
  return (
    <HeroPanel>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-6">
        {logoUrl ? (
          <img src={logoUrl} alt="" className="size-16 shrink-0 rounded-control bg-surface object-contain p-2 md:size-24" />
        ) : null}
        <div className="min-w-0">
          <p className="pr-12 text-[13px] font-medium sm:pr-0">{t('heroEyebrow')}</p>
          <h2 className="mt-2 font-display text-2xl leading-tight font-semibold wrap-anywhere md:text-3xl lg:text-4xl">
            {event.name}
          </h2>
          {event.subtitle ? <p className="mt-2 text-sm leading-relaxed wrap-anywhere lg:text-base">{event.subtitle}</p> : null}
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-3">
        <Button
          size="lg"
          icon={<Sparkles />}
          className="border-surface focus-visible:outline-on-primary"
          onClick={() => navigate('/draw')}
        >
          {t('heroDraw')}
        </Button>
        <Button
          size="lg"
          variant="ghost"
          icon={<MonitorPlay />}
          className="border-on-primary/50 text-on-primary hover:bg-on-primary/10 hover:text-on-primary focus-visible:outline-on-primary"
          onClick={() => navigate('/stage')}
        >
          {t('heroStage')}
        </Button>
      </div>
    </HeroPanel>
  )
}
