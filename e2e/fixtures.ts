// Shared Playwright fixtures and helpers.
// Every test gets a fresh browser context (Playwright default) and, on top of that, the app's
// IndexedDB database is deleted before the test starts. Console errors and uncaught page errors
// are collected for the whole test and must be empty at the end.
import { test as base, expect, type Locator, type Page } from '@playwright/test'

/**
 * Console messages that are not app errors. Kept empty on purpose: the app is expected to run
 * without any console error. Add a pattern here only with a comment explaining why it is benign.
 */
const BENIGN_CONSOLE_ERRORS: readonly RegExp[] = []

function collectErrors(page: Page, errors: string[]): void {
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const text = msg.text()
    if (!BENIGN_CONSOLE_ERRORS.some((re) => re.test(text))) errors.push(`console: ${text}`)
  })
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
}

export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page, context }, use) => {
      const errors: string[] = []
      collectErrors(page, errors)
      // Windows opened by the test itself are checked too.
      context.on('page', (other) => collectErrors(other, errors))

      await page.goto('/')
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            const req = indexedDB.deleteDatabase('luckydraw')
            req.onsuccess = () => resolve()
            req.onerror = () => resolve()
            // The app holds an open connection: deletion completes when the page reloads.
            req.onblocked = () => resolve()
          }),
      )
      await page.reload()
      await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()

      await use(errors)

      expect(errors, 'console errors / page errors during the test').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Taps on a touch device, clicks elsewhere. */
export async function press(target: Locator): Promise<void> {
  const touch = await target.page().evaluate(() => window.matchMedia('(pointer: coarse)').matches)
  await (touch ? target.tap() : target.click())
}

export function nav(page: Page, name: string): Locator {
  return page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name, exact: true })
}

/** Follows the main navigation; on a phone the pages outside the bottom bar are in its More sheet. */
export async function goTo(page: Page, name: string, heading = name): Promise<void> {
  const more = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'More' })
  if ((await more.count()) > 0 && (await nav(page, name).count()) === 0) {
    await press(more)
    const sheet = page.getByRole('dialog', { name: 'More' })
    await press(sheet.getByRole('link', { name, exact: true }))
    await expect(sheet).toBeHidden()
  } else {
    await press(nav(page, name))
  }
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
}

/** Dashboard first-run panel → Load demo event (60 participants, 5 prizes). */
export async function loadDemo(page: Page): Promise<void> {
  await goTo(page, 'Dashboard')
  await press(page.getByRole('button', { name: 'Load demo event' }))
  await expect(page.getByText('Demo event loaded: 60 participants, 5 prizes')).toBeVisible()
}

export function stage(page: Page): Locator {
  return page.getByRole('region', { name: 'Draw stage' })
}

export function drawButton(page: Page): Locator {
  return page.getByTestId('draw-button')
}

/** Selects a prize in the operator panel (Lucky Draw page). */
export async function selectPrize(page: Page, name: string): Promise<void> {
  const button = page.getByTestId('prize-list').getByRole('button', { name: new RegExp(`^${name}`) })
  await press(button)
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('stage-prize')).toHaveText(name)
}

/** Sets the winners-per-draw stepper to `n`. */
export async function setBatchSize(page: Page, n: number): Promise<void> {
  // The stepper appears on the stage and in the operator panel; both share one store.
  const st = stage(page)
  const output = st.getByTestId('batch-size')
  for (let i = 0; i < 50; i++) {
    const value = Number(await output.textContent())
    if (value === n) return
    await press(st.getByRole('button', { name: value < n ? 'More winners' : 'Fewer winners' }))
  }
  await expect(output).toHaveText(String(n))
}

/** Draws, waits for the reveal to start, skips it (Enter, or the Skip button by touch) and waits for the end state. */
export async function drawAndSkip(page: Page, expectedPhase: 'confirmed' | 'summary'): Promise<void> {
  const st = stage(page)
  const touch = await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches)
  await press(drawButton(page))
  await expect(st).toHaveAttribute('data-phase', /spinning|revealing/)
  if (touch) await st.getByRole('button', { name: 'Skip' }).tap()
  else await page.keyboard.press('Enter')
  await expect(st).toHaveAttribute('data-phase', expectedPhase)
}

/**
 * Draws one winner and lets the whole reveal play. The wheel must have stopped with the shown
 * winner under its pointer. Returns the winner's name.
 */
export async function drawToTheEnd(page: Page): Promise<string> {
  const st = stage(page)
  await press(drawButton(page))
  await expect(st).toHaveAttribute('data-phase', 'spinning')
  await expect(st).toHaveAttribute('data-phase', 'confirmed', { timeout: 15_000 })
  const winner = (await st.getByTestId('winner-name').innerText()).replace(/\s+/g, ' ').trim()
  expect(winner).not.toBe('')
  const landed = st.getByTestId('half-wheel').locator('[data-part="slot"][data-winner]')
  await expect(landed).toHaveCount(1)
  await expect(landed).toHaveAttribute('data-name', winner)
  return winner
}

/** Lucky Draw page → Reveal speed: Fast. */
export async function setFastReveal(page: Page): Promise<void> {
  const speed = page.getByRole('combobox', { name: 'Reveal speed' })
  await press(speed)
  await press(page.getByRole('option', { name: 'Fast' }))
  await expect(speed).toHaveText('Fast')
}

/** Prizes page → Add prize dialog. */
export async function addPrize(
  page: Page,
  { name, quantity, rule }: { name: string; quantity: number; rule: 'allow' | 'exclude' },
): Promise<void> {
  await page.getByRole('button', { name: 'Add prize' }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Add prize' })
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Quantity').fill(String(quantity))
  await dialog.getByText(rule === 'allow' ? 'Allow previous winners' : 'Exclude previous winners').click()
  await expect(
    dialog.getByRole('radio', { name: rule === 'allow' ? /Allow previous winners/ : /Exclude previous winners/ }),
  ).toBeChecked()
  await dialog.getByRole('button', { name: 'Add prize' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('listitem', { name })).toBeVisible()
}

/** Participants page → Add participant dialog. */
export async function addParticipant(page: Page, employeeId: string, fullName: string): Promise<void> {
  await press(page.getByRole('button', { name: 'Add participant' }).first())
  const dialog = page.getByRole('dialog', { name: 'Add participant' })
  await dialog.getByLabel('Employee ID').fill(employeeId)
  await dialog.getByLabel('Full name').fill(fullName)
  await press(dialog.getByRole('button', { name: 'Add participant' }))
  await expect(dialog).toBeHidden()
  await expect(page.getByText(`${fullName} was added.`)).toBeVisible()
}

/** Data rows of the winners table (list view). */
export function winnerRows(page: Page): Locator {
  return page.getByRole('table').getByRole('row').filter({ has: page.getByRole('cell') })
}

/** Employee IDs (3rd column) of the winners table rows whose prize (5th column) is `prize`. */
export async function winnerIdsForPrize(page: Page, prize: string): Promise<string[]> {
  const rows = winnerRows(page)
  const ids: string[] = []
  for (const row of await rows.all()) {
    const cells = await row.getByRole('cell').allTextContents()
    if (cells[4] === prize && cells[2]) ids.push(cells[2])
  }
  return ids
}
