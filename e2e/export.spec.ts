import { readFileSync } from 'node:fs'
import * as XLSX from 'xlsx'
import type { Download, Page } from '@playwright/test'
import { drawAndSkip, expect, goTo, loadDemo, selectPrize, test } from './fixtures'

const WINNER_COLUMNS = ['Employee ID', 'Full Name', 'Department', 'Prize Name', 'Draw Date', 'Draw Time']
const DEMO_PRIZES = ['Grand Prize', 'First Prize', 'Second Prize', 'Third Prize', 'Consolation Prize']

async function readDownload(download: Download): Promise<XLSX.WorkBook> {
  const file = await download.path()
  return XLSX.read(readFileSync(file), { type: 'buffer' })
}

function headerRow(wb: XLSX.WorkBook, sheet: string): string[] {
  const ws = wb.Sheets[sheet]
  expect(ws, `sheet ${sheet}`).toBeDefined()
  const rows = XLSX.utils.sheet_to_json<string[]>(ws as XLSX.WorkSheet, { header: 1 })
  return (rows[0] ?? []).map(String)
}

function dataRows(wb: XLSX.WorkBook, sheet: string): unknown[][] {
  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheet] as XLSX.WorkSheet, { header: 1, blankrows: false })
  return rows.slice(1)
}

async function exportFromWinners(page: Page, item: string): Promise<Download> {
  await page.getByRole('button', { name: 'Export' }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: item }).click()
  const download = await downloadPromise
  await expect(page.getByText(`Exported ${download.suggestedFilename()}`)).toBeVisible()
  return download
}

test('winners exports and the backup download', async ({ page }) => {
  await loadDemo(page)
  await goTo(page, 'Lucky Draw')
  await selectPrize(page, 'Grand Prize')
  await drawAndSkip(page, 'confirmed')

  await goTo(page, 'Winners')

  // All winners
  const all = await exportFromWinners(page, 'All winners')
  expect(all.suggestedFilename()).toMatch(/^year-end-gala-2026_winners_\d{8}-\d{4}\.xlsx$/)
  const allWb = await readDownload(all)
  expect(allWb.SheetNames).toEqual(['Winners'])
  expect(headerRow(allWb, 'Winners')).toEqual(expect.arrayContaining(WINNER_COLUMNS))
  expect(dataRows(allWb, 'Winners')).toHaveLength(1)

  // Winners by prize: one sheet per prize in display order
  const byPrize = await exportFromWinners(page, 'Winners by prize')
  expect(byPrize.suggestedFilename()).toMatch(/_winners-by-prize_\d{8}-\d{4}\.xlsx$/)
  const byPrizeWb = await readDownload(byPrize)
  expect(byPrizeWb.SheetNames).toEqual(DEMO_PRIZES)
  for (const name of DEMO_PRIZES) expect(headerRow(byPrizeWb, name)).toEqual(expect.arrayContaining(WINNER_COLUMNS))
  expect(dataRows(byPrizeWb, 'Grand Prize')).toHaveLength(1)
  expect(dataRows(byPrizeWb, 'First Prize')).toHaveLength(0)

  // Full event results
  const full = await exportFromWinners(page, 'Full event results')
  expect(full.suggestedFilename()).toMatch(/_full-results_\d{8}-\d{4}\.xlsx$/)
  const fullWb = await readDownload(full)
  expect(fullWb.SheetNames).toEqual(['Summary', 'Prizes', 'Winners', 'Participants'])
  expect(headerRow(fullWb, 'Winners')).toEqual(expect.arrayContaining(WINNER_COLUMNS))
  expect(dataRows(fullWb, 'Winners')).toHaveLength(1)
  expect(dataRows(fullWb, 'Participants')).toHaveLength(60)

  // Backup (Settings → Data)
  await goTo(page, 'Settings')
  const backupPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const backup = await backupPromise
  expect(backup.suggestedFilename()).toMatch(/_backup_\d{8}-\d{4}\.json$/)
  const json = JSON.parse(readFileSync(await backup.path(), 'utf8')) as {
    format: string
    schemaVersion: number
    state: { participants: unknown[]; prizes: unknown[]; winners: unknown[] }
  }
  expect(json.format).toBe('luckydraw-backup')
  expect(json.schemaVersion).toBe(1)
  expect(json.state.participants).toHaveLength(60)
  expect(json.state.prizes).toHaveLength(5)
  expect(json.state.winners).toHaveLength(1)
})
