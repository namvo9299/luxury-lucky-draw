import { act, render, screen } from '@testing-library/react'
import { I18nProvider } from '@/i18n'
import { navigate } from '@/router'
import { COMPACT_QUERY, mockMatchMedia } from '@/tests/matchMedia'
import { AppLayout } from './AppLayout'

function go(path: string) {
  act(() => {
    navigate(path)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}

describe('AppLayout', () => {
  let media: ReturnType<typeof mockMatchMedia>
  beforeEach(() => {
    media = mockMatchMedia(COMPACT_QUERY)
    go('/')
  })
  afterEach(() => media.restore())

  it('scrolls to the top on a route change but not when the layout switches', () => {
    render(
      <I18nProvider lang="en">
        <AppLayout lang="en" onLangChange={vi.fn()}>
          <p>page</p>
        </AppLayout>
      </I18nProvider>,
    )
    const main = screen.getByRole('main')
    main.scrollTop = 300
    act(() => media.set())
    expect(screen.getByRole('main')).toBe(main)
    expect(main.scrollTop).toBe(300)
    go('/winners')
    expect(main.scrollTop).toBe(0)
  })
})
