import { useRef, useState } from 'react'
import { ImageOff, Trash2, Upload } from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle, FieldError, Input, Label, Switch, Textarea, toast } from '@/components/common'
import { useImageUrl } from '@/hooks/useImageUrl'
import { useT } from '@/i18n'
import { useEventStore } from '@/store/eventStore'
import type { EventInfo } from '@/types'
import { imageErrorMessage } from './messages'

type TextFields = Pick<EventInfo, 'name' | 'subtitle' | 'welcomeMessage'>

export function EventSettingsCard() {
  const t = useT('settings')
  const tc = useT('common')
  const event = useEventStore((s) => s.data.event)
  // Unsaved edits only; displayed values fall back to the store (so external changes show).
  const [draft, setDraft] = useState<Partial<TextFields>>({})
  const [nameError, setNameError] = useState<string>()
  const value = (k: keyof TextFields) => draft[k] ?? event[k]

  const save = (): boolean => {
    const patch: Partial<TextFields> = {}
    for (const k of Object.keys(draft) as (keyof TextFields)[]) {
      const v = draft[k]
      if (v !== undefined && v !== event[k]) patch[k] = k === 'welcomeMessage' ? v : v.trim()
    }
    if (patch.name !== undefined && patch.name === '') {
      setNameError(t('nameRequired'))
      return false
    }
    setNameError(undefined)
    setDraft({})
    if (Object.keys(patch).length === 0) return true
    useEventStore.getState().updateEventInfo(patch)
    toast.success(t('eventSaved'))
    return true
  }

  const edit = (k: keyof TextFields, v: string) => setDraft((d) => ({ ...d, [k]: v }))

  return (
    <Card>
      <CardHeader className="max-lg:px-4 max-lg:pt-4 max-lg:pb-3">
        <CardTitle>{t('eventTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="max-lg:px-4 max-lg:pb-4">
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div>
            <Label htmlFor="settings-event-name">{t('eventName')}</Label>
            <Input
              id="settings-event-name"
              value={value('name')}
              aria-invalid={nameError ? true : undefined}
              onChange={(e) => edit('name', e.target.value)}
              onBlur={() => save()}
            />
            <FieldError>{nameError}</FieldError>
          </div>
          <div>
            <Label htmlFor="settings-event-subtitle">{t('eventSubtitle')}</Label>
            <Input
              id="settings-event-subtitle"
              value={value('subtitle')}
              placeholder={t('eventSubtitlePlaceholder')}
              onChange={(e) => edit('subtitle', e.target.value)}
              onBlur={() => save()}
            />
          </div>
          <LogoField />
          <div className="flex items-start justify-between gap-6">
            <div className="min-w-0">
              <Label htmlFor="settings-show-welcome" className="mb-0 text-sm text-fg">
                {t('showWelcome')}
              </Label>
              <p className="mt-1 text-xs text-muted">{t('showWelcomeHint')}</p>
            </div>
            <Switch
              id="settings-show-welcome"
              checked={event.showWelcome}
              onCheckedChange={(showWelcome) => useEventStore.getState().updateEventInfo({ showWelcome })}
            />
          </div>
          <div>
            <Label htmlFor="settings-welcome">{t('welcomeMessage')}</Label>
            <Textarea
              id="settings-welcome"
              rows={3}
              value={value('welcomeMessage')}
              placeholder={t('welcomeMessagePlaceholder')}
              onChange={(e) => edit('welcomeMessage', e.target.value)}
              onBlur={() => save()}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" className="max-sm:w-full">{tc('save')}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

function LogoField() {
  const t = useT('settings')
  const logoId = useEventStore((s) => s.data.event.logoImageId)
  const url = useImageUrl(logoId)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const upload = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError(undefined)
    try {
      const r = await useEventStore.getState().setEventLogo(file)
      if (r.ok) toast.success(t('logoSaved'))
      else if (r.error.code !== 'STATE_CHANGED') setError(imageErrorMessage(t, r.error)) // else: ConflictNotice
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const remove = async () => {
    setBusy(true)
    setError(undefined)
    try {
      const r = await useEventStore.getState().setEventLogo(null)
      if (r.ok) toast.success(t('logoRemoved'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <Label htmlFor="settings-logo-input">{t('logo')}</Label>
      <div className="flex items-start gap-4 sm:items-center sm:gap-5">
        <div className="flex size-20 shrink-0 items-center justify-center rounded-control border border-line bg-canvas">
          {url ? (
            <img src={url} alt={t('logoAlt')} className="size-full object-contain p-1.5" />
          ) : (
            <ImageOff aria-label={t('logoNone')} className="size-5 text-muted" />
          )}
        </div>
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" icon={<Upload />} loading={busy} onClick={() => input.current?.click()}>
              {logoId ? t('logoReplace') : t('logoUpload')}
            </Button>
            {logoId && (
              <Button size="sm" variant="ghost" icon={<Trash2 />} disabled={busy} onClick={() => void remove()}>
                {t('logoRemove')}
              </Button>
            )}
          </div>
          <p className="text-xs text-muted">{t('logoHint')}</p>
        </div>
        <input
          ref={input}
          id="settings-logo-input"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => void upload(e.target.files?.[0])}
        />
      </div>
      <FieldError>{error}</FieldError>
    </div>
  )
}
