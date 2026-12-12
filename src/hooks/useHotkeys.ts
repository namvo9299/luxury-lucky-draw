import { useEffect, useLayoutEffect, useRef } from 'react'

export type HotkeyHandler = (e: KeyboardEvent) => void
export type HotkeyMap = Record<string, HotkeyHandler>

/** Normalize a key name: single characters are lower-cased; 'Space'/'Spacebar' map to ' '. */
function normalizeKey(key: string): string {
  if (key === 'Space' || key === 'Spacebar') return ' '
  return key.length === 1 ? key.toLowerCase() : key
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.closest('[contenteditable=""],[contenteditable="true"]') !== null
}

function isDialogOpen(): boolean {
  return document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]') !== null
}

/**
 * Global keyboard shortcuts matched on `e.key` (letters case-insensitive, ' ' for Space).
 * Ignored while typing in a field, while a dialog is open, when Ctrl/Meta/Alt is held,
 * and for auto-repeat events. Handled keys call preventDefault.
 */
export function useHotkeys(map: HotkeyMap, enabled = true): void {
  const mapRef = useRef(map)
  // Layout effect: a key pressed right after an update must never reach the previous handlers.
  useLayoutEffect(() => {
    mapRef.current = map
  })

  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (isEditableTarget(e.target) || isDialogOpen()) return
      const wanted = normalizeKey(e.key)
      for (const [key, handler] of Object.entries(mapRef.current)) {
        if (normalizeKey(key) === wanted) {
          e.preventDefault()
          handler(e)
          return
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])
}
