import { cn } from '@/utils/cn'
import { useT, LANGS, type Lang } from '@/i18n'

export interface LanguageSwitchProps {
  lang: Lang
  onLangChange: (lang: Lang) => void
}

/** EN | VI toggle used by the sidebar and the More sheet. */
export function LanguageSwitch({ lang, onLangChange }: LanguageSwitchProps) {
  const t = useT('nav')
  return (
    <div role="group" aria-label={t('language')} className="grid grid-cols-2 rounded-control border border-line p-0.5">
      {LANGS.map((code) => {
        const selected = code === lang
        return (
          <button
            key={code}
            type="button"
            aria-pressed={selected}
            onClick={() => onLangChange(code)}
            className={cn(
              'h-7 rounded-lg text-xs font-medium uppercase transition-colors duration-200 max-lg:h-11 pointer-coarse:h-11',
              selected ? 'bg-primary/10 text-primary-strong' : 'text-muted hover:text-fg',
            )}
          >
            {code}
          </button>
        )
      })}
    </div>
  )
}
