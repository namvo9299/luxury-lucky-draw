import { TOAST_DURATION_MS, toast, useToastStore } from './toastStore'

describe('toastStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useToastStore.setState({ toasts: [] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('auto-dismisses regular toasts', () => {
    toast.error('boom')
    expect(useToastStore.getState().toasts).toHaveLength(1)
    vi.advanceTimersByTime(TOAST_DURATION_MS)
    expect(useToastStore.getState().toasts).toHaveLength(0)
  })

  it('keeps persistent toasts until dismissed', () => {
    const id = toast.error('save failed', { persistent: true })
    vi.advanceTimersByTime(TOAST_DURATION_MS * 10)
    expect(useToastStore.getState().toasts).toEqual([{ id, tone: 'error', message: 'save failed', persistent: true }])
    toast.dismiss(id)
    expect(useToastStore.getState().toasts).toHaveLength(0)
  })
})
