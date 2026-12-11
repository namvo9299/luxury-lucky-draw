import { useState } from 'react'
import { Sparkles, Upload } from 'lucide-react'
import { Button, Card, ConfirmDialog, Eyebrow, GoldText, toast } from '@/components/common'
import { useT } from '@/i18n'
import { navigate } from '@/router'
import { hasEventData, loadDemoEvent } from './loadDemo'

export function FirstRunPanel() {
  const t = useT('dashboard')
  const [confirming, setConfirming] = useState(false)

  const load = () => {
    const r = loadDemoEvent()
    toast.success(t('demoLoaded', { participants: r.participants, prizes: r.prizes }))
  }

  return (
    <Card featured className="px-10 py-14 text-center">
      <Eyebrow>{t('firstRunEyebrow')}</Eyebrow>
      <h2 className="mt-4 font-display text-4xl font-semibold">
        <GoldText>{t('firstRunTitle')}</GoldText>
      </h2>
      <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted">{t('firstRunBody')}</p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button variant="solid" icon={<Sparkles />} onClick={() => (hasEventData() ? setConfirming(true) : load())}>
          {t('loadDemo')}
        </Button>
        <Button icon={<Upload />} onClick={() => navigate('/participants')}>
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
    </Card>
  )
}
