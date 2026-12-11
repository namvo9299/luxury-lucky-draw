import { AmbientGlow, Eyebrow, GoldText, ParticleBackground } from '@/components/common'
import { useT } from '@/i18n'

export default function StagePage() {
  const t = useT('draw')
  const tn = useT('nav')
  return (
    <main className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-ink">
      <ParticleBackground density={0.6} />
      <AmbientGlow className="h-[70vh]" />
      <div className="relative flex flex-col items-center text-center">
        <Eyebrow>{tn('defaultEventName')}</Eyebrow>
        <h1 className="mt-6 font-display text-7xl leading-none font-semibold md:text-8xl">
          <GoldText>{t('title')}</GoldText>
        </h1>
      </div>
    </main>
  )
}
