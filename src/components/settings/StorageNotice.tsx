import { AlertTriangle, ShieldAlert } from 'lucide-react'
import { Card } from '@/components/common'
import { useT } from '@/i18n'
import { useEventStore } from '@/store/eventStore'

export function StorageNotice() {
  const t = useT('settings')
  const lastSaveError = useEventStore((s) => s.lastSaveError)
  return (
    <>
      {lastSaveError ? (
        <div role="alert" className="flex gap-3 rounded-sm border border-danger/60 bg-danger/[0.08] px-5 py-4">
          <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
          <div>
            <p className="text-sm font-medium text-danger">{t('saveErrorTitle')}</p>
            <p className="mt-1 text-sm text-fg">{t('saveErrorBody', { message: lastSaveError })}</p>
          </div>
        </div>
      ) : null}
      <Card className="bg-panel/60">
        <section aria-labelledby="storage-notice-title" className="flex gap-4 px-6 py-5">
          <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-muted" />
          <div>
            <h3 id="storage-notice-title" className="text-sm font-medium text-fg">
              {t('storageTitle')}
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-sm leading-relaxed text-muted">
              <li>{t('storageLocal')}</li>
              <li>{t('storageClear')}</li>
              <li>{t('storageNotDb')}</li>
              <li>{t('storageBackup')}</li>
            </ul>
          </div>
        </section>
      </Card>
    </>
  )
}
