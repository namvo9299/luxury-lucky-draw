import path from 'node:path'
import { addPrize, drawAndSkip, expect, goTo, selectPrize, setBatchSize, stage, test } from './fixtures'

const SAMPLE_XLSX = path.join(import.meta.dirname, '..', 'public', 'samples', 'sample_participants.xlsx')

test('import participants from Excel, set up prizes, draw, survive a reload', async ({ page }) => {
  // ---------------------------------------------------------------- import
  await goTo(page, 'Participants')
  await page.getByRole('button', { name: 'Import Excel' }).first().click()
  const wizard = page.getByRole('dialog', { name: 'Import participants' })
  await wizard.getByLabel('Choose a spreadsheet file').setInputFiles(SAMPLE_XLSX)

  // A single sheet goes straight to the mapping step, filled in from the headers.
  await expect(wizard.getByRole('combobox', { name: 'Employee ID column' })).toHaveText('Employee ID')
  await expect(wizard.getByRole('combobox', { name: 'Full name column' })).toHaveText('Full Name')
  await expect(wizard.getByRole('combobox', { name: 'Department column' })).toHaveText('Department')
  await expect(wizard.getByRole('combobox', { name: 'Email column' })).toHaveText('Email')
  await wizard.getByRole('button', { name: 'Next' }).click()

  await expect(wizard.getByTestId('stat-statWillImport')).toContainText('60')
  await expect(wizard.getByTestId('stat-statTotal')).toContainText('60')
  await wizard.getByRole('button', { name: 'Import 60 participants' }).click()
  await expect(wizard.getByText('60 participants added to the list.')).toBeVisible()
  await wizard.getByRole('button', { name: 'Close' }).first().click()
  await expect(wizard).toBeHidden()

  await expect(page.getByText('60 of 60 participants')).toBeVisible()
  const table = page.getByRole('table', { name: 'Participant list' })
  await expect(table.getByRole('row')).toHaveCount(1 + 50) // header + first page of 50
  await expect(page.getByText('1–50 of 60')).toBeVisible()
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(table.getByRole('row')).toHaveCount(1 + 10)

  // ---------------------------------------------------------------- prizes
  await goTo(page, 'Prizes')
  await addPrize(page, { name: 'Second Prize', quantity: 5, rule: 'exclude' })
  await addPrize(page, { name: 'Grand Prize', quantity: 1, rule: 'allow' })
  await expect(page.getByText('2 prizes · 6 winner slots')).toBeVisible()

  // ---------------------------------------------------------------- draw 5
  await goTo(page, 'Lucky Draw')
  await selectPrize(page, 'Second Prize')
  await setBatchSize(page, 5)
  await expect(page.getByTestId('draw-button')).toHaveText(/Draw 5/)
  await drawAndSkip(page, 'summary')
  const summary = page.getByTestId('batch-summary')
  await expect(summary.getByText('5 winners confirmed')).toBeVisible()
  await expect(summary.getByRole('listitem')).toHaveCount(5)
  await expect(page.getByTestId('stage-remaining')).toHaveText('0 of 5 remaining')

  // ---------------------------------------------------------------- reload
  await page.reload()
  await goTo(page, 'Winners')
  await expect(page.getByText('5 winners · 1 batches')).toBeVisible()
  const winnersTable = page.getByRole('table')
  const rows = winnersTable.getByRole('row').filter({ has: page.getByRole('cell') })
  await expect(rows).toHaveCount(5)
  const sequences = (await rows.locator('td:first-child').allTextContents()).map(Number).sort((a, b) => a - b)
  expect(sequences).toEqual([1, 2, 3, 4, 5])

  // ---------------------------------------------------------------- draw Grand
  await goTo(page, 'Lucky Draw')
  await selectPrize(page, 'Grand Prize')
  await expect(stage(page).getByTestId('batch-size')).toHaveText('1')
  await drawAndSkip(page, 'confirmed')
  await expect(stage(page).getByText('Winner confirmed')).toBeVisible()

  await goTo(page, 'Winners')
  await expect(page.getByText(/^6 winners · 2 batches/)).toBeVisible()
  await expect(rows).toHaveCount(6)
})
