// Translates store/command errors of the prizes page into user-facing messages.
import type { TFunction } from '@/i18n'
import type { ImageValidationError } from '@/services/storage/images'
import type { ImageActionError, StateChangedError } from '@/store/eventStore'
import type { CommandError } from '@/types'

export function commandErrorMessage(t: TFunction<'prizes'>, error: CommandError): string {
  switch (error.code) {
    case 'INVALID_NAME':
      return t('nameRequired')
    case 'INVALID_QUANTITY':
      return t('quantityInvalid', { min: 1 })
    case 'QUANTITY_BELOW_DRAWN':
      return t('quantityBelowDrawn', { count: error.drawn })
    case 'PRIZE_NOT_FOUND':
      return t('prizeNotFound')
    default:
      return t('genericError')
  }
}

export function imageErrorMessage(
  t: TFunction<'prizes'>,
  error: Exclude<ImageActionError, StateChangedError> | ImageValidationError,
): string {
  switch (error.code) {
    case 'UNSUPPORTED_TYPE':
      return t('imageTypeError')
    case 'TOO_LARGE':
      return t('imageSizeError', { max: Math.round(error.max / (1024 * 1024)) })
    case 'PRIZE_NOT_FOUND':
      return t('prizeNotFound')
    case 'STORAGE_ERROR':
      return t('imageStorageError', { message: error.message })
  }
}
