import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { Button, Dialog, DialogActions, FieldError, Input, Label, Switch, Textarea, toast } from '@/components/common'
import { useImageUrl } from '@/hooks/useImageUrl'
import { useT } from '@/i18n'
import { ACCEPTED_IMAGE_TYPES, validateImageFile } from '@/services/storage/images'
import { useEventStore } from '@/store/eventStore'
import { usePrizeProgress } from '@/store/selectors'
import type { EligibilityRule, Prize } from '@/types'
import { cn } from '@/utils/cn'
import { commandErrorMessage, imageErrorMessage } from './messages'
import { PrizeThumbnail } from './PrizeThumbnail'

export interface PrizeFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The prize to edit; omit to add a new prize. */
  prize?: Prize
}

export function PrizeFormDialog({ open, onOpenChange, prize }: PrizeFormDialogProps) {
  const t = useT('prizes')
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={prize ? t('editTitle') : t('addTitle')}
      description={t('formDescription')}
      size="lg"
    >
      {/* The body mounts on every open, so the form starts from the prize's current values. */}
      <PrizeForm prize={prize} onDone={() => onOpenChange(false)} onCancel={() => onOpenChange(false)} />
    </Dialog>
  )
}

type ImageChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'file'; file: File; url?: string }

const ELIGIBILITY_OPTIONS = [
  { value: 'allow-previous', title: 'eligAllowTitle', body: 'eligAllowBody' },
  { value: 'exclude-previous', title: 'eligExcludeTitle', body: 'eligExcludeBody' },
] as const satisfies readonly { value: EligibilityRule; title: string; body: string }[]

function PrizeForm({ prize, onDone, onCancel }: { prize?: Prize; onDone: () => void; onCancel: () => void }) {
  const t = useT('prizes')
  const tc = useT('common')
  const addPrize = useEventStore((s) => s.addPrize)
  const updatePrize = useEventStore((s) => s.updatePrize)
  const setPrizeImage = useEventStore((s) => s.setPrizeImage)
  const drawn = usePrizeProgress(prize?.id)?.drawn ?? 0
  const existingUrl = useImageUrl(prize?.imageId)
  const ids = {
    name: useId(),
    description: useId(),
    quantity: useId(),
    quantityHelp: useId(),
    value: useId(),
    enabled: useId(),
    image: useId(),
    eligibility: useId(),
  }
  const fileInput = useRef<HTMLInputElement>(null)

  const [name, setName] = useState(prize?.name ?? '')
  const [description, setDescription] = useState(prize?.description ?? '')
  const [quantity, setQuantity] = useState(String(prize?.quantity ?? 1))
  const [value, setValue] = useState(prize?.value ?? '')
  const [eligibility, setEligibility] = useState<EligibilityRule>(prize?.eligibility ?? 'allow-previous')
  const [enabled, setEnabled] = useState(prize?.enabled ?? true)
  const [image, setImage] = useState<ImageChange>({ kind: 'keep' })
  const [errors, setErrors] = useState<{ name?: string; quantity?: string; image?: string }>({})
  const [saving, setSaving] = useState(false)

  const pendingUrl = image.kind === 'file' ? image.url : undefined
  useEffect(() => {
    if (!pendingUrl) return
    return () => URL.revokeObjectURL(pendingUrl)
  }, [pendingUrl])

  const minQuantity = Math.max(1, drawn)
  const previewUrl = image.kind === 'file' ? image.url : image.kind === 'keep' ? existingUrl : undefined
  const hasImage = image.kind === 'file' || (image.kind === 'keep' && prize?.imageId !== undefined)

  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const valid = validateImageFile(file)
    if (!valid.ok) {
      setErrors((prev) => ({ ...prev, image: imageErrorMessage(t, valid.error) }))
      return
    }
    const url = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : undefined
    setErrors((prev) => ({ ...prev, image: undefined }))
    setImage({ kind: 'file', file, url })
  }

  const validate = (): { name: string; quantity: number } | undefined => {
    const next: typeof errors = {}
    const trimmed = name.trim()
    if (trimmed === '') next.name = t('nameRequired')
    const q = Number(quantity.trim())
    if (quantity.trim() === '' || !Number.isInteger(q) || q < 1) next.quantity = t('quantityInvalid', { min: minQuantity })
    else if (q < drawn) next.quantity = t('quantityBelowDrawn', { count: drawn })
    setErrors((prev) => ({ ...next, image: prev.image }))
    return next.name || next.quantity ? undefined : { name: trimmed, quantity: q }
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    const v = validate()
    if (!v) return
    const fields = { name: v.name, description, quantity: v.quantity, value, eligibility, enabled }

    let prizeId: string
    if (prize) {
      const r = updatePrize(prize.id, fields)
      if (!r.ok) {
        const message = commandErrorMessage(t, r.error)
        if (r.error.code === 'QUANTITY_BELOW_DRAWN' || r.error.code === 'INVALID_QUANTITY') setErrors({ quantity: message })
        else if (r.error.code === 'INVALID_NAME') setErrors({ name: message })
        else toast.error(message)
        return
      }
      prizeId = prize.id
    } else {
      const r = addPrize(fields)
      if (!r.ok) {
        const message = commandErrorMessage(t, r.error)
        if (r.error.code === 'INVALID_QUANTITY') setErrors({ quantity: message })
        else if (r.error.code === 'INVALID_NAME') setErrors({ name: message })
        else toast.error(message)
        return
      }
      prizeId = r.value.prize.id
    }

    // The image is applied once the prize exists; a failure keeps the saved prize.
    if (image.kind === 'file' || (image.kind === 'remove' && prize?.imageId !== undefined)) {
      setSaving(true)
      try {
        const r = await setPrizeImage(prizeId, image.kind === 'file' ? image.file : null)
        if (!r.ok) {
          if (r.error.code === 'STATE_CHANGED') return onDone() // announced by ConflictNotice; nothing was saved
          toast.error(imageErrorMessage(t, r.error))
        }
      } finally {
        setSaving(false)
      }
    }
    toast.success(prize ? t('saved', { name: v.name }) : t('added', { name: v.name }))
    onDone()
  }

  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="space-y-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-[1fr_160px]">
        <div>
          <Label htmlFor={ids.name}>{t('nameLabel')}</Label>
          <Input
            id={ids.name}
            value={name}
            required
            autoFocus
            placeholder={t('namePlaceholder')}
            aria-invalid={errors.name ? true : undefined}
            onChange={(e) => setName(e.target.value)}
          />
          <FieldError>{errors.name}</FieldError>
        </div>
        <div>
          <Label htmlFor={ids.quantity}>{t('quantityLabel')}</Label>
          <Input
            id={ids.quantity}
            type="number"
            inputMode="numeric"
            min={minQuantity}
            step={1}
            value={quantity}
            aria-invalid={errors.quantity ? true : undefined}
            aria-describedby={ids.quantityHelp}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </div>
      </div>
      <div className="-mt-3">
        <p id={ids.quantityHelp} className="text-xs text-muted">
          {drawn > 0 ? t('quantityMinDrawn', { drawn }) : t('quantityHint')}
        </p>
        <FieldError>{errors.quantity}</FieldError>
      </div>

      <div>
        <Label htmlFor={ids.description}>{t('descriptionLabel')}</Label>
        <Textarea id={ids.description} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>

      <div>
        <Label htmlFor={ids.value}>{t('valueFieldLabel')}</Label>
        <Input id={ids.value} value={value} placeholder={t('valuePlaceholder')} onChange={(e) => setValue(e.target.value)} />
      </div>

      <fieldset>
        <legend className="mb-1.5 block text-xs font-medium text-muted">{t('eligibilityLabel')}</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ELIGIBILITY_OPTIONS.map((opt) => {
            const selected = eligibility === opt.value
            return (
              <label
                key={opt.value}
                className={cn(
                  'flex cursor-pointer gap-3 rounded-card border p-4 transition-colors duration-200 ease-out',
                  'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                  selected ? 'border-primary bg-primary/5' : 'border-line hover:border-primary/40',
                )}
              >
                <input
                  type="radio"
                  name={ids.eligibility}
                  value={opt.value}
                  checked={selected}
                  onChange={() => setEligibility(opt.value)}
                  className="sr-only"
                />
                <span
                  aria-hidden
                  className={cn(
                    'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border',
                    selected ? 'border-primary' : 'border-muted',
                  )}
                >
                  {selected && <span className="size-2 rounded-full bg-primary" />}
                </span>
                <span>
                  <span className={cn('block text-sm font-medium', selected ? 'text-primary-strong' : 'text-fg')}>{t(opt.title)}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">{t(opt.body)}</span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="flex items-center justify-between gap-4 rounded-card border border-line px-4 py-3">
        <div>
          <label htmlFor={ids.enabled} className="block text-sm text-fg">
            {t('enabledLabel')}
          </label>
          <p className="text-xs text-muted">{t('enabledHint')}</p>
        </div>
        <Switch id={ids.enabled} checked={enabled} onCheckedChange={setEnabled} />
      </div>

      <div>
        <Label htmlFor={ids.image}>{t('imageLabel')}</Label>
        <div className="relative flex items-center gap-4">
          <PrizeThumbnail src={previewUrl} alt={previewUrl ? t('imagePreviewAlt') : t('noImage')} />
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" icon={<ImagePlus aria-hidden />} onClick={() => fileInput.current?.click()}>
                {hasImage ? t('replaceImage') : t('uploadImage')}
              </Button>
              {hasImage && (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Trash2 aria-hidden />}
                  onClick={() => {
                    setImage(prize?.imageId !== undefined ? { kind: 'remove' } : { kind: 'keep' })
                    setErrors((prev) => ({ ...prev, image: undefined }))
                  }}
                >
                  {t('removeImage')}
                </Button>
              )}
            </div>
            <p className="text-xs text-muted">{t('imageHint')}</p>
          </div>
          <input
            ref={fileInput}
            id={ids.image}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            className="sr-only"
            tabIndex={-1}
            onChange={onPickFile}
          />
        </div>
        <FieldError>{errors.image}</FieldError>
      </div>

      <DialogActions>
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          {tc('cancel')}
        </Button>
        <Button type="submit" variant="solid" loading={saving}>
          {prize ? t('saveEdit') : t('saveAdd')}
        </Button>
      </DialogActions>
    </form>
  )
}
