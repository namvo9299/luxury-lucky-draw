import { Users } from 'lucide-react'
import { EmptyState } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { useT } from '@/i18n'

export default function ParticipantsPage() {
  const t = useT('participants')
  const tc = useT('common')
  return (
    <>
      <PageHeader eyebrow={tc('appName')} title={t('title')} />
      <EmptyState icon={<Users />} title={tc('comingSoonTitle')} description={tc('comingSoonBody')} />
    </>
  )
}
