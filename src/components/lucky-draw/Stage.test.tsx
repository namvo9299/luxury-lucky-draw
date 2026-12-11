import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MotionGlobalConfig } from 'motion/react'
import { useEventStore } from '@/store/eventStore'
import { makeParticipant } from '@/tests/fixtures'
import type { WinnerRecord } from '@/types'
import { useDrawUiStore } from './drawUiStore'
import { Stage } from './Stage'

// Swap the app singleton for a store on a fresh fake-indexeddb database with a seeded rng
// and a fixed clock (selectors and the Stage import the singleton).
vi.mock('@/store/eventStore', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/store/eventStore')>()
  const { createIdbStorage } = await import('@/services/storage/db')
  const { createSeededRng } = await import('@/tests/rng')
  const { T0: fixed } = await import('@/tests/fixtures')
  return {
    ...mod,
    useEventStore: mod.createEventStore(
      createIdbStorage(`test-${crypto.randomUUID()}`),
      createSeededRng(1),
      () => fixed,
    ),
  }
})

const store = () => useEventStore.getState()

async function seed(opts: { participants?: number; quantity?: number; eligibility?: 'allow-previous' | 'exclude-previous' } = {}) {
  const { participants = 8, quantity = 3, eligibility = 'allow-previous' } = opts
  await act(async () => {
    await store().hydrate()
    await store().resetApplication()
  })
  let prizeId = ''
  act(() => {
    store().importParticipants(Array.from({ length: participants }, (_, i) => makeParticipant(i + 1)))
    const r = store().addPrize({ name: 'Grand Prize', quantity, eligibility })
    if (!r.ok) throw new Error('addPrize failed')
    prizeId = r.value.prize.id
    store().setCurrentPrize(prizeId)
  })
  return prizeId
}

function stage() {
  return screen.getByRole('region', { name: 'Draw stage' })
}

/** Lets motion finish AnimatePresence exits (animations are skipped, but exits complete on a frame). */
async function settle() {
  await act(async () => {
    for (let i = 0; i < 4; i++) await new Promise<void>((resolve) => setImmediate(resolve))
    for (let i = 0; i < 4; i++) await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  })
}

function drawButton() {
  return screen.getByTestId('draw-button')
}

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true
})
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false
})

beforeEach(() => {
  useDrawUiStore.setState({ batchSize: 1, welcomeDismissed: false, animating: false })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Stage draw flow', () => {
  it('draws once on a double click and reveals exactly the record the store returned', async () => {
    await seed()
    const drawSpy = vi.spyOn(store(), 'draw')
    render(<Stage presentation={false} />)
    expect(stage()).toHaveAttribute('data-phase', 'idle')

    // Only setTimeout is faked: IndexedDB (setImmediate) keeps working.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    fireEvent.click(drawButton())
    fireEvent.click(drawButton())
    expect(drawSpy).toHaveBeenCalledTimes(1)
    expect(drawSpy).toHaveBeenCalledWith(expect.any(String), 1)
    // The committed result stays hidden until the spin lands on it.
    expect(stage()).toHaveAttribute('data-phase', 'idle')
    expect(screen.queryByTestId('winner-name')).not.toBeInTheDocument()

    const result = await act(async () => drawSpy.mock.results[0]?.value as unknown)
    const records = (result as { ok: true; records: WinnerRecord[] }).records
    expect(records).toHaveLength(1)
    expect(stage()).toHaveAttribute('data-phase', 'spinning')

    // Space is ignored while spinning.
    fireEvent.keyDown(window, { key: ' ' })
    fireEvent.click(drawButton())
    expect(drawSpy).toHaveBeenCalledTimes(1)

    act(() => vi.advanceTimersByTime(4500))
    expect(stage()).toHaveAttribute('data-phase', 'revealing')
    await settle()
    expect(screen.getByTestId('winner-name')).toHaveTextContent(records[0]!.snapshot.fullName)

    act(() => vi.advanceTimersByTime(1400))
    expect(stage()).toHaveAttribute('data-phase', 'confirmed')
    await settle()
    expect(screen.getByTestId('winner-name')).toHaveTextContent(records[0]!.snapshot.fullName)
    expect(within(stage()).getByText(`#${records[0]!.sequence}`)).toBeInTheDocument()
    // The stored winner is the revealed one.
    expect(store().data.winners.map((w) => w.id)).toEqual([records[0]!.id])
  })

  it('Space draws when idle, Enter skips to the batch summary', async () => {
    await seed({ quantity: 5 })
    useDrawUiStore.setState({ batchSize: 3 })
    const drawSpy = vi.spyOn(store(), 'draw')
    render(<Stage presentation={false} />)

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    fireEvent.keyDown(window, { key: ' ' })
    expect(drawSpy).toHaveBeenCalledWith(expect.any(String), 3)
    const result = (await act(async () => drawSpy.mock.results[0]?.value)) as { ok: true; records: WinnerRecord[] }
    expect(stage()).toHaveAttribute('data-phase', 'spinning')

    fireEvent.keyDown(window, { key: 'Enter' })
    expect(stage()).toHaveAttribute('data-phase', 'summary')
    await settle()
    const summary = screen.getByTestId('batch-summary')
    for (const r of result.records) expect(within(summary).getByText(r.snapshot.fullName)).toBeInTheDocument()
  })

  it('shows "no eligible participants" and disables Draw', async () => {
    await seed({ participants: 2, quantity: 5, eligibility: 'exclude-previous' })
    // Both participants already won another prize.
    act(() => {
      const other = store().addPrize({ name: 'Other', quantity: 2, eligibility: 'allow-previous' })
      if (!other.ok) throw new Error('addPrize failed')
    })
    const other = store().data.prizes.find((p) => p.name === 'Other')!
    const grand = store().data.currentPrizeId!
    await act(async () => {
      store().setCurrentPrize(other.id)
      await store().draw(other.id, 2)
      store().setCurrentPrize(grand)
    })
    render(<Stage presentation={false} />)
    expect(drawButton()).toBeDisabled()
    expect(screen.getByTestId('draw-block')).toHaveTextContent('No eligible participants remain')
  })

  it('shows "all winners drawn" when the prize is complete and restores the result without animation', async () => {
    const prizeId = await seed({ quantity: 1 })
    let record: WinnerRecord | undefined
    await act(async () => {
      const r = await store().draw(prizeId, 1)
      if (r.ok) record = r.records[0]
    })
    // Mount after the draw (a refresh): end state immediately, no spin.
    render(<Stage presentation />)
    expect(stage()).toHaveAttribute('data-phase', 'confirmed')
    expect(screen.getByTestId('winner-name')).toHaveTextContent(record!.snapshot.fullName)
    expect(screen.getByTestId('winner-confirmed')).toBeInTheDocument()
    expect(drawButton()).toBeDisabled()
    expect(screen.getByTestId('draw-block')).toHaveTextContent('All winners drawn for this prize')
  })

  it('offers drawing the available number when too few are eligible', async () => {
    await seed({ participants: 2, quantity: 5 })
    useDrawUiStore.setState({ batchSize: 4 })
    render(<Stage presentation={false} />)
    expect(drawButton()).toBeDisabled()
    const block = screen.getByTestId('draw-block')
    expect(block).toHaveTextContent('Only 2 eligible participants remain for 4 winners')
    fireEvent.click(within(block).getByRole('button', { name: 'Draw 2 instead' }))
    expect(useDrawUiStore.getState().batchSize).toBe(2)
    expect(drawButton()).toBeEnabled()
  })

  it('first Space dismisses the welcome view without drawing', async () => {
    await seed()
    act(() => {
      store().updateEventInfo({ name: 'Gala Night', showWelcome: true, welcomeMessage: 'Welcome, everyone' })
    })
    const drawSpy = vi.spyOn(store(), 'draw')
    render(<Stage presentation />)
    expect(screen.getByText('Welcome, everyone')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: ' ' })
    expect(drawSpy).not.toHaveBeenCalled()
    await settle()
    expect(screen.queryByText('Welcome, everyone')).not.toBeInTheDocument()
  })

  it('arrow keys switch between enabled prizes, M toggles sound', async () => {
    const first = await seed()
    let second = ''
    act(() => {
      const r = store().addPrize({ name: 'Second Prize', quantity: 2, eligibility: 'allow-previous' })
      if (r.ok) second = r.value.prize.id
    })
    render(<Stage presentation />)
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(store().data.currentPrizeId).toBe(second)
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(store().data.currentPrizeId).toBe(second)
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(store().data.currentPrizeId).toBe(first)

    const soundOn = store().data.prefs.soundOn
    fireEvent.keyDown(window, { key: 'm' })
    expect(store().data.prefs.soundOn).toBe(!soundOn)
  })
})

