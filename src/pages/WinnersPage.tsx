import { Trophy } from 'lucide-react'
import { EmptyState } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { useT } from '@/i18n'

export default function WinnersPage() {
  const t = useT('winners')
  const tc = useT('common')
  return (
    <>
      <PageHeader eyebrow={tc('appName')} title={t('title')} />
      <EmptyState icon={<Trophy />} title={tc('comingSoonTitle')} description={tc('comingSoonBody')} />
    </>
  )
}
