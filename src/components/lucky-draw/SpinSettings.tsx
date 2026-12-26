import { useId } from 'react'
import { Slider, Switch } from '@/components/common'
import { MAX_SPIN_SECONDS, MIN_SPIN_SECONDS } from '@/constants'
import { useT } from '@/i18n'
import { useEventStore } from '@/store/eventStore'

/** How long the wheel turns before it lands. */
export function SpinDurationControl() {
  const t = useT('draw')
  const id = useId()
  const seconds = useEventStore((s) => s.data.prefs.spinSeconds)
  const lang = useEventStore((s) => s.data.prefs.lang)
  const text = t('spinSeconds', { seconds: seconds.toLocaleString(lang) })
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4 text-sm text-fg">
        <span id={id}>{t('spinDuration')}</span>
        <span className="font-medium tabular-nums" data-testid="spin-seconds">
          {text}
        </span>
      </div>
      <Slider
        aria-labelledby={id}
        min={MIN_SPIN_SECONDS}
        max={MAX_SPIN_SECONDS}
        step={0.5}
        value={[seconds]}
        onValueChange={([v]) => v !== undefined && useEventStore.getState().updatePrefs({ spinSeconds: v })}
      />
    </div>
  )
}

export function SpinMusicSwitch() {
  const t = useT('draw')
  const id = useId()
  const { musicOn, soundOn } = useEventStore((s) => s.data.prefs)
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="text-sm text-fg">
        {t('spinMusic')}
      </label>
      <Switch
        id={id}
        checked={musicOn}
        disabled={!soundOn}
        onCheckedChange={(next) => useEventStore.getState().updatePrefs({ musicOn: next })}
      />
    </div>
  )
}
