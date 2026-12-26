import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Dialog } from './Dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './DropdownMenu'

function Page() {
  const [open, setOpen] = useState(false)
  const [gone, setGone] = useState(false)
  return (
    <>
      {gone ? null : <button onClick={() => setOpen(true)}>Open</button>}
      <button>Other</button>
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setOpen(true)}>Edit</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen} title="Details">
        <input aria-label="field" autoFocus />
        <button onClick={() => setGone(true)}>Remove opener</button>
      </Dialog>
    </>
  )
}

async function closed() {
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
}

describe('Dialog focus', () => {
  it('returns to the control that opened it, also when a field inside takes the focus first', async () => {
    const user = userEvent.setup()
    render(<Page />)
    await user.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByLabelText('field')).toHaveFocus()
    await user.keyboard('{Escape}')
    await closed()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus())
  })

  it('returns to the menu trigger when a menu item opened it', async () => {
    const user = userEvent.setup()
    render(<Page />)
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }))
    await screen.findByRole('dialog', { name: 'Details' })
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await closed()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Menu' })).toHaveFocus())
  })

  it('leaves the focus alone when it was moved elsewhere while closing', async () => {
    const user = userEvent.setup()
    render(<Page />)
    await user.click(screen.getByRole('button', { name: 'Open' }))
    const focusOpener = vi.spyOn(screen.getByRole('button', { name: 'Open', hidden: true }), 'focus')
    await user.keyboard('{Escape}')
    screen.getByRole('button', { name: 'Other', hidden: true }).focus()
    await closed()
    await new Promise((resolve) => setTimeout(resolve, 20)) // Radix hands the focus back in a timeout
    expect(focusOpener).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Other' })).toHaveFocus()
  })

  it('does nothing when the opener is gone', async () => {
    const user = userEvent.setup()
    render(<Page />)
    await user.click(screen.getByRole('button', { name: 'Open' }))
    await user.click(screen.getByRole('button', { name: 'Remove opener' }))
    await user.keyboard('{Escape}')
    await closed()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(document.body).toHaveFocus()
  })
})
