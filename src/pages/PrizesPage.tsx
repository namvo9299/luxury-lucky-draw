import { Gift } from 'lucide-react'
import { EmptyState } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { useT } from '@/i18n'

export default function PrizesPage() {
  const t = useT('prizes')
  const tc = useT('common')
  return (
    <>
      <PageHeader eyebrow={tc('appName')} title={t('title')} />
      <EmptyState icon={<Gift />} title={tc('comingSoonTitle')} description={tc('comingSoonBody')} />
    </>
  )
}
