import { useCallback, useSyncExternalStore } from 'react'

function isSupported(): boolean {
  return typeof document !== 'undefined' && typeof document.documentElement.requestFullscreen === 'function'
}

function subscribe(onChange: () => void): () => void {
  document.addEventListener('fullscreenchange', onChange)
  return () => document.removeEventListener('fullscreenchange', onChange)
}

function getSnapshot(): boolean {
  return typeof document !== 'undefined' && !!document.fullscreenElement
}

export interface FullscreenControls {
  isFullscreen: boolean
  isSupported: boolean
  enter: () => void
  exit: () => void
  toggle: () => void
}

/** Fullscreen state for the whole document. All actions are no-ops when the API is unavailable. */
export function useFullscreen(): FullscreenControls {
  const isFullscreen = useSyncExternalStore(subscribe, getSnapshot, () => false)

  const enter = useCallback(() => {
    if (!isSupported() || document.fullscreenElement) return
    document.documentElement.requestFullscreen().catch(() => {})
  }, [])

  const exit = useCallback(() => {
    if (typeof document.exitFullscreen !== 'function' || !document.fullscreenElement) return
    document.exitFullscreen().catch(() => {})
  }, [])

  const toggle = useCallback(() => {
    if (document.fullscreenElement) exit()
    else enter()
  }, [enter, exit])

  return { isFullscreen, isSupported: isSupported(), enter, exit, toggle }
}
