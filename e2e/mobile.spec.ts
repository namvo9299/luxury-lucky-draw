import type { Page } from '@playwright/test'
import {
  addParticipant,
  drawAndSkip,
  drawButton,
  drawToTheEnd,
  expect,
  goTo,
  loadDemo,
  nav,
  press,
  selectPrize,
  setBatchSize,
  setFastReveal,
  stage,
  test,
} from './fixtures'

const PHONE = { width: 390, height: 844 }
const PAGES = ['/', '/participants', '/prizes', '/draw', '/winners', '/settings', '/stage']

test.use({ viewport: PHONE, isMobile: true, hasTouch: true })

/** Cards of the winners list, the phone version of the winners table. */
function winnerCards(page: Page) {
  return page.getByRole('list', { name: 'Winners' }).getByRole('listitem')
}

async function expectNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const overflowing = () =>
    page.evaluate(() =>
      [document.documentElement, document.body, ...document.querySelectorAll('main, [data-phase]')]
        .filter((el) => el.scrollWidth > el.clientWidth)
        .map((el) => `${el.tagName.toLowerCase()}: ${el.scrollWidth} > ${el.clientWidth}`),
    )
  await expect.poll(overflowing, `horizontal overflow on ${label}`).toEqual([])
}

test('the bottom navigation and its More sheet reach every page', async ({ page }) => {
  await expect(page.getByRole('navigation')).toHaveCount(1)
  for (const name of ['Participants', 'Lucky Draw', 'Winners', 'Dashboard']) {
    await goTo(page, name)
    await expect(nav(page, name)).toHaveAttribute('aria-current', 'page')
  }
  for (const name of ['Prizes', 'Settings']) {
    await expect(nav(page, name)).toHaveCount(0)
    await goTo(page, name)
  }
  await press(page.getByRole('button', { name: 'More' }))
  await press(page.getByRole('dialog', { name: 'More' }).getByRole('link', { name: 'Presentation' }))
  await expect(page).toHaveURL(/#\/stage$/)
  await expect(stage(page)).toBeVisible()
})

for (const viewport of [PHONE, { width: 360, height: 740 }, { width: 844, height: 390 }]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport })

    test('no page scrolls sideways', async ({ page }) => {
      await loadDemo(page)
      await goTo(page, 'Lucky Draw')
      await selectPrize(page, 'Second Prize')
      await setBatchSize(page, 5)
      await drawAndSkip(page, 'summary')
      for (const lang of ['en', 'vi']) {
        if (lang === 'vi') {
          await goTo(page, 'Settings')
          await press(page.getByRole('combobox', { name: 'Language' }))
          await press(page.getByRole('option', { name: 'Tiếng Việt' }))
          await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
        }
        for (const path of PAGES) {
          await page.goto(`/#${path}`)
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
          if (path === '/stage') await expect(page.getByTestId('batch-summary')).toBeVisible()
          await expectNoHorizontalOverflow(page, `${path} (${lang})`)
        }
        if (lang === 'en') await page.goto('/#/')
      }
    })
  })
}

test('a draw by touch: skip, reload, batch, winner details', async ({ page }) => {
  await loadDemo(page)
  await goTo(page, 'Lucky Draw')
  await selectPrize(page, 'Grand Prize')
  await drawAndSkip(page, 'confirmed')
  const first = (await stage(page).getByTestId('winner-name').innerText()).replace(/\s+/g, ' ').trim()
  expect(first).not.toBe('')

  await page.reload()
  await expect(stage(page)).toHaveAttribute('data-phase', 'confirmed')
  await expect(stage(page).getByTestId('winner-name')).toHaveText(first)

  await selectPrize(page, 'Second Prize')
  await setBatchSize(page, 3)
  await expect(drawButton(page)).toHaveText('Draw 3')
  await drawAndSkip(page, 'summary')
  await expect(page.getByTestId('batch-summary').getByRole('listitem')).toHaveCount(3)

  await goTo(page, 'Winners')
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(winnerCards(page)).toHaveCount(4)
  const card = winnerCards(page).filter({ hasText: first }).filter({ hasText: 'Grand Prize' })
  await expect(card).toHaveCount(1)
  await press(card)
  const details = page.getByRole('dialog', { name: 'Winner details' })
  await expect(details).toContainText(first)
  await expect(details).toContainText('Grand Prize')
  await press(details.getByRole('button', { name: 'Close' }))
  await expect(details).toBeHidden()
})

test('a participant is added through the bottom sheet', async ({ page }) => {
  await loadDemo(page)
  await goTo(page, 'Participants')
  await addParticipant(page, 'EMP900', 'Trần Thị Di Động')
  await expect(page.getByText('61 of 61 participants')).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search participants' }).fill('di dong')
  const cards = page.getByRole('list', { name: 'Participant list' }).getByRole('listitem')
  await expect(cards).toHaveCount(1)
  await expect(cards).toHaveText(/Trần Thị Di Động.*EMP900/)
})

test('the stage: a full spin lands on the shown winner, then the exit button leads back', async ({ page }) => {
  await loadDemo(page)
  await goTo(page, 'Lucky Draw')
  await setFastReveal(page)
  await press(page.getByRole('button', { name: 'More', exact: true }))
  await press(page.getByRole('dialog', { name: 'More' }).getByRole('link', { name: 'Presentation' }))
  await expect(page.getByRole('navigation')).toHaveCount(0)
  const winner = await drawToTheEnd(page)

  await press(page.getByRole('button', { name: 'Back to operator view' }))
  await expect(page).toHaveURL(/#\/draw$/)
  await goTo(page, 'Winners')
  await expect(winnerCards(page)).toHaveCount(1)
  await expect(winnerCards(page)).toContainText(winner)
})
