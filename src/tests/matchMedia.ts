/**
 * Installs a controllable `window.matchMedia` (jsdom has none). Queries whose text is in the
 * matching set match. Call `restore` in `afterEach`.
 */
export function mockMatchMedia(...initial: string[]) {
  const original = Object.getOwnPropertyDescriptor(window, 'matchMedia')
  let matching = new Set(initial)
  const listeners = new Set<() => void>()
  const add = (_type: string, fn: () => void) => void listeners.add(fn)
  const remove = (_type: string, fn: () => void) => void listeners.delete(fn)
  const matchMedia = (media: string) => ({
    media,
    get matches() {
      return matching.has(media)
    },
    addEventListener: add,
    removeEventListener: remove,
  })
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: matchMedia })
  return {
    /** Replaces the set of matching queries and notifies listeners (wrap in `act`). */
    set(...queries: string[]) {
      matching = new Set(queries)
      for (const fn of [...listeners]) fn()
    },
    listenerCount: () => listeners.size,
    restore() {
      if (original) Object.defineProperty(window, 'matchMedia', original)
      else Reflect.deleteProperty(window, 'matchMedia')
    },
  }
}

export const COMPACT_QUERY = '(max-width: 1023.98px)'
