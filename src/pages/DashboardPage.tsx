import { LayoutDashboard } from 'lucide-react'
import { EmptyState } from '@/components/common'
import { PageHeader } from '@/components/layout'
import { useT } from '@/i18n'

export default function DashboardPage() {
  const t = useT('dashboard')
  const tc = useT('common')
  return (
    <>
      <PageHeader eyebrow={tc('appName')} title={t('title')} />
      <EmptyState icon={<LayoutDashboard />} title={tc('comingSoonTitle')} description={tc('comingSoonBody')} />
    </>
  )
}
