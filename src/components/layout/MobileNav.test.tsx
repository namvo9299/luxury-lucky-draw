import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nProvider, type Lang } from '@/i18n'
import { navigate } from '@/router'
import { COMPACT_QUERY, mockMatchMedia } from '@/tests/matchMedia'
import { AppLayout } from './AppLayout'

function renderLayout(lang: Lang = 'en', onLangChange = vi.fn()) {
  render(
    <I18nProvider lang={lang}>
      <AppLayout lang={lang} onLangChange={onLangChange} eventName="Gala Night">
        <input aria-label="page field" />
      </AppLayout>
    </I18nProvider>,
  )
  return onLangChange
}

function go(path: string) {
  act(() => {
    navigate(path)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}

describe('MobileNav', () => {
  let media: ReturnType<typeof mockMatchMedia>
  beforeEach(() => {
    media = mockMatchMedia(COMPACT_QUERY)
    go('/')
  })
  afterEach(() => media.restore())

  it('renders exactly one navigation in each mode and keeps the page state when switching', async () => {
    const user = userEvent.setup()
    renderLayout()
    expect(screen.getAllByRole('navigation')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument()
    expect(screen.getByText('Gala Night')).toBeInTheDocument()
    await user.type(screen.getByLabelText('page field'), 'abc')

    act(() => media.set())
    expect(screen.getAllByRole('navigation')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByLabelText('page field')).toHaveValue('abc')
  })

  it('marks the active page', () => {
    renderLayout()
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
    go('/draw')
    expect(within(nav).getByRole('link', { name: 'Lucky Draw' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
    expect(within(nav).getByRole('button', { name: 'More' })).not.toHaveAttribute('data-active')
    go('/prizes')
    expect(within(nav).getByRole('button', { name: 'More' })).toHaveAttribute('data-active', 'true')
  })

  it('uses full accessible names that contain the short visible labels', () => {
    renderLayout('vi')
    const links = within(screen.getByRole('navigation')).getAllByRole('link')
    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual([
      'Tổng quan',
      'Người tham gia',
      'Bốc thăm may mắn',
      'Người trúng giải',
    ])
    for (const a of links) {
      expect(a.getAttribute('aria-label')?.toLowerCase()).toContain(a.textContent?.toLowerCase())
    }
  })

  it('opens the More sheet with the remaining pages and closes it on navigation', async () => {
    const user = userEvent.setup()
    const onLangChange = renderLayout()
    await user.click(screen.getByRole('button', { name: 'More' }))
    const sheet = await screen.findByRole('dialog', { name: 'More' })
    expect(within(sheet).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Prizes', '#/prizes'],
      ['Settings', '#/settings'],
      ['Presentation', '#/stage'],
    ])
    await user.click(within(sheet).getByRole('button', { name: 'vi' }))
    expect(onLangChange).toHaveBeenCalledWith('vi')

    await user.click(within(sheet).getByRole('link', { name: 'Settings' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(window.location.hash).toBe('#/settings')
  })

  it('closes the More sheet when the route changes from elsewhere', async () => {
    const user = userEvent.setup()
    renderLayout()
    await user.click(screen.getByRole('button', { name: 'More' }))
    await screen.findByRole('dialog', { name: 'More' })
    go('/winners')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
