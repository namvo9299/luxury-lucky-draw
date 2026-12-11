import { Settings } from 'lucide-react'
import { EmptyState } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { useT } from '@/i18n'

export default function SettingsPage() {
  const t = useT('settings')
  const tc = useT('common')
  return (
    <>
      <PageHeader eyebrow={tc('appName')} title={t('title')} />
      <EmptyState icon={<Settings />} title={tc('comingSoonTitle')} description={tc('comingSoonBody')} />
    </>
  )
}
