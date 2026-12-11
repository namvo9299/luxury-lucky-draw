import en from './en'
import vi from './vi'

import type { Lang } from '@/types'
export type { Lang }
export const LANGS: readonly Lang[] = ['en', 'vi']

export const dictionaries = { en, vi } as const

export type Dictionaries = typeof en
export type Namespace = keyof Dictionaries
export type TKey<N extends Namespace> = keyof Dictionaries[N] & string
export type TVars = Record<string, string | number>

/** Replace `{name}` placeholders; unknown placeholders are left as-is. */
export function interpolate(template: string, vars?: TVars): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  )
}

function lookup(lang: Lang, ns: string, key: string): string | undefined {
  const table = (dictionaries[lang] as Record<string, Record<string, string> | undefined>)[ns]
  const value = table?.[key]
  return typeof value === 'string' ? value : undefined
}

/** Translate with fallback: requested language, then English, then the key itself. */
export function translate(lang: Lang, ns: string, key: string, vars?: TVars): string {
  const template = lookup(lang, ns, key) ?? lookup('en', ns, key) ?? key
  return interpolate(template, vars)
}
