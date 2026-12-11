// Translated messages for store errors shown on the settings page.
import type { TFunction } from '@/i18n'
import type { ImageActionError } from '@/store/eventStore'

export function imageErrorMessage(t: TFunction<'settings'>, error: ImageActionError): string {
  switch (error.code) {
    case 'UNSUPPORTED_TYPE':
      return t('logoUnsupported')
    case 'TOO_LARGE':
      return t('logoTooLarge', {
        size: (error.size / 1024 / 1024).toFixed(1),
        max: Math.round(error.max / 1024 / 1024),
      })
    case 'STORAGE_ERROR':
      return t('logoStorageError', { message: error.message })
    default:
      return t('logoStorageError', { message: error.code })
  }
}

/** Maps the (English) backup import error to a translated message when it is a known case. */
export function backupErrorMessage(t: TFunction<'settings'>, error: string): string {
  if (/not JSON/i.test(error)) return t('importNotJson')
  if (/not a Lucky Draw backup/i.test(error)) return t('importNotBackup')
  return t('importFailed', { message: error })
}
