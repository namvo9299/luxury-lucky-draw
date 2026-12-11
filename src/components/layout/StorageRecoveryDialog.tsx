import { useState } from 'react'
import { Button, Dialog } from '@/components/common'
import { useT } from '@/i18n'

export interface StorageRecoveryDialogProps {
  /** Why the stored data could not be read; the dialog is open while set. */
  error?: string
  /** The unreadable stored value, offered as a JSON download. */
  raw: unknown
  onStartFresh: () => Promise<void>
}

function serialize(raw: unknown): string {
  try {
    return JSON.stringify(raw, null, 2) ?? String(raw)
  } catch {
    return String(raw)
  }
}

function downloadJson(raw: unknown, fileName: string): void {
  const url = URL.createObjectURL(new Blob([serialize(raw)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** Blocking dialog shown when stored data exists but cannot be read (it is left untouched). */
export function StorageRecoveryDialog({ error, raw, onStartFresh }: StorageRecoveryDialogProps) {
  const t = useT('common')
  const [busy, setBusy] = useState(false)

  const startFresh = async () => {
    setBusy(true)
    try {
      await onStartFresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={error !== undefined}
      onOpenChange={() => {}}
      hideClose
      title={t('storageRecoveryTitle')}
      description={t('storageRecoveryBody')}
      footer={
        <>
          <Button variant="primary" onClick={() => downloadJson(raw, 'luckydraw-unreadable-data.json')}>
            {t('storageRecoveryDownload')}
          </Button>
          <Button variant="danger" loading={busy} onClick={() => void startFresh()}>
            {t('storageRecoveryStartFresh')}
          </Button>
        </>
      }
    >
      <p className="text-xs break-words text-muted">{error}</p>
    </Dialog>
  )
}
