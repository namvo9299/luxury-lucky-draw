import { useCallback, useContext } from 'react'
import { LangContext } from './context'
import { translate, type Lang, type Namespace, type TKey, type TVars } from './translate'

export function useLang(): Lang {
  return useContext(LangContext)
}

export type TFunction<N extends Namespace> = (key: TKey<N>, vars?: TVars) => string

export function useT<N extends Namespace>(ns: N): TFunction<N> {
  const lang = useLang()
  return useCallback((key: TKey<N>, vars?: TVars) => translate(lang, ns, key, vars), [lang, ns])
}
