import { StrictMode } from 'react'
import { render } from '@testing-library/react'
import { HalfWheel, type HalfWheelProps } from './HalfWheel'
import { SLOT_POOL_SIZE } from './wheelGeometry'

const NAMES = Array.from({ length: 60 }, (_, i) => `Người ${i}`)
const FRAME = 1000 / 60

/** requestAnimationFrame driven by hand together with performance.now(). */
let now = 0
let nextId = 1
let queue = new Map<number, FrameRequestCallback>()

function advance(ms: number, onFrame?: () => void) {
  const end = now + ms
  while (now < end) {
    now = Math.min(end, now + FRAME)
    const callbacks = [...queue.values()]
    queue = new Map()
    for (const cb of callbacks) cb(now)
    onFrame?.()
  }
}

beforeEach(() => {
  now = 1000
  queue = new Map()
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    queue.set(nextId, cb)
    return nextId++
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => queue.delete(id))
  vi.spyOn(performance, 'now').mockImplementation(() => now)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function setup(initial: Partial<HalfWheelProps>) {
  let props: HalfWheelProps = { mode: 'idle', names: NAMES, spinKey: 0, durationMs: 2000, ...initial }
  const ui = () => (
    <StrictMode>
      <HalfWheel {...props}>
        <p>hub content</p>
      </HalfWheel>
    </StrictMode>
  )
  const view = render(ui())
  const slots = () =>
    [...view.container.querySelectorAll<HTMLElement>('[data-part="slot"]')]
      .map((el) => ({ el, angle: parseFloat(/rotate\((.+)deg\)/.exec(el.style.transform)?.[1] ?? 'NaN'), name: el.dataset.name ?? '' }))
      .sort((a, b) => Math.abs(a.angle) - Math.abs(b.angle))
  const pointer = () => slots()[0] as ReturnType<typeof slots>[number]
  return {
    ...view,
    slots,
    pointer,
    hubName: () => view.container.querySelector('[data-part="hub-name"]')?.textContent,
    winner: () => view.container.querySelector<HTMLElement>('[data-winner]')?.dataset.name,
    set: (next: Partial<HalfWheelProps>) => {
      props = { ...props, ...next }
      view.rerender(ui())
    },
    /** Degrees the wheel turned between two frames; fails when a visible slot was renamed. */
    watch: () => {
      let before = slots()
      const turns: number[] = []
      return {
        turns,
        check: () => {
          const after = slots()
          for (const s of after) {
            const old = before.find((b) => b.el === s.el)
            if (!old) continue
            const turn = old.angle - s.angle
            // Recycled elements jump by a whole pool.
            if (turn < -SLOT_POOL_SIZE) continue
            if (Math.abs(old.angle) < 103 && Math.abs(s.angle) < 103) expect(s.name).toBe(old.name)
            turns.push(turn)
          }
          before = after
        },
      }
    },
  }
}

describe('HalfWheel', () => {
  it('drifts slowly while idle, pauses in a hidden tab and never reports a rate', () => {
    const onRate = vi.fn()
    const w = setup({ onRate })
    expect(w.slots()).toHaveLength(SLOT_POOL_SIZE)
    expect(w.getByText('hub content')).toBeInTheDocument()
    expect(w.pointer().angle).toBeCloseTo(0)
    advance(1000)
    expect(w.pointer().angle).toBeCloseTo(-0.25 * 26, 0)

    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(queue.size).toBe(0)
    const { angle } = w.pointer()
    now += 60_000
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    advance(FRAME)
    expect(Math.abs(w.pointer().angle - angle)).toBeLessThan(1)
    expect(onRate).not.toHaveBeenCalled()
  })

  it('spins from the drift position onto the winner and hands over without a jump', () => {
    const onRate = vi.fn()
    const w = setup({ onRate })
    advance(700)
    const start = w.pointer().angle
    w.set({ mode: 'spinning', winnerName: 'Trúng Thưởng', spinKey: 1 })
    expect(w.pointer().angle).toBeCloseTo(start, 2)
    expect(w.queryByText('hub content')).not.toBeInTheDocument()
    expect(w.container.querySelector('[aria-busy="true"][aria-live="polite"] .sr-only')).toHaveTextContent(/\S/)

    const watch = w.watch()
    advance(1000, () => {
      watch.check()
      expect(w.hubName()?.replace(/\s/g, '')).toBe(w.pointer().name.replace(/\s/g, ''))
    })
    advance(980, watch.check)
    expect(Math.min(...watch.turns)).toBeGreaterThanOrEqual(-0.01)
    const rates = onRate.mock.calls.map(([r]) => r as number)
    expect(rates[0]).toBeGreaterThan(20)
    for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeLessThanOrEqual(rates[i - 1] as number)

    // The parent's timer fires before the last frame.
    w.set({ mode: 'landed' })
    expect(onRate).toHaveBeenLastCalledWith(0)
    advance(200, watch.check)
    expect(Math.min(...watch.turns)).toBeGreaterThanOrEqual(-0.01)
    expect(w.pointer()).toMatchObject({ angle: 0, name: 'Trúng Thưởng' })
    expect(w.winner()).toBe('Trúng Thưởng')
    expect(w.getByText('hub content')).toBeInTheDocument()
    expect(w.container.querySelector('[aria-busy="true"]')).toBeNull()
    expect(queue.size).toBe(0)
  })

  it('stands exactly on the winner with rate 0 when the last frame comes first', () => {
    const onRate = vi.fn()
    const w = setup({ mode: 'spinning', winnerName: 'W', spinKey: 1, onRate })
    advance(2100)
    expect(w.pointer()).toMatchObject({ angle: 0, name: 'W' })
    expect(w.hubName()).toBe('W')
    expect(onRate).toHaveBeenLastCalledWith(0)
    expect(queue.size).toBe(0)
    w.set({ mode: 'landed' })
    expect(w.winner()).toBe('W')
    expect(queue.size).toBe(0)
  })

  it.each([
    ['the same winner', 'W'],
    ['the last winner of a batch', 'Last'],
  ])('runs out quickly when skipped mid-spin to %s', (_, winner) => {
    const onRate = vi.fn()
    const w = setup({ mode: 'spinning', winnerName: 'W', spinKey: 1, durationMs: 4500, onRate })
    for (const ms of [50, 1500, 2600]) {
      w.set({ mode: 'spinning', winnerName: 'W', spinKey: ms })
      advance(ms)
      const watch = w.watch()
      w.set({ mode: 'landed', winnerName: winner })
      expect(onRate).toHaveBeenLastCalledWith(0)
      const calls = onRate.mock.calls.length
      advance(500, watch.check)
      expect(Math.min(...watch.turns)).toBeGreaterThanOrEqual(-0.01)
      expect(w.pointer()).toMatchObject({ angle: 0, name: winner })
      expect(w.winner()).toBe(winner)
      expect(onRate).toHaveBeenCalledTimes(calls)
    }
  })

  it('mounts landed without any motion', () => {
    const w = setup({ mode: 'landed', winnerName: 'W' })
    expect(w.pointer()).toMatchObject({ angle: 0, name: 'W' })
    expect(w.winner()).toBe('W')
    expect(w.slots().filter((s) => s.name === 'W')).toHaveLength(1)
    expect(queue.size).toBe(0)
  })

  it('glides on to the next winner of a batch, then drifts on from there', () => {
    const onRate = vi.fn()
    const w = setup({ mode: 'landed', winnerName: 'First', onRate })
    const watch = w.watch()
    w.set({ winnerName: 'Second' })
    expect(w.pointer()).toMatchObject({ angle: 0, name: 'First' })
    expect(w.winner()).toBeUndefined()
    advance(620, watch.check)
    expect(w.pointer()).toMatchObject({ angle: 0, name: 'Second' })
    expect(w.winner()).toBe('Second')
    w.set({ mode: 'idle', winnerName: undefined })
    expect(w.pointer()).toMatchObject({ angle: 0, name: 'Second' })
    expect(w.winner()).toBeUndefined()
    advance(500, watch.check)
    expect(w.pointer().angle).toBeLessThan(0)
    expect(Math.min(...watch.turns)).toBeGreaterThanOrEqual(-0.01)
    expect(onRate).not.toHaveBeenCalled()
  })

  it('never turns with reduced motion', () => {
    const onRate = vi.fn()
    const w = setup({ reducedMotion: true, onRate })
    const angles = () => w.slots().map((s) => s.angle).sort((a, b) => a - b)
    const still = angles()
    for (const step of [
      {},
      { mode: 'spinning', winnerName: 'W', spinKey: 1 },
      { mode: 'landed' },
      { winnerName: 'Next' },
      { mode: 'idle', winnerName: undefined },
    ] as const) {
      w.set(step)
      expect(queue.size).toBe(0)
      expect(angles()).toEqual(still)
      if ('winnerName' in step && step.winnerName === 'Next') expect(w.winner()).toBe('Next')
    }
    expect(onRate).not.toHaveBeenCalled()
  })

  it('shows plain segments when there are no names, but keeps them around a winner', () => {
    const w = setup({ names: [] })
    const empty = () => w.slots().filter((s) => s.el.hasAttribute('data-empty')).length
    expect(empty()).toBe(SLOT_POOL_SIZE)
    w.set({ names: NAMES })
    advance(100)
    expect(empty()).toBe(0)
    // The next prize has nobody left: the old names go.
    w.set({ names: [] })
    advance(100)
    expect(empty()).toBe(SLOT_POOL_SIZE)

    w.set({ names: NAMES, mode: 'spinning', winnerName: 'Người 7', spinKey: 1 })
    advance(2100)
    w.set({ mode: 'landed', names: [] })
    advance(600)
    expect(w.winner()).toBe('Người 7')
    expect(empty()).toBe(0)
  })

  it('stops the frames and the sound when unmounted mid-spin', () => {
    const onRate = vi.fn()
    const w = setup({ mode: 'spinning', winnerName: 'W', spinKey: 1, onRate })
    advance(300)
    w.unmount()
    expect(onRate).toHaveBeenLastCalledWith(0)
    expect(queue.size).toBe(0)
  })

  it.each([0, 1, 2])('works with %i names', (n) => {
    const w = setup({ names: NAMES.slice(0, n) })
    w.set({ mode: 'spinning', winnerName: 'Người 0', spinKey: 1 })
    advance(2100)
    w.set({ mode: 'landed' })
    expect(w.pointer()).toMatchObject({ angle: 0, name: 'Người 0' })
  })
})
