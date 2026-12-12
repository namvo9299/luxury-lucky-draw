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

  it('drops regular toasts before persistent ones when there are too many', () => {
    toast.error('not saved', { persistent: true })
    for (let i = 1; i <= 7; i++) toast.info(`info ${i}`)
    expect(useToastStore.getState().toasts.map((t) => t.message)).toEqual(['not saved', 'info 4', 'info 5', 'info 6', 'info 7'])
  })
})
