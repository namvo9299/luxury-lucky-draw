import { stageScale } from './useStageScale'

describe('stageScale', () => {
  it.each([
    [1366, 768, 1],
    [1920, 1080, 1],
    [2560, 1080, 1], // ultrawide: limited by the height
    [2560, 1440, 4 / 3],
    [3840, 2160, 2],
    [2160, 3840, 1.125], // portrait: limited by the width
  ])('%i×%i → %d', (w, h, expected) => {
    expect(stageScale(w, h)).toBeCloseTo(expected)
  })
})
