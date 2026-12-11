import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '@/App'
import { navigate } from '@/router'

function setHash(hash: string) {
  act(() => {
    window.location.hash = hash
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}

describe('App', () => {
  beforeEach(() => setHash('#/'))

  it('renders the dashboard inside the app shell', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument()
  })

  it('navigates between pages via sidebar links and navigate()', async () => {
    const user = userEvent.setup()
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    await user.click(within(nav).getByRole('link', { name: 'Prizes' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Prizes' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Prizes' })).toHaveAttribute('aria-current', 'page')

    act(() => navigate('/winners'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Winners' })).toBeInTheDocument()
  })

  it('falls back to the dashboard for unknown routes', () => {
    setHash('#/does-not-exist')
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  it('renders the stage without the sidebar', () => {
    setHash('#/stage')
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Lucky Draw' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('switches language from the sidebar toggle', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'vi' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Người tham gia' })).toBeInTheDocument()
  })
})
