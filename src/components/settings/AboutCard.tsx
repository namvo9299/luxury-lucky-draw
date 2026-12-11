import { Card, CardContent, CardHeader, CardTitle } from '@/components/common'
import { useT } from '@/i18n'

export const APP_VERSION = '0.1.0'

export function AboutCard() {
  const t = useT('settings')
  const tc = useT('common')
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('aboutTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t('aboutApp')}</dt>
            <dd className="text-fg">{tc('appName')}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t('aboutVersion')}</dt>
            <dd className="text-fg tabular-nums">{APP_VERSION}</dd>
          </div>
          <div>
            <dt className="text-muted">{t('aboutRandom')}</dt>
            <dd className="mt-1 leading-relaxed text-fg">{t('aboutRandomBody')}</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}
