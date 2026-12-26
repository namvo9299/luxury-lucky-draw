import { fitHeadline, idleLayout, revealLayout } from './hubLayout'

const measure = (text: string) => text.length * 0.56
const LONG = 'Công Tằng Tôn Nữ Thị Bích Ngọc'

describe('fitHeadline', () => {
  it('uses the larger of one or two lines, never more, and stays inside the area', () => {
    for (const area of [
      { width: 146, height: 36 },
      { width: 348, height: 110 },
      { width: 905, height: 320 },
    ]) {
      for (const name of ['Lý An', 'Nguyễn Văn An', LONG]) {
        const { lines, fontSize } = fitHeadline(name, area, 1000, measure)
        expect(lines.length).toBeLessThanOrEqual(2)
        expect(lines.join(' ')).toBe(name)
        expect(Math.max(...lines.map(measure)) * fontSize!).toBeLessThanOrEqual(area.width)
        expect(lines.length * 1.16 * fontSize!).toBeLessThanOrEqual(area.height + 0.01)
      }
    }
    expect(fitHeadline(LONG, { width: 348, height: 110 }, 1000, measure).lines).toHaveLength(2)
    expect(fitHeadline('Lý An', { width: 905, height: 320 }, 150, measure)).toEqual({ lines: ['Lý An'], fontSize: 150 })
  })

  it('leaves the size to the stylesheet until the hub is measured', () => {
    expect(fitHeadline(LONG, { width: 0, height: 0 }, 0, measure).fontSize).toBeUndefined()
  })
})

describe('hub layouts', () => {
  it('a reveal always has room for the name, with readable text around it', () => {
    for (const [width, height] of [
      [155, 76],
      [202, 96],
      [348, 162],
      [905, 436],
    ] as const) {
      const l = revealLayout({ width, height }, { meta: 'NV-1 · Finance', progress: true })
      expect(Math.min(l.metaSize, l.statusSize, l.progressSize)).toBeGreaterThanOrEqual(12)
      expect(l.headline.height).toBeGreaterThan(24)
    }
  })

  it('a low idle hub drops the hint, then the image, then the value', () => {
    const shown = (height: number) => {
      const { hint, image, value } = idleLayout({ width: 300, height }, { image: true, value: 'iPhone' })
      return { hint, image, value }
    }
    expect(shown(300)).toEqual({ hint: true, image: true, value: true })
    expect(shown(160)).toEqual({ hint: true, image: false, value: true })
    expect(shown(90)).toEqual({ hint: false, image: false, value: true })
    expect(shown(60)).toEqual({ hint: false, image: false, value: false })
  })
})
