import { Card, CardContent, CardHeader, CardTitle, Label, Select, Slider, Switch, Table, TBody, TD, TH, THead, TR } from '@/components/common'
import { SpinDurationControl } from '@/components/lucky-draw/SpinSettings'
import { useT } from '@/i18n'
import { useEventStore } from '@/store/eventStore'
import type { Lang, RevealSpeed } from '@/types'
import { BackgroundField } from './BackgroundField'
import { MusicField } from './MusicField'

export function PresentationSettingsCard() {
  const t = useT('settings')
  const prefs = useEventStore((s) => s.data.prefs)
  const update = useEventStore((s) => s.updatePrefs)
  const volume = Math.round(prefs.volume * 100)
  const shortcuts: [string, string][] = [
    [t('keySpace'), t('shortcutSpace')],
    [t('keyEnter'), t('shortcutEnter')],
    ['F', t('shortcutF')],
    [t('keyEsc'), t('shortcutEsc')],
    ['M', t('shortcutM')],
    [t('keyArrows'), t('shortcutArrows')],
  ]

  return (
    <Card>
      <CardHeader className="max-lg:px-4 max-lg:pt-4 max-lg:pb-3">
        <CardTitle>{t('presentationTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 max-lg:px-4 max-lg:pb-4">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="settings-lang">{t('language')}</Label>
            <Select
              id="settings-lang"
              aria-label={t('language')}
              value={prefs.lang}
              onValueChange={(lang) => update({ lang: lang as Lang })}
              options={[
                { value: 'en', label: t('langEn') },
                { value: 'vi', label: t('langVi') },
              ]}
            />
          </div>
          <div>
            <Label htmlFor="settings-reveal">{t('revealSpeed')}</Label>
            <Select
              id="settings-reveal"
              aria-label={t('revealSpeed')}
              value={prefs.revealSpeed}
              onValueChange={(v) => update({ revealSpeed: v as RevealSpeed })}
              options={[
                { value: 'normal', label: t('revealNormal') },
                { value: 'fast', label: t('revealFast') },
              ]}
            />
          </div>
        </div>
        <SpinDurationControl />
        <BackgroundField />
        <div className="flex items-start justify-between gap-6">
          <div>
            <Label htmlFor="settings-sound" className="mb-0 text-sm text-fg">
              {t('sound')}
            </Label>
            <p className="mt-1 text-xs text-muted">{t('soundHint')}</p>
          </div>
          <Switch id="settings-sound" checked={prefs.soundOn} onCheckedChange={(soundOn) => update({ soundOn })} />
        </div>
        <MusicField />
        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <span id="settings-volume-label" className="text-xs font-medium text-muted">
              {t('volume')}
            </span>
            <span className="text-xs text-fg tabular-nums">{volume}%</span>
          </div>
          <Slider
            aria-labelledby="settings-volume-label"
            min={0}
            max={100}
            step={5}
            value={[volume]}
            disabled={!prefs.soundOn}
            onValueChange={(v) => update({ volume: (v[0] ?? 0) / 100 })}
          />
        </div>
        {/* Not on phones and tablets without a mouse or trackpad: they rarely have a keyboard. */}
        <div className="pointer-coarse:not-any-pointer-fine:hidden">
          <h4 className="mb-2 text-xs font-medium text-muted">{t('shortcutsTitle')}</h4>
          <div className="rounded-card border border-line">
            <Table aria-label={t('shortcutsTitle')} containerClassName="rounded-card">
              <THead>
                <TR>
                  <TH className="w-28">{t('shortcutKey')}</TH>
                  <TH>{t('shortcutAction')}</TH>
                </TR>
              </THead>
              <TBody>
                {shortcuts.map(([key, action]) => (
                  <TR key={key}>
                    <TD className="h-10">
                      <kbd className="rounded-control border border-line bg-canvas px-2 py-0.5 font-mono text-xs text-fg">{key}</kbd>
                    </TD>
                    <TD className="h-10 text-sm text-muted">{action}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
