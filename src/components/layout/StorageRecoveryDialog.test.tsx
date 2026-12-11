import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nProvider } from '@/i18n'
import { StorageRecoveryDialog } from './StorageRecoveryDialog'

describe('StorageRecoveryDialog', () => {
  it('is closed without an error', () => {
    render(
      <I18nProvider lang="en">
        <StorageRecoveryDialog raw={undefined} onStartFresh={async () => {}} />
      </I18nProvider>,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the error, offers the raw data download and starts fresh', async () => {
    const user = userEvent.setup()
    const onStartFresh = vi.fn(async () => {})
    const createObjectURL = vi.fn(() => 'blob:raw')
    const revokeObjectURL = vi.fn()
    Object.assign(URL, { createObjectURL, revokeObjectURL })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(
      <I18nProvider lang="en">
        <StorageRecoveryDialog error="Invalid data: prizes must be an array" raw={{ prizes: 1 }} onStartFresh={onStartFresh} />
      </I18nProvider>,
    )
    expect(screen.getByRole('dialog', { name: 'Saved data could not be read' })).toBeInTheDocument()
    expect(screen.getByText('Invalid data: prizes must be an array')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Download raw data' }))
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(click).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Start fresh' }))
    expect(onStartFresh).toHaveBeenCalledTimes(1)
    click.mockRestore()
  })
})
