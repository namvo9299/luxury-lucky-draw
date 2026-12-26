import { Download, Upload } from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle, toast } from '@/components/common'
import { errorMessage, exportResults } from '@/components/winners/exportResults'
import { useT } from '@/i18n'
import { navigate } from '@/router'
import { useEventStore } from '@/store/eventStore'

export function QuickActions() {
  const t = useT('dashboard')
  const tw = useT('winners')
  const exportAll = () => {
    try {
      const file = exportResults('full-results', useEventStore.getState().data)
      toast.success(tw('exportDone', { file }))
    } catch (e) {
      toast.error(tw('exportFailed', { message: errorMessage(e) }))
    }
  }
  return (
    <Card>
      <CardHeader className="max-lg:px-4 max-lg:pt-4 max-lg:pb-3">
        <CardTitle>{t('actionsTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 max-lg:px-4 max-lg:pb-4 sm:max-xl:grid-cols-2">
        <Button icon={<Upload />} onClick={() => navigate('/participants')}>
          {t('actionImport')}
        </Button>
        <Button icon={<Download />} onClick={exportAll}>
          {t('actionExport')}
        </Button>
      </CardContent>
    </Card>
  )
}
