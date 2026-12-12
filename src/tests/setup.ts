import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { webcrypto } from 'node:crypto'

const g = globalThis as { crypto?: Crypto }
if (!g.crypto) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
} else {
  if (typeof g.crypto.getRandomValues !== 'function') {
    Object.defineProperty(g.crypto, 'getRandomValues', {
      value: webcrypto.getRandomValues.bind(webcrypto),
      configurable: true,
    })
  }
  if (typeof g.crypto.randomUUID !== 'function') {
    Object.defineProperty(g.crypto, 'randomUUID', {
      value: webcrypto.randomUUID.bind(webcrypto),
      configurable: true,
    })
  }
}

// Node has a BroadcastChannel that reaches other test files in the same process. Stores under
// test run without one; tests of syncing between windows pass their own channel.
Reflect.deleteProperty(globalThis, 'BroadcastChannel')

// Radix primitives (Select, Switch, Slider, DropdownMenu) use APIs jsdom lacks.
const elementProto = Element.prototype as unknown as Record<string, unknown>
elementProto.hasPointerCapture ??= () => false
elementProto.setPointerCapture ??= () => {}
elementProto.releasePointerCapture ??= () => {}
elementProto.scrollIntoView ??= () => {}
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}
