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
