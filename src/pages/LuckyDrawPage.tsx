import { Sparkles } from 'lucide-react'
import { EmptyState } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { useT } from '@/i18n'

export default function LuckyDrawPage() {
  const t = useT('draw')
  const tc = useT('common')
  return (
    <>
      <PageHeader eyebrow={tc('appName')} title={t('title')} />
      <EmptyState icon={<Sparkles />} title={tc('comingSoonTitle')} description={tc('comingSoonBody')} />
    </>
  )
}
