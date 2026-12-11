import { resolveRoute } from '@/router'

describe('resolveRoute', () => {
  it('keeps known routes and maps unknown ones to the dashboard', () => {
    expect(resolveRoute('/prizes')).toBe('/prizes')
    expect(resolveRoute('/prizes/')).toBe('/prizes')
    expect(resolveRoute('/stage?x=1')).toBe('/stage')
    expect(resolveRoute('')).toBe('/')
    expect(resolveRoute('/nope')).toBe('/')
  })
})
