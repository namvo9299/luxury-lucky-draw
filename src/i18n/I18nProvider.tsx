import { useEffect, type ReactNode } from 'react'
import { LangContext } from './context'
import type { Lang } from './translate'

export interface I18nProviderProps {
  lang: Lang
  children: ReactNode
}

export function I18nProvider({ lang, children }: I18nProviderProps) {
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>
}
