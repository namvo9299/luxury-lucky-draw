import { useId, useState, type ReactNode } from 'react'
import { useT } from '@/i18n'
import { cn } from '@/utils/cn'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { Input, Label } from './Field'

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'default' | 'danger'
  /** Exact text the user must type before confirm is enabled (for destructive resets). */
  requireText?: string
  /**
   * Called on confirm. While the promise is pending the confirm button shows a spinner.
   * Resolves → dialog closes. Rejects → dialog stays open (the caller reports the error).
   */
  onConfirm: () => void | Promise<void>
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  // Remount the body each time the dialog opens so typed text and loading state reset.
  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={props.title}
      description={props.description}
      size="sm"
    >
      <ConfirmBody {...props} />
    </Dialog>
  )
}

function ConfirmBody({
  onOpenChange,
  confirmLabel,
  cancelLabel,
  tone = 'default',
  requireText,
  onConfirm,
}: ConfirmDialogProps) {
  const t = useT('common')
  const inputId = useId()
  const [typed, setTyped] = useState('')
  const [loading, setLoading] = useState(false)
  const gated = requireText !== undefined && typed.trim() !== requireText

  const handleConfirm = async () => {
    if (gated || loading) return
    setLoading(true)
    try {
      await onConfirm()
      onOpenChange(false)
    } catch {
      // Keep the dialog open; the caller is responsible for surfacing the error.
    } finally {
      setLoading(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void handleConfirm()
      }}
    >
      {requireText !== undefined && (
        <div className="mb-1">
          <Label htmlFor={inputId}>{t('typeToConfirm', { text: requireText })}</Label>
          <Input
            id={inputId}
            value={typed}
            autoComplete="off"
            spellCheck={false}
            placeholder={requireText}
            onChange={(e) => setTyped(e.target.value)}
            disabled={loading}
          />
        </div>
      )}
      <div className={cn('flex items-center justify-end gap-3', requireText !== undefined && 'mt-6')}>
        <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>
          {cancelLabel ?? t('cancel')}
        </Button>
        <Button type="submit" variant={tone === 'danger' ? 'danger' : 'solid'} disabled={gated} loading={loading}>
          {confirmLabel ?? t('confirm')}
        </Button>
      </div>
    </form>
  )
}
