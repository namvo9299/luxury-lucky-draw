import { useCallback, useSyncExternalStore } from 'react'

function match(query: string): MediaQueryList | undefined {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) : undefined
}

/** Whether the media query matches now, re-rendering on changes. False where matchMedia is unavailable (jsdom). */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = match(query)
      list?.addEventListener('change', onChange)
      return () => list?.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => match(query)?.matches ?? false,
    () => false,
  )
}

/** Phone and tablet layout: top bar and bottom navigation instead of the sidebar (below Tailwind's `lg`). */
export function useCompactLayout(): boolean {
  return useMediaQuery('(max-width: 1023.98px)')
}
