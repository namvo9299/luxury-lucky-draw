import { drawToTheEnd, expect, goTo, loadDemo, selectPrize, setFastReveal, stage, test, winnerRows } from './fixtures'

test('presentation shortcuts: F fullscreen, M sound, Space draws; Space in a field does nothing', async ({ page }) => {
  await loadDemo(page)
  await page.goto('/#/stage')
  const st = stage(page)
  await expect(st).toHaveAttribute('data-phase', 'idle')
  await expect(page.getByTestId('stage-prize')).toHaveText('Grand Prize')

  // F toggles fullscreen (the key press is a trusted user gesture).
  await page.keyboard.press('f')
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true)
  await expect(st.getByRole('button', { name: 'Exit fullscreen' })).toBeVisible()
  await page.keyboard.press('f')
  await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(false)
  await expect(st.getByRole('button', { name: 'Enter fullscreen' })).toBeVisible()

  // M toggles sound.
  await expect(st.getByRole('button', { name: 'Mute sound' })).toBeVisible()
  await page.keyboard.press('m')
  await expect(st.getByRole('button', { name: 'Turn sound on' })).toBeVisible()
  await page.keyboard.press('m')
  await expect(st.getByRole('button', { name: 'Mute sound' })).toBeVisible()
  // Keep the rest of the run silent.
  await page.keyboard.press('m')
  await expect(st.getByRole('button', { name: 'Turn sound on' })).toBeVisible()

  // Space draws; Enter skips the reveal.
  await page.keyboard.press('Space')
  await expect(st).toHaveAttribute('data-phase', /spinning|revealing/)
  await page.keyboard.press('Enter')
  await expect(st).toHaveAttribute('data-phase', 'confirmed')
  await expect(page.getByTestId('stage-remaining')).toHaveText('0 of 1 remaining')

  // Back in the admin UI: Space typed into the search field is just text.
  await page.goto('/#/participants')
  await expect(page.getByRole('heading', { level: 1, name: 'Participants' })).toBeVisible()
  const search = page.getByRole('searchbox', { name: 'Search participants' }).or(page.getByRole('textbox', { name: 'Search participants' }))
  await search.click()
  await page.keyboard.type('Nguyễn An')
  await page.keyboard.press('Space')
  await expect(search).toHaveValue('Nguyễn An ')
  await goTo(page, 'Winners')
  await expect(page.getByText(/^1 winner · 1 batch/)).toBeVisible()

  // Language switch EN → VI.
  await page.getByRole('group', { name: 'Language' }).getByRole('button', { name: 'vi' }).click()
  const viNav = page.getByRole('navigation', { name: 'Điều hướng chính' })
  await expect(viNav.getByRole('link', { name: 'Người tham gia', exact: true })).toBeVisible()
  await expect(viNav.getByRole('link', { name: 'Participants', exact: true })).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
})

test('a full spin lands on the recorded winner', async ({ page }) => {
  await loadDemo(page)
  await goTo(page, 'Lucky Draw')
  await selectPrize(page, 'Grand Prize')
  await setFastReveal(page)
  const winner = await drawToTheEnd(page)
  await goTo(page, 'Winners')
  await expect(winnerRows(page)).toHaveCount(1)
  await expect(winnerRows(page).first()).toContainText(winner)
})
