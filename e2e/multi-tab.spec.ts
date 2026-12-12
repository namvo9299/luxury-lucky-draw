// Two windows of the same browser (operator + projector) on one database.
import type { Page } from '@playwright/test'
import { drawAndSkip, drawButton, expect, goTo, loadDemo, nav, selectPrize, stage, test, winnerRows } from './fixtures'

/** Demo event loaded and saved by window A, which is left on the Lucky Draw page at the Grand Prize. */
async function prepare(a: Page): Promise<void> {
  await loadDemo(a)
  await goTo(a, 'Lucky Draw')
  await selectPrize(a, 'Grand Prize')
}

async function openWindow(a: Page, hash: string): Promise<Page> {
  const b = await a.context().newPage()
  await b.goto(`/#${hash}`)
  return b
}

async function clickVietnamese(page: Page): Promise<void> {
  await page.getByRole('group', { name: 'Language' }).getByRole('button', { name: 'vi' }).click()
}

test('a window that missed a draw cannot erase the winner', async ({ page: a }) => {
  await prepare(a)
  const b = await a.context().newPage()
  // This window gets neither the message of the other one nor the check on focus.
  await b.addInitScript(() => {
    Reflect.deleteProperty(window, 'BroadcastChannel')
    window.addEventListener('focus', (e) => e.stopImmediatePropagation(), true)
    document.addEventListener('visibilitychange', (e) => e.stopImmediatePropagation(), true)
  })
  await b.goto('/#/prizes')
  await expect(b.getByText('5 prizes · 38 winner slots')).toBeVisible()

  await drawAndSkip(a, 'confirmed')
  const winner = (await stage(a).getByTestId('winner-name').textContent())?.trim() ?? ''
  expect(winner).not.toBe('')

  // B still has the state without the winner, and changes the language (undone within 150 ms).
  await clickVietnamese(b)
  await expect(b.getByRole('alert')).toContainText('The event was changed in another window.')
  await expect(b.locator('html')).toHaveAttribute('lang', 'en')
  await goTo(b, 'Winners')
  await expect(winnerRows(b)).toHaveCount(1)
  await expect(winnerRows(b).first()).toContainText(winner)

  await a.reload()
  await expect(stage(a)).toHaveAttribute('data-phase', 'confirmed')
  await expect(stage(a).getByTestId('winner-name')).toHaveText(winner)

  // Repeating the change works and keeps the winner. A gets no message either: it follows on focus.
  await clickVietnamese(b)
  await expect(b.locator('html')).toHaveAttribute('lang', 'vi')
  await expect(async () => {
    await a.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(a.locator('html')).toHaveAttribute('lang', 'vi', { timeout: 200 })
  }).toPass()
  await a.reload()
  await expect(a.locator('html')).toHaveAttribute('lang', 'vi')
  await expect(stageOf(a)).toHaveAttribute('data-phase', 'confirmed')
  await expect(stageOf(a).getByTestId('winner-name')).toHaveText(winner)
})

/** The stage whatever the language. */
function stageOf(page: Page) {
  return page.locator('section[data-phase]')
}

test('a winner drawn in one window appears in the others without reload or animation', async ({ page: a }) => {
  await prepare(a)
  const b = await openWindow(a, '/winners')
  await expect(b.getByText('No winners yet')).toBeVisible()
  const projector = await openWindow(a, '/stage')
  await expect(stage(projector)).toHaveAttribute('data-phase', 'idle')
  await projector.evaluate(() => {
    const phases: string[] = []
    Object.assign(window, { __phases: phases })
    const el = document.querySelector('[data-phase]')!
    new MutationObserver(() => phases.push(el.getAttribute('data-phase') ?? '')).observe(el, { attributeFilter: ['data-phase'] })
  })

  await drawButton(a).click()
  // The other windows show the stored result while A is still revealing it.
  await expect(winnerRows(b)).toHaveCount(1)
  await expect(b.getByText('1 winner · 1 batch')).toBeVisible()
  await expect(stage(projector)).toHaveAttribute('data-phase', 'confirmed')
  await expect(stage(a)).toHaveAttribute('data-phase', /spinning|revealing/)

  // A change from the other window does not disturb the running reveal.
  await goTo(b, 'Lucky Draw')
  await selectPrize(b, 'First Prize')
  await expect(projector.getByTestId('stage-prize')).toHaveText('First Prize')
  await expect(stage(a)).toHaveAttribute('data-phase', /spinning|revealing/)
  await expect(a.getByTestId('stage-prize')).toHaveText('Grand Prize')

  await selectPrize(b, 'Grand Prize')
  await a.keyboard.press('Enter')
  await expect(stage(a)).toHaveAttribute('data-phase', 'confirmed')
  const winner = (await stage(a).getByTestId('winner-name').textContent())?.trim() ?? ''
  await expect(stage(projector).getByTestId('winner-name')).toHaveText(winner)
  await expect(stage(projector)).toHaveAttribute('data-phase', 'confirmed')
  const phases = await projector.evaluate(() => (window as unknown as { __phases: string[] }).__phases)
  expect(phases).toContain('confirmed')
  expect(phases).not.toContain('spinning')
  expect(phases).not.toContain('revealing')

  // Undo in B empties the stage everywhere; nobody saw a conflict.
  await nav(b, 'Winners').click()
  await b.getByRole('button', { name: 'Admin' }).click()
  await b.getByRole('menuitem', { name: 'Undo last draw' }).click()
  await b.getByRole('button', { name: 'Undo draw' }).click()
  await expect(stage(a)).toHaveAttribute('data-phase', 'idle')
  await expect(stage(projector)).toHaveAttribute('data-phase', 'idle')
  for (const p of [a, b, projector]) await expect(p.getByText('changed in another window')).toHaveCount(0)
})

test('drawing the same single prize from two windows at once records one winner', async ({ page: a }) => {
  await prepare(a)
  const b = await openWindow(a, '/draw')
  await expect(stage(b)).toHaveAttribute('data-phase', 'idle')
  await expect(b.getByTestId('stage-prize')).toHaveText('Grand Prize')
  // dispatchEvent does not wait for the button to stay enabled: the other draw may win first.
  await Promise.all([drawButton(a).dispatchEvent('click'), drawButton(b).dispatchEvent('click')])
  await expect(a.getByTestId('stage-remaining')).toHaveText('0 of 1 remaining')
  await expect(b.getByTestId('stage-remaining')).toHaveText('0 of 1 remaining')
  await goTo(a, 'Winners')
  await expect(winnerRows(a)).toHaveCount(1)
  await a.reload()
  await expect(winnerRows(a)).toHaveCount(1)
})
