import {
  addParticipant,
  addPrize,
  drawAndSkip,
  drawButton,
  expect,
  goTo,
  loadDemo,
  selectPrize,
  setBatchSize,
  stage,
  test,
  winnerIdsForPrize,
  winnerRows,
} from './fixtures'

test('exclude-previous prize never picks the winner of an earlier prize', async ({ page }) => {
  await loadDemo(page)
  await goTo(page, 'Lucky Draw')

  // Grand Prize: allow-previous, 1 winner.
  await selectPrize(page, 'Grand Prize')
  await drawAndSkip(page, 'confirmed')

  // First Prize: exclude-previous, 2 winners in one batch.
  await selectPrize(page, 'First Prize')
  await setBatchSize(page, 2)
  await drawAndSkip(page, 'summary')
  await expect(page.getByTestId('stage-remaining')).toHaveText('0 of 2 remaining')

  await goTo(page, 'Winners')
  await expect(winnerRows(page)).toHaveCount(3)
  const grand = await winnerIdsForPrize(page, 'Grand Prize')
  const first = await winnerIdsForPrize(page, 'First Prize')
  expect(grand).toHaveLength(1)
  expect(first).toHaveLength(2)
  expect(new Set(first).size).toBe(2)
  expect(first).not.toContain(grand[0])
})

test('the draw stops when no eligible participants remain', async ({ page }) => {
  await goTo(page, 'Participants')
  await addParticipant(page, 'E001', 'Alice Nguyen')
  await addParticipant(page, 'E002', 'Bao Tran')
  await addParticipant(page, 'E003', 'Chi Le')
  await expect(page.getByText('3 of 3 participants')).toBeVisible()

  await goTo(page, 'Prizes')
  await addPrize(page, { name: 'Lucky Prize', quantity: 5, rule: 'exclude' })

  await goTo(page, 'Lucky Draw')
  await selectPrize(page, 'Lucky Prize')
  // Asking for 5 when only 3 are eligible is blocked with an explanation.
  await setBatchSize(page, 5)
  await expect(page.getByTestId('draw-block')).toContainText('Only 3 eligible participants remain for 5 winners')
  await expect(drawButton(page)).toBeDisabled()

  await setBatchSize(page, 3)
  await drawAndSkip(page, 'summary')
  await expect(page.getByTestId('batch-summary').getByRole('listitem')).toHaveCount(3)
  await expect(page.getByTestId('stage-remaining')).toHaveText('2 of 5 remaining')

  await expect(stage(page).getByTestId('draw-block')).toContainText('No eligible participants remain')
  await expect(drawButton(page)).toBeDisabled()
})
