import { render, screen, within } from '@testing-library/react'
import { RecordCard, RecordList } from './RecordList'

it('renders the slots and skips empty inline entries', () => {
  render(
    <RecordList aria-label="Winners">
      <RecordCard
        leading={3}
        title="Alice Nguyen"
        inline={['E001', undefined, '', 'Finance']}
        meta={[{ label: 'Prize', value: 'Grand Prize' }]}
        badges={<span>New</span>}
        actions={<button type="button">Details</button>}
      />
    </RecordList>,
  )
  const card = within(screen.getByRole('list', { name: 'Winners' })).getByRole('listitem')
  expect(card).toHaveTextContent('3Alice NguyenE001 · FinancePrizeGrand PrizeNewDetails')
  expect(within(card).getByRole('term')).toHaveTextContent('Prize')
})
