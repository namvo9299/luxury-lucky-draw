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
        <div role="alert" className="flex gap-3 rounded-card border border-danger/40 bg-danger/[0.06] p-4 lg:px-5">
          <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
          <div className="min-w-0 wrap-anywhere">
            <p className="text-sm font-medium text-danger">{t('saveErrorTitle')}</p>
            <p className="mt-1 text-sm text-fg">{t('saveErrorBody', { message: lastSaveError })}</p>
          </div>
        </div>
      ) : null}
      <Card className="bg-surface-2">
        <section aria-labelledby="storage-notice-title" className="flex gap-3 p-4 lg:gap-4 lg:px-6 lg:py-5">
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
