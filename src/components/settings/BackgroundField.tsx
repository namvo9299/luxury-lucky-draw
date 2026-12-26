import { useRef } from 'react'
import { ImageOff, Trash2, Upload } from 'lucide-react'
import { Button, FieldError, Label, toast } from '@/components/common'
import { useImageUrl } from '@/hooks/useImageUrl'
import { useT } from '@/i18n'
import { useEventStore } from '@/store/eventStore'
import { imageErrorMessage } from './messages'
import { useFileAction } from './useFileAction'

/** The picture behind the wheel. */
export function BackgroundField() {
  const t = useT('settings')
  const imageId = useEventStore((s) => s.data.event.backgroundImageId)
  const url = useImageUrl(imageId)
  const input = useRef<HTMLInputElement>(null)
  const { busy, error, run } = useFileAction()

  const save = (file: File | null) =>
    run(async () => {
      const r = await useEventStore.getState().setEventBackground(file)
      if (r.ok) toast.success(t(file ? 'backgroundSaved' : 'backgroundRemoved'))
      else if (r.error.code !== 'STATE_CHANGED') return imageErrorMessage(t, r.error) // else: ConflictNotice
    })

  return (
    <div>
      <Label htmlFor="settings-background-input">{t('background')}</Label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <div className="flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden rounded-control border border-line bg-canvas sm:w-44">
          {url ? (
            <img src={url} alt={t('backgroundAlt')} className="size-full object-cover" />
          ) : (
            <ImageOff aria-label={t('backgroundNone')} className="size-5 text-muted" />
          )}
        </div>
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" icon={<Upload />} loading={busy} onClick={() => input.current?.click()}>
              {imageId ? t('backgroundReplace') : t('backgroundUpload')}
            </Button>
            {imageId && (
              <Button size="sm" variant="ghost" icon={<Trash2 />} disabled={busy} onClick={() => void save(null)}>
                {t('backgroundRemove')}
              </Button>
            )}
          </div>
          <p className="text-xs text-muted">{t('backgroundHint')}</p>
        </div>
        <input
          ref={input}
          id="settings-background-input"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void save(file)
          }}
        />
      </div>
      <FieldError>{error}</FieldError>
    </div>
  )
}
