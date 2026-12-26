import type { Page } from '@playwright/test'
import { expect, loadDemo, stage, test } from './fixtures'

async function measure(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  const st = stage(page)
  await expect.poll(async () => (await st.boundingBox())?.width).toBeCloseTo(width, 0)
  const box = async (id: string) => (await page.getByTestId(id).boundingBox())!
  const all = async () => ({ stage: (await st.boundingBox())!, name: await box('winner-name'), draw: await box('draw-button'), remaining: await box('stage-remaining') })
  // The wheel and the name are fitted a few frames after the resize: measure once nothing moves any more.
  let last = await all()
  await expect(async () => {
    const previous = last
    await page.waitForTimeout(150)
    last = await all()
    expect(last).toEqual(previous)
  }).toPass({ timeout: 5000 })
  return last
}

test('the stage fills a 4K screen with the proportions of 1080p', async ({ page }) => {
  await loadDemo(page)
  await page.goto('/#/stage')
  await page.keyboard.press('Space')
  await expect(stage(page)).toHaveAttribute('data-phase', /spinning|revealing/)
  await page.keyboard.press('Enter')
  await expect(stage(page)).toHaveAttribute('data-phase', 'confirmed')
  await page.reload() // end state without animation
  await expect(page.getByTestId('winner-name')).toBeVisible()

  const hd = await measure(page, 1920, 1080)
  const uhd = await measure(page, 3840, 2160)
  for (const part of ['stage', 'name', 'draw', 'remaining'] as const) {
    for (const side of ['x', 'y', 'width', 'height'] as const) {
      expect(Math.abs(uhd[part][side] - 2 * hd[part][side]), `${part} ${side}`).toBeLessThanOrEqual(4)
    }
  }
})
