import { workbookFromRows } from '@/tests/excel'
import { downloadWorkbook } from './download'

describe('downloadWorkbook', () => {
  const original = { createObjectURL: URL.createObjectURL, revokeObjectURL: URL.revokeObjectURL }
  afterEach(() => {
    Object.assign(URL, original)
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('clicks a temporary anchor with the file name and revokes the URL', () => {
    vi.useFakeTimers()
    const create = vi.fn(() => 'blob:test')
    const revoke = vi.fn()
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('event_winners_20261212-1030.xlsx')
      expect(this.href).toBe('blob:test')
    })

    downloadWorkbook(workbookFromRows({ S: [['a']] }), 'event_winners_20261212-1030.xlsx')

    expect(click).toHaveBeenCalledTimes(1)
    const blob = (create.mock.calls[0] as unknown as [Blob])[0]
    expect(blob.type).toContain('spreadsheetml')
    expect(document.querySelector('a[download]')).toBeNull()
    vi.runAllTimers()
    expect(revoke).toHaveBeenCalledWith('blob:test')
  })
})
