import { act, renderHook, waitFor } from '@testing-library/react'
import { useEventStore } from '@/store/eventStore'
import { useImageUrl } from './useImageUrl'

describe('useImageUrl', () => {
  it('creates an object URL for a stored image and revokes it on change and unmount', async () => {
    let n = 0
    const createObjectURL = vi.fn(() => `blob:url-${++n}`)
    const revokeObjectURL = vi.fn()
    Object.assign(URL, { createObjectURL, revokeObjectURL })

    const s = useEventStore.getState()
    await act(async () => {
      await s.hydrate()
      await s.resetApplication()
      await s.setEventLogo(new File([new Uint8Array([1, 2])], 'logo.png', { type: 'image/png' }))
    })
    const id = useEventStore.getState().data.event.logoImageId
    expect(id).toBeDefined()

    const { result, rerender, unmount } = renderHook(({ imageId }: { imageId?: string }) => useImageUrl(imageId), {
      initialProps: { imageId: id },
    })
    await waitFor(() => expect(result.current).toBe('blob:url-1'))

    rerender({ imageId: undefined })
    expect(result.current).toBeUndefined()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:url-1')

    rerender({ imageId: id })
    await waitFor(() => expect(result.current).toBe('blob:url-2'))
    unmount()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:url-2')

    await act(async () => {
      await useEventStore.getState().resetApplication()
    })
  })
})
