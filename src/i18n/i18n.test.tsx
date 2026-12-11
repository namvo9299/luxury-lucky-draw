import { render, screen } from '@testing-library/react'
import { I18nProvider, useT, useLang, translate, interpolate, type Lang } from '@/i18n'
import en from '@/i18n/en'
import vi from '@/i18n/vi'

function Probe() {
  const t = useT('common')
  const lang = useLang()
  return (
    <p>
      {lang}:{t('save')}|{t('typeToConfirm', { text: 'RESET' })}
    </p>
  )
}

function renderIn(lang: Lang) {
  return render(
    <I18nProvider lang={lang}>
      <Probe />
    </I18nProvider>,
  )
}

describe('i18n', () => {
  it('interpolates {var} placeholders', () => {
    expect(interpolate('Hello {name}, {n} left', { name: 'Ana', n: 3 })).toBe('Hello Ana, 3 left')
    expect(interpolate('Keep {missing}', {})).toBe('Keep {missing}')
  })

  it('renders English by default and switches to Vietnamese', () => {
    const { rerender } = renderIn('en')
    expect(screen.getByText('en:Save|Type RESET to confirm')).toBeInTheDocument()
    rerender(
      <I18nProvider lang="vi">
        <Probe />
      </I18nProvider>,
    )
    expect(screen.getByText('vi:Lưu|Nhập RESET để xác nhận')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('vi')
  })

  it('falls back to English, then to the key', () => {
    const viCommon = vi.common as Record<string, string>
    const original = viCommon.save
    delete viCommon.save
    try {
      expect(translate('vi', 'common', 'save')).toBe('Save')
    } finally {
      viCommon.save = original as string
    }
    expect(translate('vi', 'common', 'no.such.key')).toBe('no.such.key')
    expect(translate('en', 'missingNs', 'x')).toBe('x')
  })

  it('has every English key in Vietnamese', () => {
    for (const ns of Object.keys(en) as (keyof typeof en)[]) {
      expect(Object.keys(vi[ns]).sort()).toEqual(Object.keys(en[ns]).sort())
    }
  })
})
