import { PageHeader } from '@/components/layout'
import { AboutCard } from '@/components/settings/AboutCard'
import { DataSettingsCard } from '@/components/settings/DataSettingsCard'
import { EventSettingsCard } from '@/components/settings/EventSettingsCard'
import { PresentationSettingsCard } from '@/components/settings/PresentationSettingsCard'
import { StorageNotice } from '@/components/settings/StorageNotice'
import { useT } from '@/i18n'

export default function SettingsPage() {
  const t = useT('settings')
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <div className="max-w-4xl space-y-4 lg:space-y-6">
        <EventSettingsCard />
        <PresentationSettingsCard />
        <DataSettingsCard />
        <StorageNotice />
        <AboutCard />
      </div>
    </>
  )
}
