import { act, renderHook } from '@testing-library/react'
import { mockMatchMedia } from '@/tests/matchMedia'
import { useCompactLayout, useMediaQuery } from './useMediaQuery'

describe('useMediaQuery', () => {
  let media: ReturnType<typeof mockMatchMedia> | undefined
  afterEach(() => {
    media?.restore()
    media = undefined
  })

  it('is false without matchMedia', () => {
    expect(window.matchMedia).toBeUndefined()
    expect(renderHook(() => useMediaQuery('(min-width: 1px)')).result.current).toBe(false)
  })

  it('follows changes and stops listening on unmount', () => {
    media = mockMatchMedia('(min-width: 1px)')
    const { result, unmount } = renderHook(() => useMediaQuery('(min-width: 1px)'))
    expect(result.current).toBe(true)
    act(() => media?.set())
    expect(result.current).toBe(false)
    act(() => media?.set('(min-width: 1px)'))
    expect(result.current).toBe(true)
    unmount()
    expect(media.listenerCount()).toBe(0)
  })

  it('reports the compact layout below 1024px', () => {
    media = mockMatchMedia('(max-width: 1023.98px)')
    expect(renderHook(() => useCompactLayout()).result.current).toBe(true)
  })
})
