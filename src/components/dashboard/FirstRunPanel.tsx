import { useState } from 'react'
import { Sparkles, Upload } from 'lucide-react'
import { Button, ConfirmDialog, toast } from '@/components/common'
import { useT } from '@/i18n'
import { navigate } from '@/router'
import { HeroPanel } from './HeroPanel'
import { hasEventData, loadDemoEvent } from './loadDemo'

export function FirstRunPanel() {
  const t = useT('dashboard')
  const [confirming, setConfirming] = useState(false)

  const load = () => {
    const r = loadDemoEvent()
    toast.success(t('demoLoaded', { participants: r.participants, prizes: r.prizes }))
  }

  return (
    <HeroPanel>
      <p className="pr-12 text-[13px] font-medium sm:pr-0">{t('firstRunEyebrow')}</p>
      <h2 className="mt-2 max-w-xl font-display text-2xl leading-tight font-semibold md:text-3xl lg:text-4xl">
        {t('firstRunTitle')}
      </h2>
      <p className="mt-3 max-w-xl text-sm leading-relaxed lg:mt-4 lg:text-base">{t('firstRunBody')}</p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-3 lg:mt-8">
        <Button
          size="lg"
          icon={<Sparkles />}
          className="border-surface focus-visible:outline-on-primary"
          onClick={() => (hasEventData() ? setConfirming(true) : load())}
        >
          {t('loadDemo')}
        </Button>
        <Button
          size="lg"
          variant="ghost"
          icon={<Upload />}
          className="border-on-primary/50 text-on-primary hover:bg-on-primary/10 hover:text-on-primary focus-visible:outline-on-primary"
          onClick={() => navigate('/participants')}
        >
          {t('startImport')}
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t('demoConfirmTitle')}
        description={t('demoConfirmBody')}
        confirmLabel={t('loadDemo')}
        onConfirm={load}
      />
    </HeroPanel>
  )
}
