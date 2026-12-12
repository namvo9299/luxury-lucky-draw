import { drawAndSkip, drawButton, expect, goTo, loadDemo, selectPrize, stage, test, winnerRows } from './fixtures'

declare global {
  interface Window {
    __stagePhases?: string[]
  }
}

test('a confirmed draw survives a reload without re-animating, and undo restores the prize', async ({ page }) => {
  await loadDemo(page)
  await goTo(page, 'Lucky Draw')
  await selectPrize(page, 'Grand Prize')
  await drawAndSkip(page, 'confirmed')
  const winnerName = (await stage(page).getByTestId('winner-name').textContent())?.trim() ?? ''
  expect(winnerName).not.toBe('')

  // Record every stage phase the reloaded page goes through.
  await page.addInitScript(() => {
    window.__stagePhases = []
    const record = () => {
      for (const el of document.querySelectorAll('[data-phase]')) {
        const phase = el.getAttribute('data-phase') ?? ''
        const list = window.__stagePhases ?? []
        if (list[list.length - 1] !== phase) list.push(phase)
      }
    }
    new MutationObserver(record).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-phase'] })
  })
  await page.reload()

  await expect(stage(page)).toHaveAttribute('data-phase', 'confirmed', { timeout: 1000 })
  await expect(stage(page).getByTestId('winner-name')).toHaveText(winnerName, { timeout: 1000 })
  await expect(stage(page).getByTestId('winner-confirmed')).toBeVisible()
  const phases = await page.evaluate(() => window.__stagePhases ?? [])
  expect(phases).toContain('confirmed')
  expect(phases).not.toContain('spinning')
  expect(phases).not.toContain('revealing')
  await expect(page.getByTestId('stage-remaining')).toHaveText('0 of 1 remaining')

  // Undo the draw from the Winners page.
  await goTo(page, 'Winners')
  await expect(winnerRows(page)).toHaveCount(1)
  await expect(winnerRows(page).first()).toContainText(winnerName)
  await page.getByRole('button', { name: 'Admin' }).click()
  await page.getByRole('menuitem', { name: 'Undo last draw' }).click()
  const confirm = page.getByRole('alertdialog').or(page.getByRole('dialog')).filter({ hasText: 'Undo the last draw?' })
  await expect(confirm).toContainText(winnerName)
  await confirm.getByRole('button', { name: 'Undo draw' }).click()
  await expect(page.getByText('Last draw undone')).toBeVisible()
  await expect(page.getByText('No winners yet')).toBeVisible()
  await expect(winnerRows(page)).toHaveCount(0)

  // Grand Prize can be drawn again.
  await goTo(page, 'Lucky Draw')
  await selectPrize(page, 'Grand Prize')
  await expect(page.getByTestId('stage-remaining')).toHaveText('1 of 1 remaining')
  await expect(stage(page)).toHaveAttribute('data-phase', 'idle')
  await expect(drawButton(page)).toBeEnabled()
})
