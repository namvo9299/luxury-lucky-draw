import { useEffect, useState } from 'react'
import { useEventStore } from '@/store/eventStore'
import type { ID } from '@/types'

/**
 * Object URL for a stored image (undefined while loading, when missing, or without id).
 * The URL is revoked when the id changes or the component unmounts.
 */
export function useImageUrl(imageId?: ID): string | undefined {
  const getImage = useEventStore((s) => s.getImage)
  const [loaded, setLoaded] = useState<{ id: ID; url: string } | undefined>(undefined)

  useEffect(() => {
    if (!imageId) return
    let cancelled = false
    let url: string | undefined
    getImage(imageId).then(
      (blob) => {
        if (cancelled || !blob) return
        url = URL.createObjectURL(blob)
        setLoaded({ id: imageId, url })
      },
      () => undefined,
    )
    return () => {
      cancelled = true
      if (url) {
        const revoked = url
        URL.revokeObjectURL(revoked)
        setLoaded((prev) => (prev?.url === revoked ? undefined : prev))
      }
    }
  }, [imageId, getImage])

  return loaded && loaded.id === imageId ? loaded.url : undefined
}
