// Image upload helpers: validation and optional downscaling before storage.
import type { Result } from '@/types'
import { err, ok } from '@/utils/result'

export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif'] as const
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export type ImageValidationError =
  | { code: 'UNSUPPORTED_TYPE'; mime: string }
  | { code: 'TOO_LARGE'; size: number; max: number }

export function validateImageFile(file: Blob): Result<void, ImageValidationError> {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) return err({ code: 'UNSUPPORTED_TYPE', mime: file.type })
  if (file.size > MAX_IMAGE_BYTES) return err({ code: 'TOO_LARGE', size: file.size, max: MAX_IMAGE_BYTES })
  return ok(undefined)
}

/** Raster types that are re-encoded when too large (SVG is vector; GIF may be animated). */
const RESIZABLE = new Set(['image/png', 'image/jpeg', 'image/webp'])

/**
 * Scales a raster image down so its longest side is at most `maxDim`, keeping the type.
 * Returns the original blob when it already fits, is SVG/GIF, or when the browser lacks
 * createImageBitmap/canvas (e.g. jsdom) or encoding fails.
 */
export async function downscaleImage(file: Blob, maxDim = 1600): Promise<Blob> {
  if (!RESIZABLE.has(file.type)) return file
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file
  try {
    const bitmap = await createImageBitmap(file)
    const { width, height } = bitmap
    const scale = Math.min(1, maxDim / Math.max(width, height))
    if (scale >= 1) {
      bitmap.close()
      return file
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return file
    }
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, file.type, 0.9))
    return out && out.size > 0 ? out : file
  } catch {
    return file
  }
}
