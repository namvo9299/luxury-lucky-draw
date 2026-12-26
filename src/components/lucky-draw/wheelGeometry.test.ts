import { rouletteSteps } from './rouletteReel'
import {
  easeInOutQuad,
  easeOutCubic,
  fitHubName,
  fitLabel,
  fitText,
  HUB_LINE_HEIGHT,
  hubFontSize,
  isSlotVisible,
  LANDING_LEAD,
  SLOT_POOL_SIZE,
  slotAngle,
  SlotNames,
  slotWindow,
  spinProgress,
  spinRate,
  spinTarget,
  splitLabel,
  wheelLayout,
} from './wheelGeometry'

const measure = (text: string) => text.length * 0.56
const pool = (n: number) => Array.from({ length: n }, (_, i) => `Người ${i}`)
const BOXES = [
  [330, 300],
  [360, 420],
  [390, 640],
  [600, 500],
  [800, 230],
  [1000, 480],
  [1700, 760],
] as const

describe('slots', () => {
  it('covers every visible slot with a fixed number of elements', () => {
    for (let pos = 0; pos < 3; pos += 0.013) {
      const { first, last } = slotWindow(pos)
      expect(last - first + 1).toBe(SLOT_POOL_SIZE)
      expect(isSlotVisible(first - 1, pos)).toBe(false)
      expect(isSlotVisible(last + 1, pos)).toBe(false)
    }
  })

  it('lands on the centre of a slot that is still out of sight', () => {
    for (const pos of [0, 0.01, 7.5, 1234.999]) {
      for (const ms of [1, 600, 2000, 4500]) {
        const target = spinTarget(pos, rouletteSteps(ms))
        expect(Number.isInteger(target)).toBe(true)
        expect(target - pos).toBeGreaterThanOrEqual(LANDING_LEAD)
        expect(isSlotVisible(target, pos)).toBe(false)
        expect(slotWindow(pos).last).toBeLessThan(target)
        expect(slotAngle(target, pos + easeOutCubic(1) * (target - pos))).toBeCloseTo(0, 9)
      }
    }
  })

  it('turns at the same speed for any spin time and always brakes over the last seconds', () => {
    for (const ms of [2000, 4500, 6000, 10_000, 30_000]) {
      const steps = rouletteSteps(ms)
      expect(spinProgress(0, ms)).toBe(0)
      expect(spinProgress(1, ms)).toBeCloseTo(1, 12)
      expect(Math.abs(spinRate(steps, 0, ms) - 25.5)).toBeLessThan(1)
      let last = 0
      for (let i = 1; i <= 200; i++) {
        const next = spinProgress(i / 200, ms)
        expect(next).toBeGreaterThan(last)
        last = next
      }
    }
    // Up to 6 s it is the ease-out alone; a long spin still moves several names 3 s before the end.
    expect(spinProgress(0.4, 4500)).toBeCloseTo(easeOutCubic(0.4), 12)
    expect((1 - spinProgress(0.9, 30_000)) * rouletteSteps(30_000)).toBeGreaterThan(5)
  })

  it('reports the true derivative of the spin, down to 0', () => {
    for (const ms of [2000, 4500, 12_000, 30_000]) {
      const at = (u: number) => spinProgress(u, ms) * 38
      for (const u of [0.1, 0.5, 0.9]) {
        const numeric = (at(u + 1e-5) - at(u - 1e-5)) / (2e-5 * (ms / 1000))
        expect(spinRate(38, u, ms)).toBeCloseTo(numeric, 3)
      }
    }
    expect(spinRate(38, 1, 4500)).toBe(0)
    expect(easeInOutQuad(0)).toBe(0)
    expect(easeInOutQuad(1)).toBe(1)
  })
})

describe('SlotNames', () => {
  /** Runs a spin and checks that a visible slot never changes its name. */
  function spin(names: SlotNames, from: number, winner: string, ms = 4500) {
    const target = spinTarget(from, rouletteSteps(ms))
    names.update(from)
    const seen = new Map<number, string>()
    const check = (pos: number) => {
      const { first, last } = slotWindow(pos)
      for (let k = first; k <= last; k++) {
        if (!isSlotVisible(k, pos)) continue
        const name = names.nameAt(k)
        if (seen.has(k)) expect(name).toBe(seen.get(k))
        seen.set(k, name)
      }
    }
    check(from)
    names.land({ slot: target, name: winner })
    for (let f = 0; f <= 270; f++) {
      const pos = f === 270 ? target : from + easeOutCubic(f / 270) * (target - from)
      names.update(pos)
      check(pos)
    }
    return target
  }

  it.each([0, 1, 2, 3, 60, 10000])('lands on the winner without renaming a visible slot (pool of %i)', (n) => {
    const list = pool(n)
    const names = new SlotNames()
    names.setPool(list)
    let pos = 0
    for (const winner of [list[0] ?? 'Người trúng', list[n - 1] ?? 'Người khác']) {
      pos = spin(names, pos, winner)
      expect(names.nameAt(pos)).toBe(winner)
      if (n >= 2) {
        expect(names.nameAt(pos - 1)).not.toBe(winner)
        expect(names.nameAt(pos + 1)).not.toBe(winner)
      }
    }
  })

  it('shows no name twice when the pool is large enough', () => {
    const names = new SlotNames()
    names.setPool(pool(60))
    const target = spin(names, 0.4, 'Người 45')
    const { first, last } = slotWindow(target)
    const shown = Array.from({ length: last - first + 1 }, (_, i) => names.nameAt(first + i))
    expect(new Set(shown).size).toBe(shown.length)
  })

  it('keeps shown names when the pool changes and fills blanks', () => {
    const names = new SlotNames()
    names.update(0)
    expect(names.nameAt(0)).toBe('')
    names.setPool(['A', 'B'])
    names.update(0)
    const before = names.nameAt(0)
    expect(before).not.toBe('')
    names.setPool(['C', 'D'])
    names.update(0.2)
    expect(names.nameAt(0)).toBe(before)
    names.update(20)
    expect(['C', 'D']).toContain(names.nameAt(20))
  })
})

describe('wheelLayout', () => {
  it.each(BOXES)('fits a %i × %i box', (w, h) => {
    const l = wheelLayout(w, h)
    // Pointer, its outline and the pop stay inside the top edge.
    expect(l.pointerTip + l.pointerHeight + l.pop).toBeLessThanOrEqual(l.centerY)
    expect(l.radius).toBeLessThanOrEqual(0.8 * w)
    expect(l.fontSize1).toBeGreaterThanOrEqual(12)
    expect(l.fontSize2).toBeGreaterThanOrEqual(12)
    // Both lines inside the band.
    expect(l.baseline1 + l.fontSize1 * 0.8).toBeLessThan(l.bandOuter)
    expect(l.baseline2 - l.fontSize2 * 0.25).toBeGreaterThan(l.bandInner)
    // Hub corners inside the disc and the box.
    expect(l.hub.width).toBeLessThan(w)
    expect(Math.hypot(l.hub.width / 2, l.hub.bottom + l.hub.height - (h - l.centerY))).toBeLessThanOrEqual(l.bandInner)
    expect(l.hub.height).toBeGreaterThan(80)
  })

  it('crops the sides in portrait and shows the full half in landscape', () => {
    expect(2 * wheelLayout(360, 420).radius).toBeGreaterThan(360)
    expect(2 * wheelLayout(1000, 480).radius).toBeLessThanOrEqual(1000)
    expect(2 * wheelLayout(900, 900 / 1.7).radius).toBeLessThanOrEqual(900)
  })

  it.each([
    [360, 590],
    [390, 590],
    [768, 800],
    [360, 470],
    [320, 900],
  ])('lifts the wheel in a tall %i × %i box and keeps the band out of sight below the centre', (w, h) => {
    const l = wheelLayout(w, h)
    const low = wheelLayout(w, h, Infinity)
    const lift = h - l.centerY
    expect(low.centerY).toBe(h)
    expect(lift).toBeGreaterThan(0)
    // Most of the unused height, or as far as the cap allows.
    expect(lift).toBeLessThanOrEqual(low.above * 0.65)
    // At the bottom edge, and so everywhere below the centre, the plain hub is as wide as the box.
    expect(Math.sqrt(l.bandInner ** 2 - lift ** 2)).toBeGreaterThan(w / 2)
    // Same wheel, higher; the hub gets all of the height.
    expect(l.radius).toBe(low.radius)
    expect(l.above).toBeCloseTo(low.above - lift, 5)
    expect(l.hub.height).toBeCloseTo(low.hub.height + lift, 5)
    expect(l.hub.bottom).toBe(low.hub.bottom)
  })

  it('is capped where the band would curve back into sight', () => {
    const lift = (h: number) => h - wheelLayout(360, h).centerY
    expect(lift(900)).toBeCloseTo(lift(1200), 5)
  })

  it('leaves the requested height free above the wheel', () => {
    expect(wheelLayout(360, 590, 170).above).toBeCloseTo(170, 5)
    expect(wheelLayout(360, 470, 170).centerY).toBe(470)
  })

  it.each([
    [800, 230],
    [1000, 480],
    [1700, 760],
    [844, 282],
    [900, 780],
  ])('does not lift in a landscape %i × %i box', (w, h) => {
    const l = wheelLayout(w, h)
    expect(l.centerY).toBe(h)
    expect(l).toEqual(wheelLayout(w, h, Infinity))
  })

  it('moves without a jump while the box is resized', () => {
    for (const w of [360, 768]) {
      let before = wheelLayout(w, w / 2).centerY - w / 2
      for (let h = w / 2; h < 2.5 * w; h += 0.25) {
        const offset = wheelLayout(w, h).centerY - h
        expect(Math.abs(offset - before)).toBeLessThan(w * 0.02)
        before = offset
      }
    }
  })

  it('stays valid for an unmeasured box', () => {
    for (const v of Object.values(wheelLayout(0, 0)).filter((x) => typeof x === 'number')) expect(Number.isFinite(v)).toBe(true)
  })
})

describe('labels', () => {
  it('puts the last two words on line 2', () => {
    expect(splitLabel('Nguyễn Hoàng Phương Thảo')).toEqual(['Nguyễn Hoàng', 'Phương Thảo'])
    expect(splitLabel('  Công Tằng Tôn Nữ Thị  Bích Ngọc ')).toEqual(['Công Tằng Tôn Nữ Thị', 'Bích Ngọc'])
    expect(splitLabel('Lý An')).toEqual(['', 'Lý An'])
    expect(splitLabel('An')).toEqual(['', 'An'])
    expect(splitLabel('')).toEqual(['', ''])
  })

  it('shrinks first, then shortens', () => {
    expect(fitText('Ngọc', 100, 20, 12, measure)).toEqual({ text: 'Ngọc', fontSize: 20 })
    const shrunk = fitText('Phương Thảo', 100, 20, 12, measure)
    expect(shrunk.text).toBe('Phương Thảo')
    expect(shrunk.fontSize).toBeLessThan(20)
    const cut = fitText('Wolfeschlegelsteinhausen', 100, 20, 12, measure)
    expect(cut.text).toMatch(/^Wolfe.*…$/)
    expect(measure(cut.text) * cut.fontSize).toBeLessThanOrEqual(100)
  })

  it.each(BOXES)('never overflows a segment in a %i × %i box', (w, h) => {
    const l = wheelLayout(w, h)
    for (const name of ['Công Tằng Tôn Nữ Thị Bích Ngọc', 'Trịnh Công Phượng', 'Nguyễnvănquangtrườngdàilắmluôn', 'x'.repeat(200), 'A', '']) {
      const { line1, line2 } = fitLabel(name, l, measure, measure)
      expect(measure(line1.text) * line1.fontSize).toBeLessThanOrEqual(l.labelWidth1)
      expect(measure(line2.text) * line2.fontSize).toBeLessThanOrEqual(line1.text ? l.labelWidth2 : l.labelWidthSingle)
      expect(Math.min(line1.fontSize, line2.fontSize)).toBeGreaterThanOrEqual(12)
    }
  })

  it('keeps the given name whole when two words are too wide', () => {
    const { line1, line2 } = fitLabel('Đặng Quỳnh Nghiêngggg', { ...wheelLayout(800, 230), labelWidth2: 100 }, measure, measure)
    expect([line1.text, line2.text]).toEqual(['Đặng Quỳnh', 'Nghiêngggg'])
  })
})

describe('hub name', () => {
  const area = { width: 300, height: 140 }

  it('fits at most two lines into the area', () => {
    const names = ['Lý An', 'Nguyễn Hoàng Phương Thảo', 'Công Tằng Tôn Nữ Thị Bích Ngọc', 'y'.repeat(120), 'An']
    const common = hubFontSize(names, area, measure)
    for (const name of [...names, '']) {
      const fit = fitHubName(name, area, common, measure)
      expect(fit.lines.length).toBeLessThanOrEqual(2)
      expect(fit.lines.length * fit.fontSize * HUB_LINE_HEIGHT).toBeLessThanOrEqual(area.height)
      for (const line of fit.lines) expect(measure(line) * fit.fontSize).toBeLessThanOrEqual(area.width + 1e-6)
    }
  })

  it('balances long names over two lines and keeps every word', () => {
    const fit = fitHubName('Công Tằng Tôn Nữ Thị Bích Ngọc', area, 60, measure)
    expect(fit.lines).toEqual(['Công Tằng Tôn', 'Nữ Thị Bích Ngọc'])
  })
})
